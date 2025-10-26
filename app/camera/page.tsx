"use client"

import Link from "next/link"
import { useState, useRef, useEffect } from "react"

type HSV = { h: number; s: number; v: number }
type Component = { size: number; cx: number; cy: number }

const DOWNSAMPLE = 4
const MIN_BLOB_CELLS = 40
const MAX_DIM = 960
const OK_STABLE_MS = 2000

function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6
        break
      case gn:
        h = (bn - rn) / d + 2
        break
      case bn:
        h = (rn - gn) / d + 4
        break
    }
    h *= 60
    if (h < 0) h += 360
  }
  const s = max === 0 ? 0 : d / max
  const v = max
  return { h, s, v }
}

function isRed(hsv: HSV): boolean {
  const h = hsv.h,
    s = hsv.s,
    v = hsv.v
  const red1 = h >= 0 && h <= 15
  const red2 = h >= 345 && h <= 360
  return (red1 || red2) && s >= 0.35 && v >= 0.25
}

function isBlue(hsv: HSV): boolean {
  const h = hsv.h,
    s = hsv.s,
    v = hsv.v
  return h >= 200 && h <= 255 && s >= 0.35 && v >= 0.2
}

function findComponents(mask: Uint8Array, gw: number, gh: number): Component[] {
  const visited = new Uint8Array(gw * gh)
  const comps: Component[] = []
  const qx = new Int32Array(gw * gh)
  const qy = new Int32Array(gw * gh)
  const idx = (x: number, y: number) => y * gw + x

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = idx(x, y)
      if (!mask[i] || visited[i]) continue

      visited[i] = 1
      let head = 0,
        tail = 0
      qx[tail] = x
      qy[tail] = y
      tail++

      let count = 0,
        sumx = 0,
        sumy = 0

      while (head < tail) {
        const cx = qx[head],
          cy = qy[head]
        head++
        count++
        sumx += cx
        sumy += cy

        if (cx > 0) {
          const j = idx(cx - 1, cy)
          if (mask[j] && !visited[j]) {
            visited[j] = 1
            qx[tail] = cx - 1
            qy[tail] = cy
            tail++
          }
        }
        if (cx < gw - 1) {
          const j = idx(cx + 1, cy)
          if (mask[j] && !visited[j]) {
            visited[j] = 1
            qx[tail] = cx + 1
            qy[tail] = cy
            tail++
          }
        }
        if (cy > 0) {
          const j = idx(cx, cy - 1)
          if (mask[j] && !visited[j]) {
            visited[j] = 1
            qx[tail] = cx
            qy[tail] = cy - 1
            tail++
          }
        }
        if (cy < gh - 1) {
          const j = idx(cx, cy + 1)
          if (mask[j] && !visited[j]) {
            visited[j] = 1
            qx[tail] = cx
            qy[tail] = cy + 1
            tail++
          }
        }
      }

      if (count >= MIN_BLOB_CELLS)
        comps.push({ size: count, cx: Math.round(sumx / count), cy: Math.round(sumy / count) })
    }
  }
  return comps
}

