import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { ahoraUY } from "@/lib/calendario";
import {
  FASES,
  PLAN_DESDE,
  PLAN_HASTA,
  fechaLarga,
  planDelDia,
  conSeguimientoLunes,
  sumarDiasISO,
  PUNTOS_CONTROL,
} from "@/lib/plan-fenix";
import { checksDelDia } from "./actions";
import { contarDia, rachasLectura, seguimientoLunesSemana } from "@/lib/plan-fenix-datos";
import { PlanCliente } from "./plan-cliente";
import { PuntoControl } from "./punto-control";

export const dynamic = "force-dynamic";

/** Hoy en Uruguay como "aaaa-mm-dd". */
function hoyUY(): string {
  const n = ahoraUY();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export default async function MiPlanPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  // "Mi Plan" es el plan personal de la CEO: nadie más lo ve.
  if (!esCEO(sesion.rol)) redirect("/dashboard");

  const { fecha: fechaParam } = await searchParams;
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) ? fechaParam : hoyUY();
  const hoy = hoyUY();

  const [checks, autoDia, rachas, segLunes] = await Promise.all([
    checksDelDia(sesion.userId, fecha),
    contarDia(sesion.userId, fecha),
    rachasLectura(sesion.userId, hoy),
    seguimientoLunesSemana(sesion.userId, fecha, hoy),
  ]);
  // Seguimiento a propietarios: meta y logrado salen del Pipeline (lo pactado con cada dueño).
  const dia = conSeguimientoLunes(planDelDia(fecha), segLunes);
  const auto = { ...autoDia, seguimiento_lunes: segLunes?.hechos ?? 0 };
  const puntoControl = PUNTOS_CONTROL[fecha] ?? null;

  const anterior = sumarDiasISO(fecha, -1);
  const siguiente = sumarDiasISO(fecha, 1);
  const hayAnterior = anterior >= PLAN_DESDE;
  const haySiguiente = siguiente <= PLAN_HASTA;

  const btn =
    "rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-orion-navy transition hover:border-orion-navy disabled:opacity-40 dark:border-gray-600 dark:text-white";

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-1 flex items-center gap-2">
        <h1 className="text-2xl font-bold text-orion-navy dark:text-white">🔥 Mi Plan</h1>
        <span className="rounded-full bg-orion-gold/20 px-2 py-0.5 text-xs font-semibold text-orion-navy dark:text-orion-gold">
          Plan Fénix
        </span>
        <span className="ml-auto text-xs font-semibold text-orion-gold" title="Días seguidos con lectura y manual">
          🔥 Racha {rachas.actual}{rachas.record > 0 ? ` · récord ${rachas.record}` : ""}
        </span>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={`/mi-plan/semana?fecha=${fecha}`} className="rounded-lg border border-orion-navy/30 px-3 py-1.5 text-xs font-semibold text-orion-navy hover:border-orion-navy dark:border-gray-600 dark:text-white">
          📊 Ver la semana
        </Link>
        <Link href="/mi-plan/fondo" className="rounded-lg border border-orion-navy/30 px-3 py-1.5 text-xs font-semibold text-orion-navy hover:border-orion-navy dark:border-gray-600 dark:text-white">
          🏦 Fondo
        </Link>
        <Link href={`/mi-plan/tablero?fecha=${fecha}`} className="rounded-lg border border-orion-navy/30 px-3 py-1.5 text-xs font-semibold text-orion-navy hover:border-orion-navy dark:border-gray-600 dark:text-white">
          📋 Tablero del viernes
        </Link>
      </div>

      {/* Encabezado del día: fase, tema y zona */}
      <div className="mb-4 rounded-xl bg-orion-navy p-4 text-white">
        <p className="text-sm font-semibold text-orion-gold">
          {dia.fase ? `Fase ${dia.fase.id.slice(1)} · ${dia.fase.nombre}` : "Fuera de las fases del plan"}
        </p>
        <p className="mt-1 text-lg font-bold first-letter:uppercase">{fechaLarga(fecha)}</p>
        {(dia.tema || dia.zona) && (
          <p className="mt-1 text-sm text-white/85">
            {dia.tema && <span className="font-semibold">{dia.tema}</span>}
            {dia.tema && dia.zona ? " · " : ""}
            {dia.zona && <span>📍 {dia.zona}</span>}
          </p>
        )}
        {fecha === hoy && <span className="mt-2 inline-block rounded bg-white/15 px-2 py-0.5 text-xs font-semibold">Hoy</span>}
      </div>

      {/* Navegación de días */}
      <div className="mb-4 flex items-center justify-between gap-2">
        {hayAnterior ? (
          <Link href={`/mi-plan?fecha=${anterior}`} className={btn}>
            ← Día anterior
          </Link>
        ) : (
          <span className={`${btn} pointer-events-none opacity-40`}>← Día anterior</span>
        )}
        {fecha !== hoy && (
          <Link href="/mi-plan" className="text-xs font-semibold text-orion-navy underline dark:text-orion-gold">
            Ir a hoy
          </Link>
        )}
        {haySiguiente ? (
          <Link href={`/mi-plan?fecha=${siguiente}`} className={btn}>
            Día siguiente →
          </Link>
        ) : (
          <span className={`${btn} pointer-events-none opacity-40`}>Día siguiente →</span>
        )}
      </div>

      {puntoControl && <PuntoControl fecha={fecha} texto={puntoControl} inicial={checks.find((c) => c.idTarea === "decision")?.nota ?? null} />}

      {dia.tipo === "LIBRE" ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500 dark:border-gray-600 dark:bg-gray-800">
          🎉 Día libre. Descansá, que te lo ganaste.
        </p>
      ) : dia.tareas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500 dark:border-gray-600 dark:bg-gray-800">
          No hay tareas para este día.
        </p>
      ) : (
        <>
          {dia.tipo === "FINDE" && (
            <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">Fin de semana: solo lectura y manual.</p>
          )}
          {dia.tipo === "SIN_FASE" && (
            <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">
              Este día está entre fases. Igual mantené el hábito de lectura y manual.
            </p>
          )}
          <PlanCliente
            key={fecha}
            fecha={fecha}
            tareas={dia.tareas}
            checks={checks.map((c) => ({ idTarea: c.idTarea, hecho: c.hecho, cantidad: c.cantidad, nota: c.nota }))}
            auto={auto}
          />
        </>
      )}

      {/* Las fases, como referencia */}
      <div className="mt-8 rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
        <p className="mb-1 font-semibold text-orion-navy dark:text-white">Las fases del Plan Fénix</p>
        <ul className="space-y-0.5">
          {FASES.map((f) => (
            <li key={f.id}>
              <span className="font-semibold">Fase {f.id.slice(1)} · {f.nombre}:</span> {fechaLarga(f.desde)} al{" "}
              {fechaLarga(f.hasta)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
