"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { planChecks, planDinero, planTableros, reservasAlquiler, reservasVenta } from "@/db/schema";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { ahoraUY } from "@/lib/calendario";
import { esEstadoMovimiento, esTipoMovimiento, lunesISO, planDelDia } from "@/lib/plan-fenix";
import { guardarConfig, obtenerConfig } from "@/lib/plan-fenix-dinero";

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export type GuardarCheck = {
  fecha: string;
  idTarea: string;
  hecho: boolean;
  cantidad?: number | null;
  nota?: string | null;
};

// Marca/desmarca una tarea del día (y guarda la cantidad lograda o una nota).
// Solo la CEO: "Mi Plan" es su plan personal.
export async function guardarCheck(datos: GuardarCheck): Promise<{ error?: string }> {
  const sesion = await obtenerSesion();
  if (!sesion || !esCEO(sesion.rol)) return { error: "No autorizado." };
  if (!ES_FECHA.test(datos.fecha)) return { error: "Fecha inválida." };

  // La tarea tiene que existir en el plan de ese día (evita datos basura).
  const dia = planDelDia(datos.fecha);
  if (!dia.tareas.some((t) => t.id === datos.idTarea)) return { error: "Esa tarea no existe ese día." };

  // cantidad = ajuste manual (puede ser negativo para corregir de más).
  const cantidad =
    datos.cantidad == null || Number.isNaN(datos.cantidad)
      ? null
      : Math.max(-9999, Math.min(9999, Math.round(datos.cantidad)));
  const nota = datos.nota?.trim() ? datos.nota.trim().slice(0, 300) : null;

  await db
    .insert(planChecks)
    .values({
      usuarioId: sesion.userId,
      fecha: datos.fecha,
      idTarea: datos.idTarea,
      hecho: datos.hecho,
      cantidad,
      nota,
    })
    .onConflictDoUpdate({
      target: [planChecks.usuarioId, planChecks.fecha, planChecks.idTarea],
      set: { hecho: datos.hecho, cantidad, nota, actualizadoEn: new Date() },
    });

  revalidatePath("/mi-plan");
  revalidatePath("/dashboard");
  return {};
}

/** Los checks de un día (para dibujar la pantalla). */
export async function checksDelDia(usuarioId: string, fecha: string) {
  return db
    .select()
    .from(planChecks)
    .where(and(eq(planChecks.usuarioId, usuarioId), eq(planChecks.fecha, fecha)));
}

// ---------------------------------------------------------------------------
// Parte 3: dinero, fondo y tablero (todo solo para la CEO).
// ---------------------------------------------------------------------------