export default function CameraPage() {
  const [canastaNum, setCanastaNum] = useState(1)
  const [carritoId, setCarritoId] = useState("")
  const [countRed, setCountRed] = useState(0)
  const [countBlue, setCountBlue] = useState(0)
  const [expRed, setExpRed] = useState(0)
  const [expBlue, setExpBlue] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [resolution, setResolution] = useState("-")
  const [verified, setVerified] = useState(false)
  const [showWeightBtn, setShowWeightBtn] = useState(false)
  const [verifyMsg, setVerifyMsg] = useState("")

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafIdRef = useRef<number | null>(null)
  const okSinceRef = useRef<number | null>(null)
  const allowShowWeightBtnRef = useRef(true)

  useEffect(() => {
    const storedCarrito = localStorage.getItem("carritoId") || "CART-01"
    const storedExpRed = Number(localStorage.getItem("expectedRed") || 0)
    const storedExpBlue = Number(localStorage.getItem("expectedBlue") || 0)
    const storedCanasta = Number(localStorage.getItem("canastaNum") || 1)
    const shouldAutostart = localStorage.getItem("autoStartCamera") === "1"

    setCarritoId(storedCarrito)
    setExpRed(storedExpRed)
    setExpBlue(storedExpBlue)
    setCanastaNum(storedCanasta)

    if (shouldAutostart) {
      localStorage.removeItem("autoStartCamera")
      startCamera()
    }
  }, [])

  const status =
    countRed === expRed && countBlue === expBlue ? "ok" : countRed > expRed || countBlue > expBlue ? "bad" : "bad"

  const statusText =
    status === "ok"
      ? "Todo listo"
      : countRed > expRed || countBlue > expBlue
        ? "Sobrante de productos"
        : "Faltan productos"

  const statusHelp =
    status === "ok"
      ? "Las cantidades coinciden con lo esperado."
      : countRed > expRed || countBlue > expBlue
        ? "Retira el excedente hasta coincidir con lo esperado."
        : "Coloca productos hasta igualar los esperados."

  const startCamera = async () => {
    if (!videoRef.current || !canvasRef.current || !overlayRef.current) return

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })

      videoRef.current.srcObject = stream
      streamRef.current = stream
      await videoRef.current.play()

      const vw = videoRef.current.videoWidth
      const vh = videoRef.current.videoHeight
      let outW = vw,
        outH = vh
      if (Math.max(vw, vh) > MAX_DIM) {
        const scale = MAX_DIM / Math.max(vw, vh)
        outW = Math.round(vw * scale)
        outH = Math.round(vh * scale)
      }

      canvasRef.current.width = outW
      canvasRef.current.height = outH
      overlayRef.current.width = outW
      overlayRef.current.height = outH

      setResolution(`${outW}×${outH}`)
      setIsRunning(true)
      loop()
    } catch (err) {
      console.error("Error al abrir la cámara:", err)
      alert("Error al abrir la cámara. Revisa permisos del navegador.")
    }
  }

  const stopCamera = () => {
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setIsRunning(false)
  }

  const loop = () => {
    if (!canvasRef.current || !overlayRef.current || !videoRef.current) return

    const ctx = canvasRef.current.getContext("2d")!
    const octx = overlayRef.current.getContext("2d")!
    const w = canvasRef.current.width,
      h = canvasRef.current.height
    const gw = Math.floor(w / DOWNSAMPLE)
    const gh = Math.floor(h / DOWNSAMPLE)

    const frame = () => {
      if (!videoRef.current || !canvasRef.current || !overlayRef.current) return

      ctx.drawImage(videoRef.current, 0, 0, w, h)
      const img = ctx.getImageData(0, 0, w, h)
      const data = img.data

      const maskRed = new Uint8Array(gw * gh)
      const maskBlue = new Uint8Array(gw * gh)

      for (let gy = 0; gy < gh; gy++) {
        const y = gy * DOWNSAMPLE
        for (let gx = 0; gx < gw; gx++) {
          const x = gx * DOWNSAMPLE
          const i = (y * w + x) * 4
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2]
          const hsv = rgbToHsv(r, g, b)
          if (isRed(hsv)) maskRed[gy * gw + gx] = 1
          if (isBlue(hsv)) maskBlue[gy * gw + gx] = 1
        }
      }

      const compsRed = findComponents(maskRed, gw, gh)
      const compsBlue = findComponents(maskBlue, gw, gh)

      octx.clearRect(0, 0, overlayRef.current!.width, overlayRef.current!.height)
      octx.lineWidth = 2

      // Dibujar detecciones rojas
      octx.strokeStyle = "#ff4d4d"
      octx.fillStyle = "rgba(255,77,77,0.25)"
      for (const c of compsRed) {
        const cx = c.cx * DOWNSAMPLE + DOWNSAMPLE / 2
        const cy = c.cy * DOWNSAMPLE + DOWNSAMPLE / 2
        octx.beginPath()
        octx.arc(cx, cy, 16, 0, Math.PI * 2)
        octx.stroke()
        octx.beginPath()
        octx.arc(cx, cy, 6, 0, Math.PI * 2)
        octx.fill()
      }

      // Dibujar detecciones azules
      octx.strokeStyle = "#57a5ff"
      octx.fillStyle = "rgba(87,165,255,0.25)"
      for (const c of compsBlue) {
        const cx = c.cx * DOWNSAMPLE + DOWNSAMPLE / 2
        const cy = c.cy * DOWNSAMPLE + DOWNSAMPLE / 2
        octx.beginPath()
        octx.arc(cx, cy, 16, 0, Math.PI * 2)
        octx.stroke()
        octx.beginPath()
        octx.arc(cx, cy, 6, 0, Math.PI * 2)
        octx.fill()
      }

      const currRed = compsRed.length
      const currBlue = compsBlue.length

      setCountRed(currRed)
      setCountBlue(currBlue)

      // Lógica de estabilidad para mostrar botón de verificación
      const ok = currRed === expRed && currBlue === expBlue
      if (!verified) {
        const now = performance.now()
        if (ok) {
          if (okSinceRef.current === null) okSinceRef.current = now
          const stableFor = now - okSinceRef.current
          if (stableFor >= OK_STABLE_MS && allowShowWeightBtnRef.current) {
            setShowWeightBtn(true)
            allowShowWeightBtnRef.current = false
          }
        } else {
          okSinceRef.current = null
          allowShowWeightBtnRef.current = true
          setShowWeightBtn(false)
        }
      }

      rafIdRef.current = requestAnimationFrame(frame)
    }

    rafIdRef.current = requestAnimationFrame(frame)
  }

  const handleWeightVerification = () => {
    setVerified(true)
    setShowWeightBtn(false)
    setVerifyMsg("Verificación completada.")
  }

  const handleNextBasket = () => {
    const next = canastaNum + 1
    setCanastaNum(next)
    localStorage.setItem("canastaNum", String(next))
    setVerified(false)
    setShowWeightBtn(false)
    setVerifyMsg("")
    okSinceRef.current = null
    allowShowWeightBtnRef.current = true
    setCountRed(0)
    setCountBlue(0)
  }

  // Cleanup al desmontar
  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [])

  return (
    <div className="min-h-screen bg-white text-blue-950">
      <header className="p-5 border-b-2 border-blue-900/10 flex items-center gap-4 flex-wrap bg-white">
        <Link href="/upload" className="text-blue-900 no-underline hover:text-blue-700 font-medium transition-colors">
          ← Cargar otro .xlsx
        </Link>
        <div className="font-extrabold text-blue-950">
          Canasta <span>{canastaNum}</span>
        </div>
        <div className="text-blue-900/60 text-sm">
          Carrito: <span className="font-medium">{carritoId}</span>
        </div>
        <div className="text-blue-900/60 text-sm">
          Resolución: <span className="font-medium">{resolution}</span>
        </div>
      </header>

      <div className="grid lg:grid-cols-[1fr_400px] gap-6 p-6">
        <div className="relative">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-auto bg-blue-950/5 rounded-2xl border-2 border-blue-900/10 shadow-lg"
          />
          <canvas ref={canvasRef} className="hidden" />
          <canvas ref={overlayRef} className="absolute top-0 left-0 w-full h-auto pointer-events-none rounded-2xl" />
        </div>

        <aside className="bg-white border-2 border-blue-900/10 rounded-2xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.06)]">
          <div className="grid gap-4 mb-6">
            <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-4 font-bold text-blue-950">
              GALLETAS EMPERADOR : <span className="text-red-600">{countRed}</span>
              <div className="font-normal text-blue-950/60 text-sm mt-2">(ESPERADOS: {expRed})</div>
            </div>
            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-4 font-bold text-blue-950">
              galletas principito: <span className="text-blue-600">{countBlue}</span>
              <div className="font-normal text-blue-950/60 text-sm mt-2">(esperado: {expBlue})</div>
            </div>
          </div>

          <div
            className={`mt-6 flex items-center gap-4 rounded-2xl p-5 border-2 transition-all ${
              status === "ok" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
            }`}
          >
            <div className="relative flex items-center justify-center">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${
                  status === "ok"
                    ? "bg-gradient-to-br from-green-400 to-green-600 shadow-[0_0_20px_rgba(34,197,94,0.4)]"
                    : "bg-gradient-to-br from-red-400 to-red-600 shadow-[0_0_20px_rgba(239,68,68,0.4)]"
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-white/30" />
              </div>
            </div>
            <div className="flex-1">
              <div className="font-extrabold text-lg text-blue-950">{statusText}</div>
              <div className="text-blue-900/60 text-sm mt-1 leading-relaxed">{statusHelp}</div>
            </div>
          </div>

          <div className="flex gap-3 mt-6 flex-wrap">
            <button
              onClick={startCamera}
              disabled={isRunning}
              className="bg-blue-900 text-white border-none rounded-xl px-5 py-3 font-bold cursor-pointer hover:bg-blue-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl hover:scale-[1.02]"
            >
              Iniciar cámara
            </button>
            <button
              onClick={stopCamera}
              className="bg-white text-blue-900 border-2 border-blue-900/20 rounded-xl px-5 py-3 font-bold cursor-pointer hover:bg-blue-50 transition-colors"
            >
              Detener
            </button>
            {showWeightBtn && !verified && (
              <button
                onClick={handleWeightVerification}
                className="bg-blue-900 text-white border-none rounded-xl px-5 py-3 font-bold cursor-pointer hover:bg-blue-800 transition-all shadow-lg hover:shadow-xl hover:scale-[1.02]"
              >
                Segunda verificación por peso
              </button>
            )}
            {verified && (
              <button
                onClick={handleNextBasket}
                className="bg-blue-900 text-white border-none rounded-xl px-5 py-3 font-bold cursor-pointer hover:bg-blue-800 transition-all shadow-lg hover:shadow-xl hover:scale-[1.02]"
              >
                Continuar con siguiente canasta
              </button>
            )}
          </div>
          {verifyMsg && <div className="mt-3 text-blue-900/60 text-sm">{verifyMsg}</div>}
        </aside>
      </div>
    </div>
  )
}
