import Link from "next/link";

// Tarjeta del Inicio con el avance de hoy en "Mi Plan" (solo la CEO).
export function MiPlanCard({
  fase,
  tema,
  zona,
  hechas,
  total,
  semanaPct,
  semanaColor,
}: {
  fase: string | null;
  tema: string | null;
  zona: string | null;
  hechas: number;
  total: number;
  semanaPct: number | null;
  semanaColor: "verde" | "amarillo" | "rojo";
}) {
  const BARRA = { verde: "bg-emerald-500", amarillo: "bg-amber-400", rojo: "bg-red-500" } as const;
  const pct = total ? Math.round((hechas / total) * 100) : 0;
  return (
    <Link
      href="/mi-plan"
      className="block rounded-xl bg-orion-navy p-5 text-white shadow-sm transition hover:bg-orion-navy-light"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-orion-gold">🔥 Mi Plan {fase ? `· ${fase}` : ""}</p>
        <span className="text-xs text-white/70">{pct}%</span>
      </div>
      {(tema || zona) && (
        <p className="mt-1 text-sm text-white/85">
          {tema}
          {tema && zona ? " · " : ""}
          {zona && `📍 ${zona}`}
        </p>
      )}
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-orion-gold transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm text-white/85">
        {total === 0
          ? "Hoy no hay tareas. Tocá para ver el plan."
          : hechas === total
            ? "🎉 ¡Día completo! Tocá para ver el detalle."
            : `${hechas} de ${total} tareas hechas. Tocá para completar.`}
      </p>
      {semanaPct != null && (
        <div className="mt-3 border-t border-white/15 pt-3">
          <div className="flex items-center justify-between text-xs text-white/80">
            <span>Avance de la semana</span>
            <span>{semanaPct}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
            <div className={`h-full rounded-full ${BARRA[semanaColor]} transition-all`} style={{ width: `${Math.min(100, semanaPct)}%` }} />
          </div>
        </div>
      )}
    </Link>
  );
}
