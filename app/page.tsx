import Link from "next/link"

export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="bg-white border-2 border-blue-900/10 rounded-3xl p-12 text-center w-[min(92vw,520px)] shadow-[0_8px_30px_rgb(0,0,0,0.06)]">
        <h1 className="text-3xl font-bold mb-4 text-blue-950">Reabastecer inventario</h1>
        <p className="text-blue-900/60 mb-8 text-lg leading-relaxed">
          Sube el archivo .xlsx del menú/inventario para obtener la meta de productos.
        </p>
        <Link
          href="/upload"
          className="inline-block px-8 py-4 rounded-2xl bg-blue-900 text-white no-underline font-bold hover:bg-blue-800 transition-all shadow-lg hover:shadow-xl hover:scale-[1.02]"
        >
          Reabastecer inventario
        </Link>
      </div>
    </div>
  )
}
