import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { ahoraUY } from "@/lib/calendario";
import {
  INDICADOR_LABEL,
  META_MENSUAL,
  META_SEMANAL,
  PLAN_DESDE,
  PLAN_HASTA,
  colorAvance,
  faseDeSemana,
  fechaLarga,
  type Indicador,
  mesISO,
  metaDeTarea,
  planDelDia,
  rangoMes,
  semanaDias,
  sumarDiasISO,
} from "@/lib/plan-fenix";
import { checksEntre, contarRango } from "@/lib/plan-fenix-datos";

export const dynamic = "force-dynamic";

function hoyUY(): string {
  const n = ahoraUY();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesLargo = (iso: string) => {
  const [a, m] = iso.split("-").map(Number);
  return `${MESES[m - 1]} de ${a}`;
};

const BARRA = { verde: "bg-emerald-500", amarillo: "bg-amber-400", rojo: "bg-red-500" } as const;

function Fila({ indicador, meta, logrado }: { indicador: Indicador; meta: number; logrado: number }) {
  const pct = meta > 0 ? Math.round((logrado / meta) * 100) : 0;
  const color = colorAvance(pct);
  return (
    <div className="py-2">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium text-gray-800 dark:text-gray-100">{INDICADOR_LABEL[indicador]}</span>
        <span className="text-gray-500 dark:text-gray-400">
          {logrado}/{meta} · {pct}%
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div className={`h-full rounded-full ${BARRA[color]} transition-all`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}

export default async function SemanaPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  if (!esCEO(sesion.rol)) redirect("/dashboard");

  const { fecha: fechaParam } = await searchParams;
  const fecha = fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) ? fechaParam : hoyUY();
  const dias = semanaDias(fecha);
  const lun = dias[0];
  const dom = dias[6];
  const fase = faseDeSemana(fecha);

  const [autoSem, checksSem] = await Promise.all([contarRango(sesion.userId, lun, dom), checksEntre(sesion.userId, lun, dom)]);

  // Ajustes manuales de la semana, por indicador.
  const ajuste: Partial<Record<Indicador, number>> = {};
  for (const c of checksSem) {
    const ind = metaDeTarea(c.idTarea).indicador;
    if (ind && c.cantidad) ajuste[ind] = (ajuste[ind] ?? 0) + c.cantidad;
  }
  const logradoSem = (ind: Indicador) => (autoSem[ind] ?? 0) + (ajuste[ind] ?? 0);

  // % de días con lectura y manual cumplidos.
  const hechoMap = new Map(checksSem.map((c) => [`${c.fecha}|${c.idTarea}`, c.hecho]));
  let conHabito = 0;
  let cumplidos = 0;
  for (const d of dias) {
    const plan = planDelDia(d);
    const lect = plan.tareas.filter((t) => t.habito === "lectura");
    const man = plan.tareas.filter((t) => t.habito === "manual");
    if (lect.length && man.length) {
      conHabito++;
      const okL = lect.every((t) => hechoMap.get(`${d}|${t.id}`));
      const okM = man.every((t) => hechoMap.get(`${d}|${t.id}`));
      if (okL && okM) cumplidos++;
    }
  }
  const pctHabito = conHabito ? Math.round((cumplidos / conHabito) * 100) : null;

  // Mes (si tiene metas definidas).
  const mes = mesISO(lun);
  const metasMes = META_MENSUAL[mes];
  let mesDatos: { indicador: Indicador; meta: number; logrado: number }[] = [];
  if (metasMes) {
    const { desde, hasta } = rangoMes(lun);
    const [autoMes, checksMes] = await Promise.all([contarRango(sesion.userId, desde, hasta), checksEntre(sesion.userId, desde, hasta)]);
    const ajusteMes: Partial<Record<Indicador, number>> = {};
    for (const c of checksMes) {
      const ind = metaDeTarea(c.idTarea).indicador;
      if (ind && c.cantidad) ajusteMes[ind] = (ajusteMes[ind] ?? 0) + c.cantidad;
    }
    mesDatos = (Object.entries(metasMes) as [Indicador, number][]).map(([ind, meta]) => ({
      indicador: ind,
      meta,
      logrado: (autoMes[ind] ?? 0) + (ajusteMes[ind] ?? 0),
    }));
  }

  const prevLun = sumarDiasISO(lun, -7);
  const nextLun = sumarDiasISO(lun, 7);
  const hayPrev = sumarDiasISO(prevLun, 6) >= PLAN_DESDE;
  const hayNext = nextLun <= PLAN_HASTA;
  const btn =
    "rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-semibold text-orion-navy transition hover:border-orion-navy disabled:opacity-40 dark:border-gray-600 dark:text-white";

  const metas = fase ? META_SEMANAL[fase.id] : {};

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-1 flex items-center gap-2">
        <h1 className="text-2xl font-bold text-orion-navy dark:text-white">📊 Mi semana</h1>
        <Link href={`/mi-plan?fecha=${fecha}`} className="ml-auto text-xs font-semibold text-orion-navy underline dark:text-orion-gold">
          ← Volver al día
        </Link>
      </div>

      <div className="mb-4 rounded-xl bg-orion-navy p-4 text-white">
        <p className="text-sm font-semibold text-orion-gold">
          {fase ? `Fase ${fase.id.slice(1)} · ${fase.nombre}` : "Semana fuera de las fases"}
        </p>
        <p className="mt-1 text-sm">
          Del <span className="font-semibold">{fechaLarga(lun).replace(/ de \d+$/, "")}</span> al{" "}
          <span className="font-semibold">{fechaLarga(dom)}</span>
        </p>
      </div>

      <div className="mb-4 flex items-center justify-between gap-2">
        {hayPrev ? (
          <Link href={`/mi-plan/semana?fecha=${prevLun}`} className={btn}>
            ← Semana anterior
          </Link>
        ) : (
          <span className={`${btn} pointer-events-none opacity-40`}>← Semana anterior</span>
        )}
        {hayNext ? (
          <Link href={`/mi-plan/semana?fecha=${nextLun}`} className={btn}>
            Semana siguiente →
          </Link>
        ) : (
          <span className={`${btn} pointer-events-none opacity-40`}>Semana siguiente →</span>
        )}
      </div>

      {/* Metas de la semana */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="mb-1 text-base font-bold text-orion-navy dark:text-white">Metas de la semana</h2>
        {fase ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {(Object.entries(metas) as [Indicador, number][]).map(([ind, meta]) => (
              <Fila key={ind} indicador={ind} meta={meta} logrado={logradoSem(ind)} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">Esta semana no tiene metas (está fuera de las fases del plan).</p>
        )}
        <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-gray-900/40">
          📚 Lectura y manual:{" "}
          {pctHabito == null ? (
            <span className="text-gray-500">sin días con hábito esta semana</span>
          ) : (
            <span className="font-semibold text-orion-navy dark:text-white">
              {cumplidos} de {conHabito} días · {pctHabito}%
            </span>
          )}
        </div>
      </div>

      {/* Metas del mes */}
      {mesDatos.length > 0 && (
        <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-1 text-base font-bold text-orion-navy dark:text-white">
            Avance de {mesLargo(mes)}
          </h2>
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {mesDatos.map((f) => (
              <Fila key={f.indicador} indicador={f.indicador} meta={f.meta} logrado={f.logrado} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
