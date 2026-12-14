import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { planConfig, planDinero, reservasAlquiler, reservasVenta } from "@/db/schema";
import { esGasto } from "@/lib/plan-fenix";

// Dinero de "Mi Plan" (Parte 3): fondo de mudanza, resumen del mes y config.
// Todos los montos del fondo se calculan en pesos: lo que está en USD se pasa
// a pesos con el tipo de cambio guardado en cada movimiento.

export type ConfigPlan = { saldoInicial: number; porcentajePersonal: number; tipoCambio: number };

export async function obtenerConfig(usuarioId: string): Promise<ConfigPlan> {
  const [c] = await db.select().from(planConfig).where(eq(planConfig.usuarioId, usuarioId));
  return {
    saldoInicial: c?.saldoInicial ?? 8000,
    porcentajePersonal: c?.porcentajePersonal ?? 50,
    tipoCambio: c?.tipoCambio ?? 42,
  };
}

export async function guardarConfig(usuarioId: string, datos: Partial<ConfigPlan>): Promise<void> {
  const actual = await obtenerConfig(usuarioId);
  const nuevo = { ...actual, ...datos };
  await db
    .insert(planConfig)
    .values({ usuarioId, ...nuevo })
    .onConflictDoUpdate({ target: planConfig.usuarioId, set: nuevo });
}

type Mov = typeof planDinero.$inferSelect;

/** Monto en pesos (si está en USD, lo pasa con el tipo de cambio del movimiento). */
export function enPesos(m: Pick<Mov, "monto" | "moneda" | "tipoCambio">): number {
  return m.moneda === "USD" ? Math.round(m.monto * m.tipoCambio) : m.monto;
}

export async function listarMovimientos(usuarioId: string): Promise<Mov[]> {
  return db
    .select()
    .from(planDinero)
    .where(eq(planDinero.usuarioId, usuarioId))
    .orderBy(desc(planDinero.fecha), desc(planDinero.creadoEn));
}

export type ResumenFondo = {
  saldoInicial: number;
  ingresosCobrados: number;
  gastos: number;
  fondo: number;
  reservado: number;
  facturado: number;
};

export async function resumenFondo(usuarioId: string): Promise<ResumenFondo> {
  const [movs, cfg] = await Promise.all([listarMovimientos(usuarioId), obtenerConfig(usuarioId)]);
  let ingresosCobrados = 0;
  let gastos = 0;
  let reservado = 0;
  let facturado = 0;
  for (const m of movs) {
    const p = enPesos(m);
    if (esGasto(m.tipo)) {
      if (m.estado === "cobrado") gastos += p;
    } else if (m.estado === "cobrado") ingresosCobrados += p;
    else if (m.estado === "reservado") reservado += p;
    else if (m.estado === "facturado") facturado += p;
  }
  return {
    saldoInicial: cfg.saldoInicial,
    ingresosCobrados,
    gastos,
    fondo: cfg.saldoInicial + ingresosCobrados - gastos,
    reservado,
    facturado,
  };
}

export type ResumenMesDinero = { cobrado: number; gastos: number; cierres: number };

/** Resumen del mes "aaaa-mm" (cobrado por fecha de cobro, gastos por fecha). */
export async function resumenMesDinero(usuarioId: string, mes: string): Promise<ResumenMesDinero> {
  const movs = await listarMovimientos(usuarioId);
  let cobrado = 0;
  let gastos = 0;
  let cierres = 0;
  for (const m of movs) {
    const p = enPesos(m);
    if (esGasto(m.tipo)) {
      if (m.estado === "cobrado" && m.fecha.startsWith(mes)) gastos += p;
    } else if (m.estado === "cobrado") {
      const cuando = m.fechaCobro ?? m.fecha;
      if (cuando.startsWith(mes)) {
        cobrado += p;
        if (m.tipo === "comision_alquiler" || m.tipo === "comision_venta") cierres++;
      }
    }
  }
  return { cobrado, gastos, cierres };
}

/** Reservas del usuario que todavía no se agregaron a Mi Plan, para ofrecer importarlas. */
export async function reservasSinImportar(usuarioId: string) {
  const movs = await db
    .select({ rv: planDinero.reservaVentaId, ra: planDinero.reservaAlquilerId })
    .from(planDinero)
    .where(eq(planDinero.usuarioId, usuarioId));
  const yaRV = new Set(movs.map((m) => m.rv).filter(Boolean) as string[]);
  const yaRA = new Set(movs.map((m) => m.ra).filter(Boolean) as string[]);

  const [ventas, alquileres] = await Promise.all([
    db
      .select({ id: reservasVenta.id, nombre: reservasVenta.nombrePropiedad, estado: reservasVenta.estado, precio: reservasVenta.precioCierre, cv: reservasVenta.comisionVendedor, cc: reservasVenta.comisionComprador, pct: reservasVenta.porcentajePorParte })
      .from(reservasVenta)
      .where(and(eq(reservasVenta.agenteId, usuarioId), inArray(reservasVenta.estado, ["RESERVADA", "BOLETO", "ESCRITURADA"])))
      .orderBy(desc(reservasVenta.creadoEn))
      .limit(20),
    db
      .select({ id: reservasAlquiler.id, nombre: reservasAlquiler.nombrePropiedad, estado: reservasAlquiler.estado, mensual: reservasAlquiler.precioMensual, moneda: reservasAlquiler.moneda })
      .from(reservasAlquiler)
      .where(and(eq(reservasAlquiler.agenteId, usuarioId), inArray(reservasAlquiler.estado, ["RESERVADA", "FIRMADA"])))
      .orderBy(desc(reservasAlquiler.creadoEn))
      .limit(20),
  ]);

  return {
    ventas: ventas.filter((v) => !yaRV.has(v.id)),
    alquileres: alquileres.filter((a) => !yaRA.has(a.id)),
  };
}
