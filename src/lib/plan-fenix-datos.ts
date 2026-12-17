import { and, count, eq, gte, lt, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  contactos,
  propiedades,
  reservasAlquiler,
  reservasVenta,
  seguimientos,
  visitas,
  planChecks,
} from "@/db/schema";
import { rolesDe } from "@/lib/contactos";
import { lunesISO, type Indicador } from "@/lib/plan-fenix";
import { armarSeguimientoLunes } from "@/lib/seguimiento-lunes";

// Cuenta automática de los indicadores de "Mi Plan" desde los datos reales
// de Orion, para un rango de días en hora de Uruguay (ver el mapeo en
// docs/PLAN-ORION.md). "seguimiento_lunes" se calcula aparte (seguimientoLunesSemana).
//
// Dos convenciones de fecha conviven en Orion:
//  - `creado_en` (contactos, propiedades, reservas): instante real en UTC.
//    Un día de Uruguay va de las 03:00 UTC a las 03:00 UTC del día siguiente.
//  - `fecha` (seguimientos, visitas): se guarda como la hora de pared de
//    Uruguay (el servidor corre en UTC), así que el día va de 00:00 a 00:00.

export type Conteo = Record<Indicador, number>;

const ceros = (): Conteo => ({
  propietarios_nuevos: 0,
  seguimientos: 0,
  seguimiento_lunes: 0,
  captaciones_alquiler: 0,
  captaciones_venta: 0,
  interesados: 0,
  visitas: 0,
  postulaciones: 0,
});

/** Cuenta los indicadores automáticos de un rango de días (inclusive). */
export async function contarRango(usuarioId: string, desdeISO: string, hastaISO: string): Promise<Conteo> {
  // creado_en (UTC real): el día UY empieza a las 03:00 UTC.
  const iniA = new Date(`${desdeISO}T03:00:00Z`);
  const finA = new Date(new Date(`${hastaISO}T03:00:00Z`).getTime() + 24 * 3600 * 1000);
  // fecha (hora de pared UY guardada como UTC): el día empieza a las 00:00.
  const iniB = new Date(`${desdeISO}T00:00:00Z`);
  const finB = new Date(new Date(`${hastaISO}T00:00:00Z`).getTime() + 24 * 3600 * 1000);

  const r = ceros();

  // Contactos creados en el rango → propietarios nuevos e interesados.
  const cs = await db
    .select({ categoria: contactos.categoria, roles: contactos.roles })
    .from(contactos)
    .where(and(eq(contactos.agenteId, usuarioId), gte(contactos.creadoEn, iniA), lt(contactos.creadoEn, finA)));
  for (const c of cs) {
    const roles = rolesDe(c);
    if (roles.some((x) => x.startsWith("PROPIETARIO"))) r.propietarios_nuevos++;
    if (roles.includes("LEAD_VENTA") || roles.includes("LEAD_ALQUILER")) r.interesados++;
  }

  // Propiedades creadas en el rango → captaciones por operación.
  const props = await db
    .select({ operacion: propiedades.operacion })
    .from(propiedades)
    .where(and(eq(propiedades.agenteId, usuarioId), gte(propiedades.creadoEn, iniA), lt(propiedades.creadoEn, finA)));
  for (const p of props) {
    if (p.operacion === "ALQUILER") r.captaciones_alquiler++;
    else if (p.operacion === "VENTA") r.captaciones_venta++;
  }

  // Reservas creadas en el rango → postulaciones.
  const [{ n: rvn }] = await db
    .select({ n: count() })
    .from(reservasVenta)
    .where(and(eq(reservasVenta.agenteId, usuarioId), gte(reservasVenta.creadoEn, iniA), lt(reservasVenta.creadoEn, finA)));
  const [{ n: ran }] = await db
    .select({ n: count() })
    .from(reservasAlquiler)
    .where(and(eq(reservasAlquiler.agenteId, usuarioId), gte(reservasAlquiler.creadoEn, iniA), lt(reservasAlquiler.creadoEn, finA)));
  r.postulaciones = Number(rvn) + Number(ran);

  // Seguimientos registrados en el rango.
  const [{ n: segN }] = await db
    .select({ n: count() })
    .from(seguimientos)
    .where(and(eq(seguimientos.agenteId, usuarioId), gte(seguimientos.fecha, iniB), lt(seguimientos.fecha, finB)));
  r.seguimientos = Number(segN);

  // Visitas de esos días (menos las canceladas).
  const [{ n: visN }] = await db
    .select({ n: count() })
    .from(visitas)
    .where(
      and(
        eq(visitas.agenteId, usuarioId),
        gte(visitas.fecha, iniB),
        lt(visitas.fecha, finB),
        ne(visitas.estado, "CANCELADA")
      )
    );
  r.visitas = Number(visN);

  return r;
}

