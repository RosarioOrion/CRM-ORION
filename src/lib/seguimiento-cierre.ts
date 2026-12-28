import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { busquedas, propiedades, seguimientos } from "@/db/schema";

// Propiedad cerrada = no se le hace más seguimiento al dueño (pedido de
// Rosario, dic. 2026).
//
// Cuando una propiedad pasa a Cerrada, Vendida o Alquilada y al dueño no le
// queda ninguna otra en marcha (ni una búsqueda activa), se borra la fecha del
// próximo seguimiento. Así no aparece más en Contactos → Seguimiento ni en el
// Plan del día. El historial queda. Si después el agente le agenda un
// seguimiento a mano (por ejemplo, para cuando venza una exclusividad con otra
// inmobiliaria), ese sí se respeta.

export const ESTADOS_BAJA = ["CERRADA", "VENDIDA", "ALQUILADA"] as const;

export function esEstadoBaja(estado: string): boolean {
  return (ESTADOS_BAJA as readonly string[]).includes(estado);
}

/** De esos contactos, los que tuvieron propiedades y ya no les queda nada en marcha. */
export async function contactosDadosDeBaja(contactoIds: string[]): Promise<Set<string>> {
  if (contactoIds.length === 0) return new Set();
  const [props, busq] = await Promise.all([
    db
      .select({ duenoId: propiedades.duenoId, estado: propiedades.estado })
      .from(propiedades)
      .where(inArray(propiedades.duenoId, contactoIds)),
    db
      .select({ contactoId: busquedas.contactoId })
      .from(busquedas)
      .where(and(inArray(busquedas.contactoId, contactoIds), eq(busquedas.activa, true))),
  ]);
  const baja = new Set(props.map((p) => p.duenoId));
  for (const p of props) if (!esEstadoBaja(p.estado)) baja.delete(p.duenoId);
  for (const b of busq) baja.delete(b.contactoId);
  return baja;
}

/** Saca la fecha del próximo seguimiento si al contacto no le queda nada en marcha. */
export async function cerrarSeguimientoSiNoQuedaNada(contactoId: string): Promise<boolean> {
  if (!(await contactosDadosDeBaja([contactoId])).has(contactoId)) return false;
  // Lo que cuenta es el último seguimiento; si ese día se registró en varias
  // propiedades, son varias filas.
  const [ultimo] = await db
    .select({ fecha: seguimientos.fecha })
    .from(seguimientos)
    .where(eq(seguimientos.contactoId, contactoId))
    .orderBy(desc(seguimientos.fecha))
    .limit(1);
  if (!ultimo) return false;
  const filas = await db
    .select({ id: seguimientos.id, fecha: seguimientos.fecha })
    .from(seguimientos)
    .where(and(eq(seguimientos.contactoId, contactoId), isNotNull(seguimientos.proximaFecha)));
  const ids = filas.filter((f) => f.fecha.toDateString() === ultimo.fecha.toDateString()).map((f) => f.id);
  if (ids.length === 0) return false;
  await db.update(seguimientos).set({ proximaFecha: null }).where(inArray(seguimientos.id, ids));
  return true;
}
