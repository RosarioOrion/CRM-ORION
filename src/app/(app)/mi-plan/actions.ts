"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { planChecks } from "@/db/schema";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { planDelDia } from "@/lib/plan-fenix";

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
