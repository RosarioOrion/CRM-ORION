import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { propiedadesColegas } from "@/db/schema";
import { evaluarMatch, type BusquedaParaMatch, type PropiedadParaMatch } from "@/lib/coincidencias";
import { TIPO_A_DEFINIR } from "@/lib/captacion-verificar";

// Lectura de Propiedades de colegas para el motor de Coincidencias.
// Entran las que comparten, siguen activas y tienen tipo y barrio.

export type PropiedadColegaMatch = PropiedadParaMatch & {
  colega: string;
  inmobiliaria: string | null;
  telefono: string | null;
  honorarios: string | null;
  link: string | null;
  confirmadaEn: Date;
};

export async function propiedadesColegasParaMatch(): Promise<PropiedadColegaMatch[]> {
  try {
    const filas = await db
      .select()
      .from(propiedadesColegas)
      .where(and(eq(propiedadesColegas.comparte, true), eq(propiedadesColegas.activa, true)));
    return filas
      .filter((f) => f.tipo && f.tipo !== TIPO_A_DEFINIR && f.zona)
      .map((f) => ({
        id: f.id,
        codigo: "Colega",
        titulo: f.titulo,
        operacion: f.operacion,
        tipo: f.tipo,
        zona: f.zona ?? "",
        precio: f.precio,
        moneda: f.moneda,
        dormitorios: f.dormitorios,
        banos: f.banos,
        colega: f.colega,
        inmobiliaria: f.inmobiliaria,
        telefono: f.telefono,
        honorarios: f.honorarios,
        link: f.link,
        confirmadaEn: f.confirmadaEn,
      }));
  } catch {
    return []; // tabla todavía no creada
  }
}

/** Cuántas propiedades de colegas encajan con una búsqueda (para avisar al cargarla). */
export async function colegasQueEncajan(b: Omit<BusquedaParaMatch, "id">): Promise<number> {
  const props = await propiedadesColegasParaMatch();
  return props.filter((p) => evaluarMatch(p, { ...b, id: "" }).matchea).length;
}
