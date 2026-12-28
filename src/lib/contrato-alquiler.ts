// Aviso de vencimiento del contrato de alquiler (pedido de Rosario, dic. 2026).
//
// Al marcar una propiedad como Alquilada se agenda solo un aviso 2 meses antes
// de que venza el contrato (por defecto dura 24 meses: el aviso queda en el mes
// 22), para hablar con el dueño antes de que lo haga otra inmobiliaria. Es una
// actividad de la Agenda: aparece en el calendario, en el Plan del día y en
// Google Calendar, y no se pisa con el seguimiento de otras propiedades.
//
// Este archivo no toca la base (lo usa también la ficha en el navegador). Las
// consultas están en contrato-alquiler-datos.ts.

export const MESES_CONTRATO = 24;
export const MESES_ANTES = 2;
/** Con esto empieza el título de la actividad: así se reconoce el aviso. */
export const TITULO_AVISO = "🔑 Vence contrato de alquiler";

/** Suma meses sin pasarse de mes (31/08 + 6 meses = 28/02 o 29/02). */
export function sumarMeses(d: Date, meses: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth() + meses, 1);
  const ultimo = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d.getDate(), ultimo));
  return r;
}

/** Cuándo vence y cuándo avisar (si cae fin de semana, el lunes), a las 10:00. */
export function fechasContrato(inicio: Date, meses: number): { vence: Date; aviso: Date } {
  const vence = sumarMeses(inicio, meses);
  const aviso = sumarMeses(inicio, meses - MESES_ANTES);
  const dia = aviso.getDay();
  if (dia === 6) aviso.setDate(aviso.getDate() + 2);
  if (dia === 0) aviso.setDate(aviso.getDate() + 1);
  aviso.setHours(10, 0, 0, 0);
  return { vence, aviso };
}

/** "aaaa-mm-dd" → fecha (null si no es válida). */
export function leerFecha(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

export function fechaTexto(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}
