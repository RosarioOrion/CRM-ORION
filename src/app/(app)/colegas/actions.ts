"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { coincidenciasColegasAvisadas, propiedadesColegas } from "@/db/schema";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { normalizarTelefono } from "@/lib/duplicados";
import { registrar } from "@/lib/registro-actividad";

// Propiedades de colegas: alta a mano, edición, vigencia (cada 30 días) y baja.
// La ve todo el equipo; la edita quien la cargó o la CEO.

type Resultado = { ok?: boolean; error?: string };

export type DatosPropiedadColega = {
  colega: string;
  inmobiliaria: string;
  telefono: string;
  comparte: boolean;
  honorarios: string;
  titulo: string;
  operacion: string;
  tipo: string;
  zona: string;
  direccion: string;
  precio: string;
  moneda: string;
  dormitorios: string;
  banos: string;
  link: string;
  notas: string;
};

const entero = (v: string) => {
  const n = parseInt((v ?? "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const texto = (v: string) => (v ?? "").trim() || null;

function validar(d: DatosPropiedadColega): string | null {
  if (d.colega.trim().length < 2 && d.inmobiliaria.trim().length < 2) return "Poné el nombre del colega o de la inmobiliaria.";
  if (d.titulo.trim().length < 3) return "Poné un título (ej. Apto 2 dorm. en Pocitos).";
  if (d.link.trim() && !/^https?:\/\//i.test(d.link.trim())) return "El link tiene que empezar con http:// o https://";
  return null;
}

function valores(d: DatosPropiedadColega) {
  const colega = d.colega.trim() || d.inmobiliaria.trim();
  return {
    colega,
    inmobiliaria: texto(d.inmobiliaria),
    telefono: texto(d.telefono),
    telefonoNorm: normalizarTelefono(d.telefono),
    comparte: d.comparte,
    honorarios: d.comparte ? texto(d.honorarios) : null,
    titulo: d.titulo.trim(),
    operacion: (d.operacion === "ALQUILER" ? "ALQUILER" : "VENTA") as "VENTA" | "ALQUILER",
    tipo: d.tipo.trim() || "A definir",
    zona: texto(d.zona),
    direccion: texto(d.direccion),
    precio: entero(d.precio),
    moneda: d.moneda === "UYU" ? "UYU" : "USD",
    dormitorios: entero(d.dormitorios),
    banos: entero(d.banos),
    link: texto(d.link),
    notas: texto(d.notas),
  };
}

function refrescar() {
  revalidatePath("/colegas");
  revalidatePath("/coincidencias");
}

async function puedoEditar(id: string) {
  const sesion = await obtenerSesion();
  if (!sesion) return { error: "Sesión expirada, volvé a ingresar." } as const;
  const [p] = await db.select().from(propiedadesColegas).where(eq(propiedadesColegas.id, id));
  if (!p) return { error: "Esta ficha ya no está." } as const;
  if (p.agenteId !== sesion.userId && !esCEO(sesion.rol)) return { error: "Solo la puede cambiar quien la cargó." } as const;
  return { p } as const;
}

export async function crearPropiedadColega(d: DatosPropiedadColega): Promise<Resultado> {
  const sesion = await obtenerSesion();
  if (!sesion) return { error: "Sesión expirada, volvé a ingresar." };
  const err = validar(d);
  if (err) return { error: err };
  const v = valores(d);
  await db.insert(propiedadesColegas).values({ ...v, agenteId: sesion.userId, activa: d.comparte });
  await registrar(`Cargó una propiedad de colega (${d.comparte ? "comparte" : "no comparte"})`, { detalle: v.titulo });
  refrescar();
  return { ok: true };
}

export async function editarPropiedadColega(id: string, d: DatosPropiedadColega): Promise<Resultado> {
  const r = await puedoEditar(id);
  if ("error" in r) return { error: r.error };
  const err = validar(d);
  if (err) return { error: err };
  const v = valores(d);
  // Si pasa a "no comparte" sale de Coincidencias; si vuelve a compartir, se reactiva.
  const activa = d.comparte ? (r.p.comparte ? r.p.activa : true) : false;
  await db.update(propiedadesColegas).set({ ...v, activa }).where(eq(propiedadesColegas.id, id));
  await registrar("Editó una propiedad de colega", { detalle: v.titulo });
  refrescar();
  return { ok: true };
}

/** ✔ Sigue disponible: renueva la vigencia 30 días más. */
export async function confirmarVigente(id: string): Promise<Resultado> {
  const r = await puedoEditar(id);
  if ("error" in r) return { error: r.error };
  await db.update(propiedadesColegas).set({ confirmadaEn: new Date(), activa: true }).where(eq(propiedadesColegas.id, id));
  refrescar();
  return { ok: true };
}

/** Ya no está disponible (vendida, alquilada, retirada): sale de Coincidencias. */
export async function darDeBaja(id: string): Promise<Resultado> {
  const r = await puedoEditar(id);
  if ("error" in r) return { error: r.error };
  await db.update(propiedadesColegas).set({ activa: false }).where(eq(propiedadesColegas.id, id));
  await registrar("Dio de baja una propiedad de colega", { detalle: r.p.titulo });
  refrescar();
  return { ok: true };
}

export async function eliminarPropiedadColega(id: string): Promise<Resultado> {
  const r = await puedoEditar(id);
  if ("error" in r) return { error: r.error };
  await db.transaction(async (tx) => {
    await tx.delete(coincidenciasColegasAvisadas).where(eq(coincidenciasColegasAvisadas.propiedadColegaId, id));
    await tx.delete(propiedadesColegas).where(eq(propiedadesColegas.id, id));
  });
  await registrar("Eliminó una propiedad de colega", { detalle: r.p.titulo });
  refrescar();
  return { ok: true };
}
