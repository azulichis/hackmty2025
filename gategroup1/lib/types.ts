export interface Airline {
  _id: string
  name: string
  code: string
  flight_types: FlightType[]
}

export interface FlightType {
  type: string
  name: string
  policies: Policies
}

export interface Policies {
  min_fill_percentage?: number
  allowed_conditions?: string[]
  premium_brands_only?: boolean
  [key: string]: any
}

export interface Bottle {
  _id: string
  barcode: string
  brand: string
  liquor_type: string
  volume_ml: number
  empty_weight_g: number
  full_weight_g: number
  image_url?: string
}

export interface DecisionResult {
  action: "keep" | "refill" | "discard"
  reason: string
  fill_percentage: number
}

export interface DecisionEngineResult {
  recommended: "KEEP" | "REFILL" | "ADD_BOTTLE" | "REPLACE" | "DISCARD"
  rule_hit?: string
  policy_id?: string
  fill_percentage: number
  explanations?: string[]
  sla_compliant?: boolean
  allowed_actions?: string[]
  utility?: Record<string, number>
}
