# decision_engine.py
import os, json, uuid
from datetime import datetime
from typing import Dict, Any, List, Tuple, Optional

import pandas as pd
from pymongo import MongoClient, ASCENDING, DESCENDING
from dotenv import load_dotenv

load_dotenv()
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME   = os.getenv("DB_NAME", "gategroup_bottles")

# ---------- Config rápida ----------
# Utilidades (puedes ajustar pesos por preferencia de negocio)
UTILITY_WEIGHTS = {
    "KEEP"      :  +3.0,
    "REFILL"    :  +2.0,   # combinar/añadir botella
    "ADD_BOTTLE":  +1.5,
    "REPLACE"   :  -1.0,
    "DISCARD"   :  -5.0
}
# En caso de empate, orden de preferencia:
PREFERRED = ["KEEP", "REFILL", "ADD_BOTTLE", "REPLACE", "DISCARD"]
# -----------------------------------

def now_extjson():
    return {"$date": datetime.utcnow().replace(microsecond=0).isoformat() + "Z"}

def connect():
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]
    return client, db

def ensure_indexes(db):
    db.bottle_catalog.create_index([("ean", ASCENDING)], unique=True)
    db.sla_policies.create_index([("airline", ASCENDING), ("flight_type", ASCENDING), ("category", ASCENDING), ("priority", ASCENDING)])
    db.inspections.create_index([("airline", ASCENDING), ("flight_type", ASCENDING), ("catalog.category", ASCENDING), ("created_at", DESCENDING)])
    db.inspections.create_index([("scan.ean", ASCENDING), ("created_at", DESCENDING)])
    db.decisions.create_index([("inspection_id", ASCENDING)], unique=True)
    db.decisions.create_index([("policy_id", ASCENDING), ("created_at", DESCENDING)])

# ---------- Regla: matching ----------
def _match_cond(obs: Dict[str, Any], dest: Dict[str, Any], cond: Dict[str, Any]) -> bool:
    """
    obs: {'seal','fill_pct','clean','label'}
    dest: {'country'}
    cond: {'seal':{'eq'/'ne'}, 'fill_pct':{'gte','gt','lt','lte'}, 'clean':{'in':[]}, 'label':{'in':[]}, 'dest_country':{'eq'}}
    """
    if not cond:
        return True

    # seal
    if "seal" in cond:
        eq = cond["seal"].get("eq")
        ne = cond["seal"].get("ne")
        if eq is not None and obs.get("seal") != eq: return False
        if ne is not None and obs.get("seal") == ne: return False

    # fill_pct
    if "fill_pct" in cond:
        fp = float(obs.get("fill_pct", 0))
        rng = cond["fill_pct"]
        if "gte" in rng and not (fp >= float(rng["gte"])): return False
        if "gt"  in rng and not (fp >  float(rng["gt"])):  return False
        if "lt"  in rng and not (fp <  float(rng["lt"])):  return False
        if "lte" in rng and not (fp <= float(rng["lte"])): return False

    # clean
    if "clean" in cond:
        allowed = cond["clean"].get("in", [])
        if allowed and obs.get("clean") not in allowed: return False

    # label
    if "label" in cond:
        allowed = cond["label"].get("in", [])
        if allowed and obs.get("label") not in allowed: return False

    # destino
    if "dest_country" in cond:
        if dest.get("country") != cond["dest_country"].get("eq"): return False

    return True

def _pick_best_action(choices: List[str]) -> Tuple[str, Dict[str, float]]:
    if not choices:
        choices = ["KEEP","REFILL","DISCARD","REPLACE"]
    scored = [(a, UTILITY_WEIGHTS.get(a, 0.0)) for a in choices]
    # ordena por utilidad y luego por PREFERRED
    scored.sort(key=lambda x: (x[1], -PREFERRED.index(x[0]) if x[0] in PREFERRED else -999), reverse=True)
    util_map = {a: s for a,s in scored}
    return scored[0][0], util_map

def compute_fill_pct(gross_weight_g: float, empty_weight_g: float, full_weight_g: float) -> float:
    capacity = full_weight_g - empty_weight_g
    if capacity <= 0:
        return 0.0
    pct = (gross_weight_g - empty_weight_g) * 100.0 / capacity
    return max(0.0, min(100.0, pct))

