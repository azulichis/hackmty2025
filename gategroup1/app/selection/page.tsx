"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"

const AIRLINES = [
  {
    id: "AA",
    name: "American Airlines",
    code: "AA",
    logo: "🇺🇸",
    flightTypes: [
      { id: "economy", name: "Económica", description: "Servicio estándar" },
      { id: "premium_economy", name: "Premium Economy", description: "Espacio adicional" },
      { id: "business", name: "Business", description: "Servicio premium" },
      { id: "first", name: "Primera Clase", description: "Máximo lujo" },
    ],
  },
  {
    id: "DL",
    name: "Delta Airlines",
    code: "DL",
    logo: "🔺",
    flightTypes: [
      { id: "main_cabin", name: "Main Cabin", description: "Clase principal" },
      { id: "comfort_plus", name: "Comfort+", description: "Comodidad mejorada" },
      { id: "delta_one", name: "Delta One", description: "Suite premium" },
    ],
  },
  {
    id: "UA",
    name: "United Airlines",
    code: "UA",
    logo: "🌐",
    flightTypes: [
      { id: "economy", name: "Economy", description: "Servicio básico" },
      { id: "economy_plus", name: "Economy Plus", description: "Más espacio" },
      { id: "polaris", name: "Polaris Business", description: "Business class" },
    ],
  },
  {
    id: "LH",
    name: "Lufthansa",
    code: "LH",
    logo: "🇩🇪",
    flightTypes: [
      { id: "economy", name: "Economy", description: "Clase turista" },
      { id: "premium_economy", name: "Premium Economy", description: "Confort superior" },
      { id: "business", name: "Business", description: "Clase ejecutiva" },
      { id: "first", name: "First Class", description: "Primera clase" },
    ],
  },
  {
    id: "BA",
    name: "British Airways",
    code: "BA",
    logo: "🇬🇧",
    flightTypes: [
      { id: "economy", name: "World Traveller", description: "Clase turista" },
      { id: "premium_economy", name: "World Traveller Plus", description: "Premium" },
      { id: "business", name: "Club World", description: "Business" },
      { id: "first", name: "First", description: "Primera clase" },
    ],
  },
]

const DESTINATIONS = [
  { code: "US", name: "Estados Unidos", flag: "🇺🇸" },
  { code: "MX", name: "México", flag: "🇲🇽" },
  { code: "CA", name: "Canadá", flag: "🇨🇦" },
  { code: "UK", name: "Reino Unido", flag: "🇬🇧" },
  { code: "DE", name: "Alemania", flag: "🇩🇪" },
  { code: "FR", name: "Francia", flag: "🇫🇷" },
  { code: "ES", name: "España", flag: "🇪🇸" },
  { code: "BR", name: "Brasil", flag: "🇧🇷" },
  { code: "AR", name: "Argentina", flag: "🇦🇷" },
  { code: "JP", name: "Japón", flag: "🇯🇵" },
]

