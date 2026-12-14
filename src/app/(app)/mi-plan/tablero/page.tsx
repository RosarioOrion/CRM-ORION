import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { planTableros } from "@/db/schema";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { ahoraUY } from "@/lib/calendario";
import {
  INDICADOR_LABEL,
  META_SEMANAL,
  faseDeSemana,
  fechaLarga,
  type Indicador,
  metaDeTarea,
  semanaDias,
} from "@/lib/plan-fenix";
import { checksEntre, contarRango } from "@/lib/plan-fenix-datos";
import { enPesos, listarMovimientos, resumenFondo } from "@/lib/plan-fenix-dinero";
import { TableroCerrar } from "./tablero-cerrar";

export const dynamic = "force-dynamic";

const pesos = (n: number) => `$ ${n.toLocaleString("es-UY")}`;
function hoyISO(): string {
  const n = ahoraUY();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

type EstadoInd = "Cumplido" | "Parcial" | "No hecho";
function estadoDe(pct: number): EstadoInd {
  if (pct >= 100) return "Cumplido";
  if (pct >= 60) return "Parcial";
  return "No hecho";
}
const COLOR: Record<EstadoInd, string> = {
  Cumplido: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  Parcial: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  "No hecho": "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
};

export default async function TableroPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  if (!esCEO(sesion.rol)) redirect("/dashboard");

  const { fecha: fechaParam } = await searchParams;
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) ? fechaParam : hoyISO();
  const dias = semanaDias(fecha);
  const lun = dias[0];
  const dom = dias[6];
  const fase = faseDeSemana(fecha);

  const [autoSem, checksSem, movs, fondo, guardado, historial] = await Promise.all([
    contarRango(sesion.userId, lun, dom),
    checksEntre(sesion.userId, lun, dom),
    listarMovimientos(sesion.userId),
    resumenFondo(sesion.userId),
    db.select().from(planTableros).where(and(eq(planTableros.usuarioId, sesion.userId), eq(planTableros.semanaLunes, lun))),
    db
      .select()
      .from(planTableros)
      .where(and(eq(planTableros.usuarioId, sesion.userId), lt(planTableros.semanaLunes, lun)))
      .orderBy(desc(planTableros.semanaLunes))
      .limit(8),
  ]);

  const ajuste: Partial<Record<Indicador, number>> = {};
  for (const c of checksSem) {
    const ind = metaDeTarea(c.idTarea).indicador;
    if (ind && c.cantidad) ajuste[ind] = (ajuste[ind] ?? 0) + c.cantidad;
  }
  const metas = fase ? META_SEMANAL[fase.id] : {};
  const filas = (Object.entries(metas) as [Indicador, number][]).map(([ind, meta]) => {
    const logrado = (autoSem[ind] ?? 0) + (ajuste[ind] ?? 0);
    const pct = meta ? Math.round((logrado / meta) * 100) : 0;
    return { ind, meta, logrado, pct, estado: estadoDe(pct) };
  });

  // Dinero cobrado en la semana (por fecha de cobro).
  let cobradoSemana = 0;
  for (const m of movs) {
    if (m.tipo !== "gasto" && m.estado === "cobrado") {
      const cuando = m.fechaCobro ?? m.fecha;
      if (cuando >= lun && cuando <= dom) cobradoSemana += enPesos(m);
    }
  }

  const snapshot = { fase: fase?.id ?? null, indicadores: filas, cobradoSemana, fondo: fondo.fondo };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-1 flex items-center gap-2">
        <h1 className="text-2xl font-bold text-orion-navy dark:text-white">📋 Tablero del viernes</h1>
        <Link href={`/mi-plan?fecha=${fecha}`} className="ml-auto text-xs font-semibold text-orion-navy underline dark:text-orion-gold">
          ← Volver al día
        </Link>
      </div>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        Semana del <span className="font-semibold">{fechaLarga(lun).replace(/ de \d+$/, "")}</span> al{" "}
        <span className="font-semibold">{fechaLarga(dom)}</span>
        {fase ? ` · Fase ${fase.id.slice(1)} · ${fase.nombre}` : ""}
      </p>

      {/* Indicadores con estado automático */}
      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        {filas.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Esta semana está fuera de las fases del plan.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {filas.map((f) => (
              <li key={f.ind} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="text-gray-800 dark:text-gray-100">{INDICADOR_LABEL[f.ind]}</span>
                <span className="flex items-center gap-2">
                  <span className="text-gray-500 dark:text-gray-400">{f.logrado}/{f.meta}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${COLOR[f.estado]}`}>{f.estado}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Dinero + fondo */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-gray-700 dark:bg-gray-800">
          <p className="text-[11px] uppercase tracking-wide text-gray-400">Cobrado esta semana</p>
          <p className="mt-1 text-lg font-bold text-emerald-600">{pesos(cobradoSemana)}</p>
        </div>
        <Link href="/mi-plan/fondo" className="rounded-xl border border-gray-200 bg-white p-3 text-center hover:border-orion-navy dark:border-gray-700 dark:bg-gray-800">
          <p className="text-[11px] uppercase tracking-wide text-gray-400">Fondo acumulado</p>
          <p className="mt-1 text-lg font-bold text-orion-navy dark:text-white">{pesos(fondo.fondo)}</p>
        </Link>
      </div>

      <div className="mb-6">
        <TableroCerrar
          fecha={fecha}
          queFunciono={guardado[0]?.queFunciono ?? ""}
          queAjusto={guardado[0]?.queAjusto ?? ""}
          datos={snapshot}
        />
        {guardado[0] && <p className="mt-2 text-xs text-gray-400">Última vez guardado: {fechaLarga(lun).replace(/^\w+ /, "")}.</p>}
      </div>

      {/* Historial */}
      {historial.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-2 text-sm font-bold text-orion-navy dark:text-white">Semanas anteriores</h2>
          <ul className="flex flex-col gap-2">
            {historial.map((t) => (
              <li key={t.id} className="text-sm">
                <Link href={`/mi-plan/tablero?fecha=${t.semanaLunes}`} className="font-semibold text-orion-navy hover:underline dark:text-orion-gold">
                  Semana del {fechaLarga(t.semanaLunes).replace(/ de \d+$/, "")}
                </Link>
                {t.queAjusto && <p className="text-xs text-gray-500 dark:text-gray-400">🔧 {t.queAjusto}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