# ---------- Carga políticas para índice ----------
def build_policy_index(db):
    pols = list(db.sla_policies.find({}, {"_id":1,"airline":1,"flight_type":1,"category":1,"priority":1,"rules":1}))
    index = {}
    for p in pols:
        key = (p["airline"], p["flight_type"], p["category"])
        index.setdefault(key, []).append(p)
    for k in index:
        index[k].sort(key=lambda x: x.get("priority",10))
    return index

def resolve_decision(db, inspection: Dict[str, Any], pol_index) -> Dict[str, Any]:
    airline  = inspection["airline"]
    ftype    = inspection["flight_type"]
    category = inspection["catalog"].get("category") or "Any"
    dest     = inspection.get("destination", {})

    obs = {
        "seal"    : inspection["observed"]["seal"],
        "clean"   : inspection["observed"]["clean"],
        "label"   : inspection["observed"]["label"],
        "fill_pct": float(inspection["derived"]["fill_pct"])
    }

    candidates = (pol_index.get((airline, ftype, category), []) +
                  pol_index.get((airline, ftype, "Any"), []))

    policy_id = None
    rule_hit  = None
    verdict   = None
    allowed   = None

    for pol in candidates:
        for rule in pol.get("rules", []):
            if _match_cond(obs, dest, rule.get("if", {})):
                policy_id = pol["_id"]
                rule_hit  = rule.get("name")
                then      = rule.get("then", {})
                verdict   = then.get("verdict")
                allowed   = then.get("allowed_actions")
                break
        if verdict or allowed:
            break

    if verdict:
        recommended = verdict
        util_map = {verdict: UTILITY_WEIGHTS.get(verdict, 0.0)}
    else:
        recommended, util_map = _pick_best_action(allowed)

    decision = {
        "inspection_id": inspection["_id"],
        "policy_id": policy_id,
        "rule_hit": rule_hit,
        "allowed_actions": allowed if allowed else [recommended],
        "utility": util_map,
        "recommended": recommended,
        "final_action": recommended,
        "explanations": [
            f"fill_pct={obs['fill_pct']}%",
            f"seal={obs['seal']}",
            f"clean={obs['clean']}",
            f"label={obs['label']}",
            f"airline={airline}, flight_type={ftype}, category={category}"
        ],
        "sla_compliant": bool(policy_id and rule_hit),
        "created_at": now_extjson()
    }
    return decision

# ---------- Procesar UNA botella ----------
def process_single(db, *, airline: str, flight_type: str, dest_country: str,
                   ean: str, gross_weight_g: float, seal: str, clean: str, label: str,
                   station: str = "", operator_id: str = "") -> Dict[str, Any]:
    cat = db.bottle_catalog.find_one({"ean": str(ean)})
    if not cat:
        raise ValueError(f"EAN {ean} no existe en bottle_catalog")

    fill_pct = round(compute_fill_pct(gross_weight_g, cat["empty_weight_g"], cat["full_weight_g"]), 1)

    ins_doc = {
        "_id": str(uuid.uuid4()),
        "airline": airline,
        "flight_type": flight_type,
        "operator_id": operator_id,
        "station": station,
        "destination": {"country": dest_country},
        "scan": {"ean": str(ean)},
        "observed": {
            "gross_weight_g": float(gross_weight_g),
            "seal": seal,
            "clean": clean,
            "label": label
        },
        "catalog": {
            "brand": cat.get("brand"),
            "category": cat.get("category"),
            "volume_ml": cat.get("volume_ml"),
            "empty_weight_g": cat.get("empty_weight_g"),
            "full_weight_g": cat.get("full_weight_g")
        },
        "derived": {
            "net_liquid_g": max(0.0, float(gross_weight_g) - float(cat["empty_weight_g"])),
            "fill_pct": fill_pct
        },
        "created_at": now_extjson()
    }

    # Insert inspection
    db.inspections.insert_one(ins_doc)

    # Build policy index once per session (or pass it in)
    pol_index = build_policy_index(db)
    dec_doc = resolve_decision(db, ins_doc, pol_index)

    # Insert decision
    db.decisions.insert_one(dec_doc)
    return {"inspection": ins_doc, "decision": dec_doc}

