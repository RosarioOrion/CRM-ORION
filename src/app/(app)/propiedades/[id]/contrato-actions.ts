"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { propiedades } from "@/db/schema";
import { obtenerSesion } from "@/lib/auth";
import { fechaTexto, leerFecha } from "@/lib/contrato-alquiler";
import { agendarAvisoContrato, quitarAvisoContrato } from "@/lib/contrato-alquiler-datos";
import { registrar } from "@/lib/registro-actividad";

async function esMia(propiedadId: string): Promise<boolean> {
  const sesion = await obtenerSesion();
  if (!sesion) return false;
  const [p] = await db
    .select({ id: propiedades.id })
    .from(propiedades)
    .where(and(eq(propiedades.id, propiedadId), eq(propiedades.agenteId, sesion.userId)));
  return !!p;
}

function revalidar(propiedadId: string) {
  for (const r of [`/propiedades/${propiedadId}`, "/agenda", "/dashboard"]) revalidatePath(r);
}

export async function guardarAvisoContrato(
  propiedadId: string,
  inicio: string,
  meses: number
): Promise<{ error?: string }> {
  if (!(await esMia(propiedadId))) return { error: "Solo el agente a cargo puede agendarlo." };
  const desde = leerFecha(inicio);
  if (!desde) return { error: "Indicá cuándo empezó el contrato." };
  meses = Math.round(Number(meses));
  if (!Number.isFinite(meses) || meses < 3 || meses > 120) return { error: "La duración va de 3 a 120 meses." };
  const aviso = await agendarAvisoContrato(propiedadId, desde, meses);
  if (!aviso) return { error: "Propiedad no encontrada." };
  await registrar("Agendó el aviso de vencimiento de un alquiler", {
    entidad: "propiedad",
    id: propiedadId,
    detalle: fechaTexto(aviso),
  });
  revalidar(propiedadId);
  return {};
}

export async function borrarAvisoContrato(propiedadId: string): Promise<{ error?: string }> {
  if (!(await esMia(propiedadId))) return { error: "Solo el agente a cargo puede quitarlo." };
  await quitarAvisoContrato(propiedadId);
  revalidar(propiedadId);
  return {};
}
