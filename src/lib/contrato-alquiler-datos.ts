import "server-only";
import { and, eq, like } from "drizzle-orm";
import { db } from "@/db";
import { actividades, propiedades } from "@/db/schema";
import { fechasContrato, fechaTexto, TITULO_AVISO } from "@/lib/contrato-alquiler";

const delAviso = (propiedadId: string) =>
  and(
    eq(actividades.propiedadId, propiedadId),
    eq(actividades.estado, "PENDIENTE"),
    like(actividades.titulo, `${TITULO_AVISO}%`)
  );

/** El aviso pendiente de esa propiedad, si hay. */
export async function avisoContrato(propiedadId: string): Promise<{ fecha: Date; notas: string | null } | null> {
  const [a] = await db
    .select({ fecha: actividades.fecha, notas: actividades.notas })
    .from(actividades)
    .where(delAviso(propiedadId))
    .limit(1);
  return a ?? null;
}

/** Agenda el aviso (reemplaza al que hubiera). */
export async function agendarAvisoContrato(propiedadId: string, inicio: Date, meses: number): Promise<Date | null> {
  const [p] = await db
    .select({ codigo: propiedades.codigo, duenoId: propiedades.duenoId, agenteId: propiedades.agenteId })
    .from(propiedades)
    .where(eq(propiedades.id, propiedadId));
  if (!p) return null;
  const { vence, aviso } = fechasContrato(inicio, meses);
  await db.transaction(async (tx) => {
    await tx.delete(actividades).where(delAviso(propiedadId));
    await tx.insert(actividades).values({
      tipo: "OTRO",
      titulo: `${TITULO_AVISO} — ${p.codigo}`,
      fecha: aviso,
      propiedadId,
      contactoId: p.duenoId,
      agenteId: p.agenteId,
      notas: `Contrato desde el ${fechaTexto(inicio)} por ${meses} meses: vence el ${fechaTexto(vence)}. Consultar al dueño si renueva o la vuelve a publicar.`,
    });
  });
  return aviso;
}

export async function quitarAvisoContrato(propiedadId: string) {
  await db.delete(actividades).where(delAviso(propiedadId));
}
