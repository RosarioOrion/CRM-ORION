// Propiedades de colegas (pedido de Rosario, dic. 2026).
//
// Muchos avisos de portales parecen de dueño y, al llamar, es un agente o
// una inmobiliaria. Desde la tarjeta de captación se marca "🤝 Es colega":
// - No comparte → la captación se cierra con el motivo "Colega – no
//   comparte". Queda asentado (no va a la Papelera) y el teléfono avisa la
//   próxima vez que alguien lo verifique.
// - Comparte → se crea una ficha en "Propiedades de colegas" que el motor
//   de Coincidencias cruza con las búsquedas, para no depender de la memoria.
// Cada 30 días se pide confirmar que la propiedad del colega sigue
// disponible; si ya no está, se da de baja.

export const DIAS_VIGENCIA_COLEGA = 30;
const DIA = 24 * 3600 * 1000;

/** ¿Hay que confirmar si sigue disponible? (pasaron 30 días desde la última confirmación) */
export function pideConfirmar(confirmadaEn: Date, ahora: Date = new Date()): boolean {
  return ahora.getTime() - confirmadaEn.getTime() >= DIAS_VIGENCIA_COLEGA * DIA;
}

/** Días desde la última confirmación. */
export function diasDesde(fecha: Date, ahora: Date = new Date()): number {
  return Math.max(0, Math.floor((ahora.getTime() - fecha.getTime()) / DIA));
}

/** "Juan Pérez (Inmobiliaria X)" o solo uno de los dos. */
export function nombreColega(colega: string, inmobiliaria: string | null): string {
  const c = colega.trim();
  const i = (inmobiliaria ?? "").trim();
  if (!i) return c;
  if (!c || c.toLowerCase() === i.toLowerCase()) return i;
  return `${c} (${i})`;
}

/** Texto corto para el aviso al verificar un teléfono. */
export function textoAvisoColega(a: { colega: string; inmobiliaria: string | null; comparte: boolean; honorarios: string | null }): string {
  const quien = a.inmobiliaria?.trim() || a.colega;
  return `Este número es de un colega (${quien}) · ${a.comparte ? `comparte${a.honorarios ? ` (${a.honorarios})` : ""}` : "no comparte"}`;
}
