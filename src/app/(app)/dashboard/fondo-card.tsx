import Link from "next/link";
import { FONDO_MARCAS } from "@/lib/plan-fenix";

// Tarjeta del Inicio con el fondo de mudanza (solo la CEO).
export function FondoCard({ fondo, reservado, facturado }: { fondo: number; reservado: number; facturado: number }) {
  const pesos = (n: number) => `$ ${n.toLocaleString("es-UY")}`;
  const pct = Math.max(0, Math.min(100, Math.round((fondo / FONDO_MARCAS.margen) * 100)));
  return (
    <Link
      href="/mi-plan/fondo"
      className="block rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-orion-navy dark:border-gray-700 dark:bg-gray-800"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-orion-navy dark:text-white">🏦 Fondo de mudanza</p>
        <span className="text-lg font-bold text-orion-navy dark:text-white">{pesos(fondo)}</span>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div className="h-full rounded-full bg-orion-gold transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        Objetivo {pesos(FONDO_MARCAS.objetivo)}
        {reservado + facturado > 0 ? ` · en camino ${pesos(reservado + facturado)}` : ""}
      </p>
    </Link>
  );
}
