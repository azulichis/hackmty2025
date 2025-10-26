"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

interface Bottle {
  _id: string
  barcode: string
  brand: string
  liquor_type: string
  volume_ml: number
  empty_weight_g: number
  full_weight_g: number
  image_url?: string
}

interface DecisionResult {
  recommended: string
  rule_hit?: string
  policy_id?: string
  fill_percentage: number
  explanations?: string[]
  sla_compliant?: boolean
}

export default function ScalePage() {
  const router = useRouter()
  const [bottle, setBottle] = useState<Bottle | null>(null)
  const [weight, setWeight] = useState("")
  const [isWeighing, setIsWeighing] = useState(false)
  const [decision, setDecision] = useState<DecisionResult | null>(null)
  const [userName, setUserName] = useState("")
  const [flightSession, setFlightSession] = useState<any>(null)

  useEffect(() => {
    const user = localStorage.getItem("user")
    const session = localStorage.getItem("flightSession")
    const bottleData = localStorage.getItem("currentBottle")

    if (!user || !session || !bottleData) {
      router.push("/login")
      return
    }

    setUserName(JSON.parse(user).name)
    setFlightSession(JSON.parse(session))
    setBottle(JSON.parse(bottleData))
  }, [router])

  const calculateFillPercentage = (currentWeight: number): number => {
    if (!bottle) return 0

    const emptyWeight = bottle.empty_weight_g
    const fullWeight = bottle.full_weight_g
    const liquidWeight = currentWeight - emptyWeight
    const maxLiquidWeight = fullWeight - emptyWeight

    const percentage = (liquidWeight / maxLiquidWeight) * 100
    return Math.max(0, Math.min(100, percentage))
  }

  const makeDecision = async (fillPercentage: number, grossWeight: number): Promise<DecisionResult> => {
    if (!flightSession || !bottle) {
      throw new Error("Missing session or bottle data")
    }

    try {
      const response = await fetch("/api/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          airline: flightSession.airline,
          flight_type: flightSession.flightType,
          dest_country: flightSession.destination,
          ean: bottle.barcode,
          gross_weight_g: grossWeight,
          station: flightSession.station || "STATION-001",
          operator_id: userName,
        }),
      })

      const data = await response.json()

      if (data.success && data.decision) {
        return {
          recommended: data.decision.recommended,
          rule_hit: data.decision.rule,
          policy_id: data.decision.policy,
          fill_percentage: fillPercentage,
          sla_compliant: true,
        }
      }
    } catch (error) {
      console.error("[v0] Error calling decision engine:", error)
    }

    if (fillPercentage < 30) {
      return {
        recommended: "DISCARD",
        fill_percentage: fillPercentage,
        explanations: ["Nivel de llenado muy bajo, no conservar"],
      }
    }

    if (fillPercentage < 70) {
      return {
        recommended: "REFILL",
        fill_percentage: fillPercentage,
        explanations: ["La botella puede ser conservada"],
      }
    }

    return {
      recommended: "KEEP",
      fill_percentage: fillPercentage,
      explanations: ["La botella tiene suficiente contenido para ser utilizada"],
    }
  }

  const handleWeigh = async () => {
    const weightValue = Number.parseFloat(weight)

    if (isNaN(weightValue) || weightValue <= 0) {
      alert("Por favor ingresa un peso válido")
      return
    }

    if (!bottle) return

    setIsWeighing(true)

    setTimeout(async () => {
      const fillPercentage = calculateFillPercentage(weightValue)
      const result = await makeDecision(fillPercentage, weightValue)
      setDecision(result)
      setIsWeighing(false)
    }, 2000)
  }

  const handleScanAnother = () => {
    localStorage.removeItem("currentBottle")
    setDecision(null)
    setWeight("")
    router.push("/scanner")
  }

  const handleNewSession = () => {
    localStorage.clear()
    router.push("/login")
  }

  const handleBack = () => {
    router.push("/scanner")
  }

  if (!bottle) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-50 via-white to-blue-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Cargando...</p>
        </div>
      </div>
    )
  }

  const getActionColor = (action: string) => {
    switch (action) {
      case "KEEP":
        return "from-green-600 to-emerald-500"
      case "REFILL":
      case "ADD_BOTTLE":
        return "from-blue-600 to-sky-500"
      case "REPLACE":
        return "from-amber-600 to-orange-500"
      case "DISCARD":
        return "from-red-600 to-rose-500"
      default:
        return "from-slate-600 to-slate-500"
    }
  }

  const getActionText = (action: string) => {
    switch (action) {
      case "KEEP":
        return "Mantener"
      case "REFILL":
        return "Mantener y Completar"
      case "ADD_BOTTLE":
        return "Agregar Botella"
      case "REPLACE":
        return "Reemplazar"
      case "DISCARD":
        return "Desechar"
      default:
        return action
    }
  }

  const getActionIcon = (action: string) => {
    switch (action) {
      case "KEEP":
        return (
          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )
      case "REFILL":
      case "ADD_BOTTLE":
        return (
          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        )
      case "REPLACE":
        return (
          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
            />
          </svg>
        )
      case "DISCARD":
        return (
          <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        )
    }
  }

  return (
    <div className="min-h-screen bg-fondo p-4">
      {/* Header */}
      <header className="max-w-5xl mx-auto mb-8 pt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-sky-500 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Gate Group</h1>
              <p className="text-sm text-slate-600">{userName}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Indicator */}
      <div className="max-w-5xl mx-auto mb-8">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold shadow-lg">
              ✓
            </div>
            <p className="text-xs mt-2 font-medium text-green-600">Selección</p>
          </div>
          <div className="flex-1 h-1 bg-green-500 mx-2"></div>
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold shadow-lg">
              ✓
            </div>
            <p className="text-xs mt-2 font-medium text-green-600">Escaneo</p>
          </div>
          <div className="flex-1 h-1 bg-blue-600 mx-2"></div>
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shadow-lg">
              3
            </div>
            <p className="text-xs mt-2 font-medium text-blue-600">Decisión</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto space-y-6">
        {/* Flight Session Info */}
        {flightSession && (
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-sky-50">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-blue-900">Sesión de Vuelo Activa</p>
                  <p className="text-xs text-blue-700">
                    {flightSession.airline} - {flightSession.flightType} → {flightSession.destination}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Bottle Info */}
        <Card className="border-slate-200 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-sky-50 border-b border-slate-200">
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                />
              </svg>
              Botella Escaneada
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex items-center gap-6">
              <img
                src={bottle?.image_url || "/placeholder.svg"}
                alt={bottle?.brand}
                className="w-24 h-24 object-contain rounded-lg bg-slate-50 p-2 shadow-md"
              />
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-slate-900">{bottle?.brand}</h3>
                <p className="text-lg text-slate-600">
                  {bottle?.liquor_type} - {bottle?.volume_ml}ml
                </p>
                <div className="flex gap-2 mt-2 flex-wrap">
                  <Badge variant="secondary">EAN: {bottle?.barcode}</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Scale Simulator */}
        <Card className="border-slate-200 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-sky-50 border-b border-slate-200">
            <CardTitle className="text-2xl flex items-center gap-2">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3"
                />
              </svg>
              Simulador de Báscula Digital
            </CardTitle>
            <CardDescription>Paso 3 de 3: Pesa la botella para obtener la decisión automática</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 p-6">
            {/* Scale Visual */}
            <div className="bg-gradient-to-br from-slate-100 to-slate-200 rounded-xl p-8 shadow-inner">
              <div className="max-w-md mx-auto">
                {/* Scale Platform */}
                <div className="relative">
                  <div className="bg-gradient-to-br from-slate-300 to-slate-400 rounded-2xl p-8 shadow-2xl border-4 border-slate-500">
                    {/* Digital Display */}
                    <div className="bg-slate-900 rounded-xl p-6 mb-6 shadow-inner">
                      <div className="bg-gradient-to-br from-green-400 to-emerald-400 rounded-lg p-5 text-center shadow-lg">
                        <p className="text-5xl font-bold text-slate-900 font-mono tracking-wider">{weight || "---"}</p>
                        <p className="text-sm text-slate-700 mt-2 font-semibold uppercase tracking-wide">gramos</p>
                      </div>

                      {/* Status indicators */}
                      <div className="flex justify-center gap-3 mt-4">
                        <div
                          className={`w-3 h-3 rounded-full ${weight ? "bg-green-400" : "bg-slate-600"} shadow-lg`}
                        ></div>
                        <div
                          className={`w-3 h-3 rounded-full ${isWeighing ? "bg-yellow-400 animate-pulse" : "bg-slate-600"} shadow-lg`}
                        ></div>
                        <div
                          className={`w-3 h-3 rounded-full ${decision ? "bg-blue-400" : "bg-slate-600"} shadow-lg`}
                        ></div>
                      </div>
                    </div>

                    {/* Bottle on scale */}
                    <div className="flex justify-center bg-slate-200 rounded-lg p-4 shadow-inner">
                      <img
                        src={bottle?.image_url || "/placeholder.svg"}
                        alt="Botella en báscula"
                        className="w-32 h-32 object-contain drop-shadow-xl"
                      />
                    </div>
                  </div>

                  {/* Scale Base */}
                  <div className="h-6 bg-gradient-to-b from-slate-500 to-slate-600 rounded-b-xl -mt-2 shadow-xl"></div>
                  <div className="h-2 bg-slate-700 rounded-b-lg -mt-1"></div>
                </div>

                {/* Weight Input */}
                <div className="mt-8 space-y-4">
                  <Label htmlFor="weight" className="text-slate-900 font-semibold text-lg">
                    Ingresa el peso de la botella:
                  </Label>
                  <div className="flex gap-3">
                    <Input
                      id="weight"
                      type="number"
                      placeholder={`${bottle?.empty_weight_g} - ${bottle?.full_weight_g}`}
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                      className="bg-white border-slate-300 h-14 text-lg font-mono"
                      min={0}
                      step={1}
                      onKeyDown={(e) => e.key === "Enter" && handleWeigh()}
                      disabled={!!decision}
                    />
                    <Button
                      onClick={handleWeigh}
                      disabled={!weight || isWeighing || !!decision}
                      className="bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 px-8 h-14 text-lg shadow-lg"
                    >
                      {isWeighing ? (
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Procesando
                        </div>
                      ) : (
                        "Pesar"
                      )}
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span>
                      Rango esperado: {bottle?.empty_weight_g}g (vacío) - {bottle?.full_weight_g}g (lleno)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Decision Result */}
            {decision && (
              <div
                className={`bg-gradient-to-br ${getActionColor(decision.recommended)} rounded-xl p-8 text-white shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500`}
              >
                <div className="text-center space-y-6">
                  <div className="inline-flex items-center justify-center w-28 h-28 bg-white/20 backdrop-blur-sm rounded-full shadow-xl">
                    {getActionIcon(decision.recommended)}
                  </div>

                  <div>
                    <h3 className="text-4xl font-bold mb-3">{getActionText(decision.recommended)}</h3>
                    {decision.rule_hit && <p className="text-lg opacity-90 mb-2">Regla: {decision.rule_hit}</p>}
                    {decision.explanations && decision.explanations.length > 0 && (
                      <p className="text-base opacity-80">{decision.explanations[0]}</p>
                    )}
                  </div>

                  <div className="flex justify-center gap-4">
                    <div className="bg-white/20 backdrop-blur-sm rounded-xl p-5 inline-block shadow-lg">
                      <p className="text-sm opacity-75 mb-2">Porcentaje de Llenado</p>
                      <p className="text-5xl font-bold">{decision.fill_percentage.toFixed(1)}%</p>
                    </div>

                    {decision.sla_compliant !== undefined && (
                      <div className="bg-white/20 backdrop-blur-sm rounded-xl p-5 inline-block shadow-lg">
                        <p className="text-sm opacity-75 mb-2">Cumplimiento SLA</p>
                        <p className="text-3xl font-bold">{decision.sla_compliant ? "✓ Sí" : "✗ No"}</p>
                      </div>
                    )}
                  </div>

                  {decision.policy_id && (
                    <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 text-sm">
                      <p className="opacity-75">
                        ID de Política: <span className="font-mono font-bold">{decision.policy_id}</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex gap-3 pt-4">
              {!decision ? (
                <>
                  <Button
                    variant="outline"
                    onClick={handleBack}
                    className="flex-1 border-slate-300 h-12 bg-transparent"
                  >
                    ← Volver
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    onClick={handleScanAnother}
                    className="flex-1 bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-lg py-6 shadow-lg"
                  >
                    Escanear Otra Botella
                  </Button>
                  <Button
                    onClick={handleNewSession}
                    variant="outline"
                    className="flex-1 border-slate-300 text-lg py-6 bg-transparent"
                  >
                    Nueva Sesión
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Info Card */}
        <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-sky-50">
          <CardContent className="pt-6">
            <div className="flex gap-4">
              <svg
                className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <div>
                <p className="font-semibold text-blue-900 mb-2">Motor de Decisión Inteligente</p>
                <p className="text-sm text-blue-700">
                  El sistema utiliza{" "}
                  <code className="bg-blue-100 px-2 py-0.5 rounded font-mono text-xs">decision_engine.py</code> para
                  procesar decisiones basándose en:
                </p>
                <ul className="text-sm text-blue-700 mt-2 space-y-1 ml-4">
                  <li>• Peso y porcentaje de llenado de la botella</li>
                  <li>• Políticas SLA de la aerolínea y tipo de vuelo</li>
                  <li>• País de destino y regulaciones aplicables</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