/** Un solo día. */
export function contarDia(usuarioId: string, iso: string): Promise<Conteo> {
  return contarRango(usuarioId, iso, iso);
}

// Los checks (tachados y ajustes) de un rango de días, para las vistas de
// semana y mes. La fecha es texto aaaa-mm-dd, así que comparar alcanza.
export async function checksEntre(usuarioId: string, desdeISO: string, hastaISO: string) {
  return db
    .select()
    .from(planChecks)
    .where(and(eq(planChecks.usuarioId, usuarioId), gte(planChecks.fecha, desdeISO), lte(planChecks.fecha, hastaISO)));
}

// Racha de formación: días seguidos con lectura y manual cumplidos (incluye
// fines de semana). Los días libres o sin esas tareas no cuentan ni cortan.
export async function rachasLectura(
  usuarioId: string,
  hastaISO: string
): Promise<{ actual: number; record: number }> {
  const { planDelDia, PLAN_DESDE } = await import("@/lib/plan-fenix");
  const checks = await checksEntre(usuarioId, PLAN_DESDE, hastaISO);
  const hecho = new Map(checks.map((c) => [`${c.fecha}|${c.idTarea}`, c.hecho]));

  // Secuencia de días-hábito (con lectura y manual) y si se cumplieron.
  const seq: { iso: string; cumplido: boolean }[] = [];
  let d = PLAN_DESDE;
  while (d <= hastaISO) {
    const plan = planDelDia(d);
    const lect = plan.tareas.filter((t) => t.habito === "lectura");
    const man = plan.tareas.filter((t) => t.habito === "manual");
    if (lect.length && man.length) {
      const ok = lect.every((t) => hecho.get(`${d}|${t.id}`)) && man.every((t) => hecho.get(`${d}|${t.id}`));
      seq.push({ iso: d, cumplido: ok });
    }
    // siguiente día
    const nd = new Date(`${d}T12:00:00Z`);
    nd.setUTCDate(nd.getUTCDate() + 1);
    d = nd.toISOString().slice(0, 10);
  }

  let record = 0;
  let run = 0;
  for (const s of seq) {
    run = s.cumplido ? run + 1 : 0;
    if (run > record) record = run;
  }

  // Racha actual: corrida final; si hoy es día-hábito y todavía no se cumplió,
  // se cuenta hasta ayer (no romper la racha por el día en curso).
  let arr = seq;
  if (arr.length && arr[arr.length - 1].iso === hastaISO && !arr[arr.length - 1].cumplido) {
    arr = arr.slice(0, -1);
  }
  let actual = 0;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i].cumplido) actual++;
    else break;
  }
  return { actual, record };
}

/**
 * Seguimiento a propietarios de esta semana (el mismo cálculo que
 * "Seguimiento del lunes" en el Pipeline): a cuántos dueños les toca según la
 * frecuencia pactada y a cuántos ya se les hizo. Solo para la semana actual;
 * para otra semana devuelve null.
 */
export async function seguimientoLunesSemana(
  usuarioId: string,
  fechaISO: string,
  hoyISO: string
): Promise<{ total: number; hechos: number } | null> {
  if (lunesISO(fechaISO) !== lunesISO(hoyISO)) return null;
  try {
    const lista = await armarSeguimientoLunes(usuarioId);
    return { total: lista.length, hechos: lista.filter((d) => d.hecho).length };
  } catch {
    return null;
  }
}
