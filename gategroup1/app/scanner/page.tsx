"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Bottle } from "@/lib/types"

export default function ScannerPage() {
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [barcode, setBarcode] = useState("")
  const [scannedBottle, setScannedBottle] = useState<Bottle | null>(null)
  const [isScanning, setIsScanning] = useState(false)
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [error, setError] = useState("")
  const [userName, setUserName] = useState("")
  const [flightSession, setFlightSession] = useState<any>(null)
  const [codeReaderInstance, setCodeReaderInstance] = useState<any>(null)
  const [currentStream, setCurrentStream] = useState<MediaStream | null>(null)

  useEffect(() => {
    const user = localStorage.getItem("user")
    const session = localStorage.getItem("flightSession")

    if (!user || !session) {
      router.push("/login")
      return
    }

    setUserName(JSON.parse(user).name)
    setFlightSession(JSON.parse(session))

    const loadZXing = async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/library")
        const reader = new BrowserMultiFormatReader()
        setCodeReaderInstance(reader)
      } catch (err) {
        console.error("[v0] Error loading ZXing:", err)
      }
    }

    loadZXing()

    return () => {
      stopCamera()
    }
  }, [router])

  const mockBottles: Bottle[] = [
    {
      _id: "1",
      barcode: "080432400906",
      brand: "Jack Daniel's",
      liquor_type: "Whiskey",
      volume_ml: 750,
      empty_weight_g: 450,
      full_weight_g: 1200,
      image_url: "/jack-daniels-whiskey-bottle.jpg",
    },
    {
      _id: "2",
      barcode: "7312040017072",
      brand: "Absolut Vodka",
      liquor_type: "Vodka",
      volume_ml: 1000,
      empty_weight_g: 500,
      full_weight_g: 1500,
      image_url: "/absolut-vodka-bottle.jpg",
    },
    {
      _id: "3",
      barcode: "080480005009",
      brand: "Bacardi",
      liquor_type: "Ron",
      volume_ml: 750,
      empty_weight_g: 420,
      full_weight_g: 1170,
      image_url: "/bacardi-rum-bottle.jpg",
    },
    {
      _id: "4",
      barcode: "088110140007",
      brand: "Johnnie Walker Black",
      liquor_type: "Whiskey",
      volume_ml: 750,
      empty_weight_g: 480,
      full_weight_g: 1230,
      image_url: "/johnnie-walker-black-label-bottle.jpg",
    },
  ]

  const startCamera = async () => {
    if (!codeReaderInstance || !videoRef.current) return

    try {
      setError("")
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      })

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }

      setCurrentStream(stream)
      setIsCameraActive(true)

      // Start decoding
      codeReaderInstance.decodeFromVideoDevice(undefined, videoRef.current, (result: any, err: any) => {
        if (result) {
          const text = result.getText()
          handleBarcodeDetected(text)
        }
      })
    } catch (err) {
      console.error("[v0] Error starting camera:", err)
      setError("No se pudo acceder a la cámara. Verifica los permisos.")
    }
  }

  const stopCamera = () => {
    if (codeReaderInstance) {
      try {
        codeReaderInstance.reset()
      } catch (e) {
        console.error("[v0] Error resetting code reader:", e)
      }
    }

    if (currentStream) {
      currentStream.getTracks().forEach((track) => track.stop())
      setCurrentStream(null)
    }

    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }

    setIsCameraActive(false)
  }

  const handleBarcodeDetected = (code: string) => {
    console.log("[v0] Barcode detected:", code)
    setBarcode(code)
    handleScan(code)
    stopCamera()
  }

  const handleScan = (code?: string) => {
    const searchCode = code || barcode
    if (!searchCode) return

    setIsScanning(true)
    setError("")

    setTimeout(() => {
      const bottle = mockBottles.find((b) => b.barcode === searchCode)

      if (bottle) {
        setScannedBottle(bottle)
        setError("")
      } else {
        setError("Código de barras no encontrado en el catálogo")
        setScannedBottle(null)
      }

      setIsScanning(false)
    }, 500)
  }

  const handleContinue = () => {
    if (!scannedBottle) {
      alert("Por favor escanea una botella primero")
      return
    }

    localStorage.setItem("currentBottle", JSON.stringify(scannedBottle))

    router.push("/scale")
  }

  const handleBack = () => {
    router.push("/selection")
  }

  const isFormComplete = !!scannedBottle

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
                  d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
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
          <div className="flex-1 h-1 bg-blue-600 mx-2"></div>
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shadow-lg">
              2
            </div>
            <p className="text-xs mt-2 font-medium text-blue-600">Escaneo</p>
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

        <Card className="border-slate-200 shadow-xl">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-sky-50 border-b border-slate-200">
            <CardTitle className="text-2xl flex items-center gap-2">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
                />
              </svg>
              Escanear Código de Barras
            </CardTitle>
            <CardDescription>Paso 2 de 3: Identifica la botella mediante su código EAN o QR</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 p-6">
            {/* Camera Scanner */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-xl p-6 text-center shadow-2xl">
              <div className="max-w-2xl mx-auto">
                {/* Video Element */}
                <div className="relative bg-black rounded-lg overflow-hidden mb-4" style={{ aspectRatio: "16/9" }}>
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    playsInline
                    style={{ display: isCameraActive ? "block" : "none" }}
                  />

                  {!isCameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-800">
                      <div className="text-center">
                        <svg
                          className="w-24 h-24 mx-auto text-white/50 mb-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                          />
                        </svg>
                        <p className="text-white/70 text-sm">Cámara desactivada</p>
                      </div>
                    </div>
                  )}

                  {/* Scanning overlay */}
                  {isCameraActive && (
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute inset-0 border-4 border-blue-500/30 rounded-lg"></div>
                      <div className="absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent animate-pulse"></div>
                    </div>
                  )}
                </div>

                {/* Camera Controls */}
                <div className="flex gap-3 justify-center mb-6">
                  <Button
                    onClick={startCamera}
                    disabled={isCameraActive}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    Iniciar Cámara
                  </Button>
                  <Button
                    onClick={stopCamera}
                    disabled={!isCameraActive}
                    variant="outline"
                    className="bg-red-600 hover:bg-red-700 text-white border-red-600"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"
                      />
                    </svg>
                    Detener
                  </Button>
                </div>

                {/* Manual Input */}
                <div className="space-y-3">
                  <Label htmlFor="barcode" className="text-white text-left block font-medium">
                    O ingresa el código manualmente:
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="barcode"
                      type="text"
                      placeholder="080432400906"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      className="bg-white/90 border-white/30 text-slate-900 h-12 text-lg font-mono"
                      onKeyDown={(e) => e.key === "Enter" && handleScan()}
                    />
                    <Button
                      onClick={() => handleScan()}
                      disabled={!barcode || isScanning}
                      className="bg-white text-blue-600 hover:bg-white/90 px-6"
                    >
                      {isScanning ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                          Buscando
                        </div>
                      ) : (
                        "Buscar"
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-5 text-red-800">
                <div className="flex gap-3">
                  <svg
                    className="w-6 h-6 text-red-600 flex-shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <div>
                    <p className="font-semibold">Error de Escaneo</p>
                    <p className="text-sm mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Scanned Bottle Info */}
            {scannedBottle && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6 shadow-lg">
                  <div className="flex items-center gap-2 mb-4">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <h3 className="text-lg font-semibold text-green-900">Botella Identificada</h3>
                  </div>

                  <div className="flex items-start gap-6">
                    <div className="flex-shrink-0">
                      <img
                        src={scannedBottle.image_url || "/placeholder.svg"}
                        alt={scannedBottle.brand}
                        className="w-40 h-40 object-contain rounded-lg bg-white p-3 shadow-md"
                      />
                    </div>
                    <div className="flex-1 space-y-4">
                      <div>
                        <h4 className="text-2xl font-bold text-slate-900">{scannedBottle.brand}</h4>
                        <p className="text-lg text-slate-600">{scannedBottle.liquor_type}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white rounded-lg p-3 shadow-sm">
                          <p className="text-xs text-slate-500 uppercase tracking-wide font-medium">Volumen</p>
                          <p className="text-xl font-bold text-slate-900">{scannedBottle.volume_ml} ml</p>
                        </div>
                        <div className="bg-white rounded-lg p-3 shadow-sm">
                          <p className="text-xs text-slate-500 uppercase tracking-wide font-medium">Código EAN</p>
                          <p className="text-xl font-bold text-slate-900 font-mono">{scannedBottle.barcode}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={handleBack} className="flex-1 border-slate-300 h-12 bg-transparent">
                ← Volver
              </Button>
              <Button
                onClick={handleContinue}
                disabled={!isFormComplete}
                className="flex-1 bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 h-12 text-lg shadow-lg"
              >
                Continuar a Pesaje →
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Help Card */}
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
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <div>
                <p className="font-semibold text-blue-900 mb-2">Códigos de Prueba Disponibles</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="bg-white rounded-lg p-2">
                    <p className="font-mono text-blue-700">080432400906</p>
                    <p className="text-xs text-slate-600">Jack Daniel's</p>
                  </div>
                  <div className="bg-white rounded-lg p-2">
                    <p className="font-mono text-blue-700">7312040017072</p>
                    <p className="text-xs text-slate-600">Absolut Vodka</p>
                  </div>
                  <div className="bg-white rounded-lg p-2">
                    <p className="font-mono text-blue-700">080480005009</p>
                    <p className="text-xs text-slate-600">Bacardi</p>
                  </div>
                  <div className="bg-white rounded-lg p-2">
                    <p className="font-mono text-blue-700">088110140007</p>
                    <p className="text-xs text-slate-600">Johnnie Walker</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