function hoyISO(): string {
  const n = ahoraUY();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

async function soloCeo() {
  const s = await obtenerSesion();
  return s && esCEO(s.rol) ? s : null;
}

export async function crearMovimiento(_prev: { error?: string; ok?: number }, fd: FormData): Promise<{ error?: string; ok?: number }> {
  const s = await soloCeo();
  if (!s) return { error: "No autorizado." };
  const tipo = String(fd.get("tipo") || "");
  const estado = String(fd.get("estado") || "proyectado");
  if (!esTipoMovimiento(tipo)) return { error: "Elegí el tipo de movimiento." };
  if (!esEstadoMovimiento(estado)) return { error: "Estado inválido." };
  const concepto = String(fd.get("concepto") || "").trim().slice(0, 150);
  if (!concepto) return { error: "Escribí un concepto." };
  const monto = Math.round(Number(fd.get("monto")));
  if (!Number.isFinite(monto) || monto <= 0) return { error: "Ingresá el monto." };
  const moneda = String(fd.get("moneda") || "UYU") === "USD" ? "USD" : "UYU";
  const tipoCambio = Number(fd.get("tipoCambio")) || (await obtenerConfig(s.userId)).tipoCambio;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(String(fd.get("fecha"))) ? String(fd.get("fecha")) : hoyISO();
  const nota = String(fd.get("nota") || "").trim().slice(0, 300) || null;

  await db.insert(planDinero).values({
    usuarioId: s.userId,
    fecha,
    concepto,
    tipo,
    monto,
    moneda,
    tipoCambio,
    estado,
    nota,
    fechaCobro: estado === "cobrado" ? fecha : null,
  });
  revalidatePath("/mi-plan/fondo");
  revalidatePath("/dashboard");
  return { ok: Date.now() };
}

export async function cambiarEstadoMovimiento(id: string, estado: string): Promise<{ error?: string }> {
  const s = await soloCeo();
  if (!s) return { error: "No autorizado." };
  if (!esEstadoMovimiento(estado)) return { error: "Estado inválido." };
  const [m] = await db.select().from(planDinero).where(and(eq(planDinero.id, id), eq(planDinero.usuarioId, s.userId)));
  if (!m) return { error: "No existe el movimiento." };
  await db
    .update(planDinero)
    .set({
      estado,
      // Al pasar a cobrado se guarda la fecha de cobro (si no tenía).
      fechaCobro: estado === "cobrado" ? m.fechaCobro ?? hoyISO() : m.fechaCobro,
    })
    .where(eq(planDinero.id, id));
  revalidatePath("/mi-plan/fondo");
  revalidatePath("/dashboard");
  return {};
}

export async function borrarMovimiento(id: string): Promise<void> {
  const s = await soloCeo();
  if (!s) return;
  await db.delete(planDinero).where(and(eq(planDinero.id, id), eq(planDinero.usuarioId, s.userId)));
  revalidatePath("/mi-plan/fondo");
  revalidatePath("/dashboard");
}

export async function guardarConfigPlan(_prev: { error?: string; ok?: number }, fd: FormData): Promise<{ error?: string; ok?: number }> {
  const s = await soloCeo();
  if (!s) return { error: "No autorizado." };
  const saldoInicial = Math.round(Number(fd.get("saldoInicial")));
  const porcentajePersonal = Number(fd.get("porcentajePersonal"));
  const tipoCambio = Number(fd.get("tipoCambio"));
  if (!Number.isFinite(saldoInicial) || saldoInicial < 0) return { error: "Saldo inicial inválido." };
  if (!Number.isFinite(porcentajePersonal) || porcentajePersonal < 0 || porcentajePersonal > 100)
    return { error: "El porcentaje tiene que estar entre 0 y 100." };
  if (!Number.isFinite(tipoCambio) || tipoCambio <= 0) return { error: "Tipo de cambio inválido." };
  await guardarConfig(s.userId, { saldoInicial, porcentajePersonal, tipoCambio });
  revalidatePath("/mi-plan/fondo");
  revalidatePath("/dashboard");
  return { ok: Date.now() };
}

/** Crea un movimiento "reservado" con la comisión calculada de una reserva. */
export async function importarReserva(tipo: "venta" | "alquiler", reservaId: string): Promise<{ error?: string }> {
  const s = await soloCeo();
  if (!s) return { error: "No autorizado." };
  const cfg = await obtenerConfig(s.userId);
  const pct = cfg.porcentajePersonal / 100;

  if (tipo === "alquiler") {
    const [r] = await db.select().from(reservasAlquiler).where(and(eq(reservasAlquiler.id, reservaId), eq(reservasAlquiler.agenteId, s.userId)));
    if (!r) return { error: "No existe esa reserva." };
    const base = r.precioMensual ?? 0;
    if (base <= 0) return { error: "La reserva no tiene precio mensual cargado." };
    await db.insert(planDinero).values({
      usuarioId: s.userId,
      fecha: hoyISO(),
      concepto: `Comisión alquiler — ${r.nombrePropiedad}`,
      tipo: "comision_alquiler",
      monto: Math.round(base * pct),
      moneda: r.moneda === "USD" ? "USD" : "UYU",
      tipoCambio: cfg.tipoCambio,
      estado: "reservado",
      reservaAlquilerId: r.id,
    });
  } else {
    const [r] = await db.select().from(reservasVenta).where(and(eq(reservasVenta.id, reservaId), eq(reservasVenta.agenteId, s.userId)));
    if (!r) return { error: "No existe esa reserva." };
    const porParte = Math.round((r.precioCierre * r.porcentajePorParte) / 100);
    const total = (r.comisionVendedor ?? porParte) + (r.comisionComprador ?? porParte);
    if (total <= 0) return { error: "La reserva no tiene comisión cargada." };
    await db.insert(planDinero).values({
      usuarioId: s.userId,
      fecha: hoyISO(),
      concepto: `Comisión venta — ${r.nombrePropiedad}`,
      tipo: "comision_venta",
      monto: Math.round(total * pct),
      moneda: "USD",
      tipoCambio: cfg.tipoCambio,
      estado: "reservado",
      reservaVentaId: r.id,
    });
  }
  revalidatePath("/mi-plan/fondo");
  return {};
}

/** Cierra (guarda) el tablero de la semana de `fecha`. */
export async function cerrarTablero(
  _prev: { error?: string; ok?: number },
  fd: FormData
): Promise<{ error?: string; ok?: number }> {
  const s = await soloCeo();
  if (!s) return { error: "No autorizado." };
  const fecha = String(fd.get("fecha") || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "Fecha inválida." };
  const semana = lunesISO(fecha);
  const queFunciono = String(fd.get("queFunciono") || "").trim().slice(0, 1000) || null;
  const queAjusto = String(fd.get("queAjusto") || "").trim().slice(0, 1000) || null;
  let datos: unknown = null;
  try {
    const raw = String(fd.get("datos") || "");
    datos = raw ? JSON.parse(raw) : null;
  } catch {
    datos = null;
  }
  await db
    .insert(planTableros)
    .values({ usuarioId: s.userId, semanaLunes: semana, queFunciono, queAjusto, datos })
    .onConflictDoUpdate({
      target: [planTableros.usuarioId, planTableros.semanaLunes],
      set: { queFunciono, queAjusto, datos, creadoEn: new Date() },
    });
  revalidatePath("/mi-plan/tablero");
  return { ok: Date.now() };
}

/** Guarda la "Decisión tomada" de un punto de control (se guarda en plan_checks). */
export async function guardarDecision(fecha: string, texto: string): Promise<{ error?: string }> {
  const s = await soloCeo();
  if (!s) return { error: "No autorizado." };
  if (!ES_FECHA.test(fecha)) return { error: "Fecha inválida." };
  const { PUNTOS_CONTROL } = await import("@/lib/plan-fenix");
  if (!PUNTOS_CONTROL[fecha]) return { error: "No hay punto de control ese día." };
  const nota = texto.trim().slice(0, 1000) || null;
  await db
    .insert(planChecks)
    .values({ usuarioId: s.userId, fecha, idTarea: "decision", hecho: !!nota, nota })
    .onConflictDoUpdate({
      target: [planChecks.usuarioId, planChecks.fecha, planChecks.idTarea],
      set: { hecho: !!nota, nota, actualizadoEn: new Date() },
    });
  revalidatePath("/mi-plan");
  return {};
}