# ---------- Procesar CSV de escaneos ----------
# CSV esperado: airline,flight_type,ean,gross_weight_g,seal,clean,label,dest_country,station,operator_id
def process_csv(db, csv_path: str) -> Tuple[int,int]:
    df = pd.read_csv(csv_path)
    pol_index = build_policy_index(db)

    ins_bulk = []
    dec_bulk = []

    for _, r in df.iterrows():
        ean = str(r["ean"])
        cat = db.bottle_catalog.find_one({"ean": ean})
        if not cat:
            print(f"[WARN] EAN {ean} no está en bottle_catalog - se omite")
            continue

        fill_pct = round(compute_fill_pct(float(r["gross_weight_g"]), cat["empty_weight_g"], cat["full_weight_g"]), 1)
        ins_id = str(uuid.uuid4())

        ins_doc = {
            "_id": ins_id,
            "airline": str(r["airline"]),
            "flight_type": str(r["flight_type"]),
            "operator_id": str(r.get("operator_id","")),
            "station": str(r.get("station","")),
            "destination": {"country": str(r["dest_country"])},
            "scan": {"ean": ean},
            "observed": {
                "gross_weight_g": float(r["gross_weight_g"]),
                "seal": str(r["seal"]),
                "clean": str(r["clean"]),
                "label": str(r["label"])
            },
            "catalog": {
                "brand": cat.get("brand"),
                "category": cat.get("category"),
                "volume_ml": cat.get("volume_ml"),
                "empty_weight_g": cat.get("empty_weight_g"),
                "full_weight_g": cat.get("full_weight_g")
            },
            "derived": {
                "net_liquid_g": max(0.0, float(r["gross_weight_g"]) - float(cat["empty_weight_g"])),
                "fill_pct": fill_pct
            },
            "created_at": now_extjson()
        }
        ins_bulk.append(ins_doc)

        dec_doc = resolve_decision(db, ins_doc, pol_index)
        dec_bulk.append(dec_doc)

    if ins_bulk: db.inspections.insert_many(ins_bulk)
    if dec_bulk: db.decisions.insert_many(dec_bulk)
    return len(ins_bulk), len(dec_bulk)

# ---------- CLI mínima ----------
if __name__ == "__main__":
    import argparse
    client, db = connect()
    ensure_indexes(db)

    parser = argparse.ArgumentParser(description="GateGroup Decision Engine (Mongo)")
    sub = parser.add_subparsers(dest="cmd")

    one = sub.add_parser("one", help="Procesa una sola botella")
    one.add_argument("--airline", required=True)
    one.add_argument("--flight_type", required=True)
    one.add_argument("--dest_country", required=True)
    one.add_argument("--ean", required=True)
    one.add_argument("--gross_weight_g", required=True, type=float)
    one.add_argument("--seal", required=True, choices=["Sealed","Opened","Resealed"])
    one.add_argument("--clean", required=True)  # e.g., Good/Fair/Excellent/Poor
    one.add_argument("--label", required=True)  # e.g., Intact/Heavily_Damaged/Acceptable
    one.add_argument("--station", default="")
    one.add_argument("--operator_id", default="")

    batch = sub.add_parser("batch", help="Procesa un CSV de escaneos")
    batch.add_argument("--csv", required=True)

    args = parser.parse_args()

    if args.cmd == "one":
        res = process_single(
            db,
            airline=args.airline, flight_type=args.flight_type, dest_country=args.dest_country,
            ean=args.ean, gross_weight_g=args.gross_weight_g,
            seal=args.seal, clean=args.clean, label=args.label,
            station=args.station, operator_id=args.operator_id
        )
        print("Recommended:", res["decision"]["recommended"])
        print("Rule:", res["decision"]["rule_hit"], "Policy:", res["decision"]["policy_id"])
    elif args.cmd == "batch":
        nins, ndec = process_csv(db, args.csv)
        print(f"Inserted inspections: {nins}, decisions: {ndec}")
    else:
        parser.print_help()
