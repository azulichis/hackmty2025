"use client"

import type React from "react"
import Link from "next/link"
import { useState } from "react"
import * as XLSX from "xlsx"

type Row = Record<string, any>

// Mapeo para el Excel: cantidad esperada en "expected_qty"
function pickQty(row: Row): number {
  const v = Number(row["expected_qty"])
  return Number.isFinite(v) ? v : 0
}

// Color inferido por nombre/SKU: Emperador -> rojo; Príncipe -> azul
function pickColor(row: Row): string {
  const sku = String(row["sku"] ?? "").toLowerCase()
  const nombre = String(row["nombre"] ?? "").toLowerCase()

  if (/emperador/.test(nombre) || /emp/.test(sku)) return "red"
  if (/pr[ií]ncipe|principe/.test(nombre) || /pri/.test(sku)) return "blue"
  return ""
}

function summarize(rows: Row[]) {
  let expRed = 0,
    expBlue = 0
  for (const r of rows) {
    const color = pickColor(r)
    const qty = pickQty(r) || 0
    if (color === "red") expRed += qty || 1
    if (color === "blue") expBlue += qty || 1
  }
  return { expRed, expBlue }
}

export default function UploadPage() {
  const [carritoId, setCarritoId] = useState("CART-01")
  const [status, setStatus] = useState("")
  const [canProceed, setCanProceed] = useState(false)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setStatus("Leyendo archivo...")
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: "array" })

      const sheetName = wb.SheetNames[0]
      const ws = wb.Sheets[sheetName]
      const json = XLSX.utils.sheet_to_json(ws, { defval: "" }) as Row[]

      const { expRed, expBlue } = summarize(json)

      // Guardar en localStorage para la cámara
      localStorage.setItem("carritoId", carritoId || "CART-01")
      localStorage.setItem("expectedRed", String(expRed))
      localStorage.setItem("expectedBlue", String(expBlue))
      localStorage.setItem("menuJson", JSON.stringify(json))
      localStorage.setItem("autoStartCamera", "1")

      setStatus("Inventario analizado correctamente")
      setCanProceed(true)
    } catch (error) {
      console.error(error)
      setStatus("Error al procesar el archivo")
      setCanProceed(false)
    }
  }

  const handleClear = () => {
    localStorage.removeItem("carritoId")
    localStorage.removeItem("expectedRed")
    localStorage.removeItem("expectedBlue")
    localStorage.removeItem("menuJson")
    localStorage.removeItem("autoStartCamera")
    setCarritoId("CART-01")
    setStatus("")
    setCanProceed(false)
    const fileInput = document.getElementById("xlsxFile") as HTMLInputElement
    if (fileInput) fileInput.value = ""
  }

  return (
    <div className="min-h-screen bg-white text-blue-950">
      <header className="p-5 border-b-2 border-blue-900/10 bg-white">
        <Link href="/" className="text-blue-900 no-underline hover:text-blue-700 font-medium transition-colors">
          ← Volver
        </Link>
      </header>

      <main className="p-6 grid place-items-center">
        <div className="bg-white border-2 border-blue-900/10 rounded-3xl p-8 w-[min(92vw,720px)] shadow-[0_8px_30px_rgb(0,0,0,0.06)]">
          <h2 className="text-2xl font-bold mb-6 mt-0 text-blue-950">1) Cargar Menú (.xlsx)</h2>

          <div className="flex gap-4 flex-wrap items-end">
            <div>
              <label className="text-sm text-blue-900/60 block mb-2 font-medium">Carrito / Menú ID</label>
              <input
                id="carrito"
                type="text"
                value={carritoId}
                onChange={(e) => setCarritoId(e.target.value)}
                placeholder="CART-01"
                className="px-4 py-3 rounded-xl border-2 border-blue-900/20 bg-white text-blue-950 focus:border-blue-900 focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="mt-5">
            <input
              id="xlsxFile"
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              className="text-blue-900 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-blue-900 file:text-white file:font-medium hover:file:bg-blue-800 file:cursor-pointer"
            />
            <div className="text-blue-900/60 text-sm mt-2">Selecciona el archivo para cargarlo automáticamente</div>
          </div>

          {status && (
            <div
              className={`mt-4 text-sm px-4 py-3 rounded-xl border font-medium ${
                status.includes("Error")
                  ? "text-red-600 bg-red-50 border-red-200"
                  : "text-green-600 bg-green-50 border-green-200"
              }`}
            >
              {status}
            </div>
          )}

          <div className="flex gap-3 mt-6">
            <button
              onClick={handleClear}
              className="bg-white border-2 border-blue-900/20 text-blue-900 px-6 py-3 rounded-xl font-bold cursor-pointer hover:bg-blue-50 transition-colors"
            >
              Limpiar
            </button>
            <Link
              href={canProceed ? "/camera" : "#"}
              className={`px-6 py-3 rounded-xl font-bold no-underline transition-all ${
                canProceed
                  ? "bg-blue-900 text-white hover:bg-blue-800 shadow-lg hover:shadow-xl hover:scale-[1.02]"
                  : "bg-blue-900/20 text-blue-900/40 cursor-not-allowed pointer-events-none"
              }`}
            >
              Ir a cámara
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