export default function SelectionPage() {
  const router = useRouter()
  const [userName, setUserName] = useState("")
  const [selectedAirline, setSelectedAirline] = useState("")
  const [selectedFlightType, setSelectedFlightType] = useState("")
  const [selectedDestination, setSelectedDestination] = useState("")
  const [station, setStation] = useState("")

  useEffect(() => {
    const user = localStorage.getItem("user")
    if (!user) {
      router.push("/login")
      return
    }
    const userData = JSON.parse(user)
    setUserName(userData.name)

    // Set default station based on user
    setStation(userData.employeeId || "STATION-001")

    const existingSession = localStorage.getItem("flightSession")
    if (existingSession) {
      const session = JSON.parse(existingSession)
      setSelectedAirline(session.airline)
      setSelectedFlightType(session.flightType)
      setSelectedDestination(session.destination)
    }
  }, [router])

  const selectedAirlineData = AIRLINES.find((a) => a.id === selectedAirline)
  const selectedFlightTypeData = selectedAirlineData?.flightTypes.find((f) => f.id === selectedFlightType)

  const handleContinue = () => {
    if (!selectedAirline || !selectedFlightType || !selectedDestination) {
      alert("Por favor completa todos los campos")
      return
    }

    localStorage.setItem(
      "flightSession",
      JSON.stringify({
        airline: selectedAirline,
        flightType: selectedFlightType,
        destination: selectedDestination,
        station,
      }),
    )

    router.push("/scanner")
  }

  const handleLogout = () => {
    localStorage.clear()
    router.push("/login")
  }

  const isFormComplete = selectedAirline && selectedFlightType && selectedDestination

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
                  d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Gate Group</h1>
              <p className="text-sm text-slate-600">Bienvenido, {userName}</p>
            </div>
          </div>
          <Button variant="outline" onClick={handleLogout} className="border-slate-300 bg-transparent">
            Cerrar Sesión
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between max-w-2xl mx-auto">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shadow-lg">
                1
              </div>
              <p className="text-xs mt-2 font-medium text-blue-600">Selección</p>
            </div>
            <div className="flex-1 h-1 bg-slate-200 mx-2"></div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center font-bold">
                2
              </div>
              <p className="text-xs mt-2 text-slate-400">Escaneo</p>
            </div>
            <div className="flex-1 h-1 bg-slate-200 mx-2"></div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center font-bold">
                3
              </div>
              <p className="text-xs mt-2 text-slate-400">Decisión</p>
            </div>
          </div>
        </div>

        <Card className="border-slate-200 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-sky-50 border-b border-slate-200">
            <CardTitle className="text-2xl">Información del Vuelo</CardTitle>
            <CardDescription>
              Configura los detalles del vuelo una vez por sesión. Podrás procesar múltiples botellas después.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {/* Airline and Flight Selection */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <Label htmlFor="airline" className="text-base font-semibold flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                    />
                  </svg>
                  Aerolínea
                </Label>
                <Select value={selectedAirline} onValueChange={setSelectedAirline}>
                  <SelectTrigger id="airline" className="border-slate-300 h-12">
                    <SelectValue placeholder="Selecciona una aerolínea" />
                  </SelectTrigger>
                  <SelectContent>
                    {AIRLINES.map((airline) => (
                      <SelectItem key={airline.id} value={airline.id}>
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{airline.logo}</span>
                          <div>
                            <p className="font-medium">{airline.name}</p>
                            <p className="text-xs text-slate-500">{airline.code}</p>
                          </div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedAirlineData && (
                  <Badge variant="secondary" className="mt-2">
                    {selectedAirlineData.flightTypes.length} tipos de vuelo disponibles
                  </Badge>
                )}
              </div>

              <div className="space-y-3">
                <Label htmlFor="flight-type" className="text-base font-semibold flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                    />
                  </svg>
                  Tipo de Vuelo
                </Label>
                <Select value={selectedFlightType} onValueChange={setSelectedFlightType} disabled={!selectedAirline}>
                  <SelectTrigger id="flight-type" className="border-slate-300 h-12">
                    <SelectValue placeholder="Selecciona el tipo de vuelo" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedAirlineData?.flightTypes.map((flightType) => (
                      <SelectItem key={flightType.id} value={flightType.id}>
                        <div>
                          <p className="font-medium">{flightType.name}</p>
                          <p className="text-xs text-slate-500">{flightType.description}</p>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedFlightTypeData && (
                  <Badge variant="secondary" className="mt-2">
                    {selectedFlightTypeData.description}
                  </Badge>
                )}
              </div>
            </div>

            {/* Destination */}
            <div className="space-y-3">
              <Label htmlFor="destination" className="text-base font-semibold flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                País de Destino
              </Label>
              <Select value={selectedDestination} onValueChange={setSelectedDestination}>
                <SelectTrigger id="destination" className="border-slate-300 h-12">
                  <SelectValue placeholder="Selecciona el destino" />
                </SelectTrigger>
                <SelectContent>
                  {DESTINATIONS.map((dest) => (
                    <SelectItem key={dest.code} value={dest.code}>
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{dest.flag}</span>
                        <span className="font-medium">{dest.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Summary Card */}
            {isFormComplete && (
              <div className="bg-gradient-to-br from-blue-50 to-sky-50 border border-blue-200 rounded-xl p-6 mt-6">
                <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  Resumen de Vuelo
                </h4>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-slate-600">Aerolínea:</p>
                    <p className="font-medium text-slate-900">{selectedAirlineData?.name}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">Tipo de Vuelo:</p>
                    <p className="font-medium text-slate-900">{selectedFlightTypeData?.name}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">Destino:</p>
                    <p className="font-medium text-slate-900">
                      {DESTINATIONS.find((d) => d.code === selectedDestination)?.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-600">Estación:</p>
                    <p className="font-medium text-slate-900">{station}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Continue Button */}
            <div className="pt-4">
              <Button
                onClick={handleContinue}
                className="w-full bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-lg py-6 shadow-lg"
                disabled={!isFormComplete}
              >
                {isFormComplete ? "Continuar al Escaneo →" : "Completa todos los campos"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
