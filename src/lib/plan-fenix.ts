// "Mi Plan" (Plan Fénix): el plan personal de Rosario, con fases y una lista
// de tareas por día para ir tachando. Es privado: solo lo ve la CEO (ver
// /mi-plan y el menú). Las fechas se manejan como "aaaa-mm-dd" (hora de
// Uruguay), así que comparar textos alcanza y no hay líos de zona horaria.

export type TareaPlan = {
  /** Id estable (se guarda en plan_checks junto con la fecha). */
  id: string;
  hora: string;
  texto: string;
  /** Meta numérica opcional (ej. 5 propietarios): muestra "logrado / meta". */
  meta?: number;
};

export type Fase = {
  id: "F1" | "F2" | "F3";
  nombre: string;
  desde: string; // aaaa-mm-dd
  hasta: string; // aaaa-mm-dd
  /** Días libres dentro de la fase (feriados): sin tareas. */
  libres: string[];
};

export const FASES: Fase[] = [
  { id: "F1", nombre: "Siembra", desde: "2026-12-14", hasta: "2027-01-05", libres: ["2026-12-25", "2027-01-01"] },
  { id: "F2", nombre: "Producción intensiva", desde: "2027-01-07", hasta: "2027-01-29", libres: [] },
  { id: "F3", nombre: "Fábrica + Orion", desde: "2027-02-01", hasta: "2027-03-31", libres: [] },
];

// Tareas de lunes a viernes, por fase (en orden de hora).
const TAREAS_LABORALES: Record<Fase["id"], TareaPlan[]> = {
  F1: [
    { id: "f1-cap-nuevos", hora: "08:00", texto: "Captación Marketplace: propietarios nuevos", meta: 5 },
    { id: "f1-cap-antiguos", hora: "08:00", texto: "Propietarios antiguos", meta: 3 },
    { id: "f1-lectura", hora: "09:00", texto: "Lectura de mentalidad 20 min" },
    { id: "f1-manual", hora: "18:00", texto: "Manual 30 min" },
    { id: "f1-seguimientos", hora: "18:30", texto: "Seguimientos", meta: 2 },
    { id: "f1-colega", hora: "18:30", texto: "Colega", meta: 1 },
    { id: "f1-orion", hora: "20:30", texto: "Registrar todo en Orion" },
  ],
  F2: [
    { id: "f2-lectura", hora: "07:30", texto: "Lectura 20 min" },
    { id: "f2-agenda", hora: "08:00", texto: "Revisar agenda y semáforo" },
    { id: "f2-cap", hora: "08:30", texto: "Captación: propietarios nuevos", meta: 20 },
    { id: "f2-seguimientos", hora: "11:00", texto: "Seguimientos", meta: 10 },
    { id: "f2-publicaciones", hora: "12:00", texto: "Publicaciones" },
    { id: "f2-manual", hora: "13:30", texto: "Manual 30 min" },
    { id: "f2-interesados", hora: "14:00", texto: "Interesados calificados", meta: 5 },
    { id: "f2-colegas", hora: "14:00", texto: "Colegas", meta: 2 },
    { id: "f2-visitas", hora: "15:00", texto: "Visitas del corredor", meta: 3 },
    { id: "f2-orion", hora: "18:30", texto: "Cierre en Orion" },
  ],
  F3: [
    { id: "f3-cap", hora: "07:15", texto: "Captación: propietarios nuevos", meta: 15 },
    { id: "f3-lectura", hora: "08:00", texto: "Lectura 20 min" },
    { id: "f3-seguimientos", hora: "08:20", texto: "Seguimientos", meta: 10 },
    { id: "f3-manual", hora: "15:30", texto: "Manual 30 min" },
    { id: "f3-visitas", hora: "16:00", texto: "Visitas", meta: 2 },
    { id: "f3-interesados", hora: "16:00", texto: "Interesados", meta: 5 },
    { id: "f3-colega", hora: "16:00", texto: "Colega", meta: 1 },
    { id: "f3-orion", hora: "18:30", texto: "Cierre en Orion" },
  ],
};

// Sábados y domingos (todas las fases): solo lectura y manual.
const TAREAS_FINDE: TareaPlan[] = [
  { id: "finde-lectura", hora: "09:00", texto: "Lectura 20 min" },
  { id: "finde-manual", hora: "10:00", texto: "Manual 30 min" },
];

// Tema y zona por día de la semana (lunes=1 … viernes=5), fases 2 y 3.
const TEMA_ZONA: Record<number, { tema: string; zona: string }> = {
  1: { tema: "Organización", zona: "Centro y Cordón" },
  2: { tema: "Captación", zona: "Tres Cruces y La Blanqueada" },
  3: { tema: "Ventas e inversores", zona: "Aguada, Goes, La Comercial" },
  4: { tema: "Conversión", zona: "Parque Batlle y Buceo" },
  5: { tema: "Cierres y tablero", zona: "Segundas visitas" },
};

// Zonas de búsqueda de la fase 1 (sin tema), por día de la semana.
const ZONA_F1: Record<number, string> = {
  1: "Cordón y Centro",
  2: "Tres Cruces y La Blanqueada",
  3: "Aguada, Goes, La Comercial",
  4: "Brazo Oriental, Reducto, Prado",
  5: "Unión y Buceo",
};

/** Día de la semana de una fecha "aaaa-mm-dd": 0 domingo … 6 sábado. */
export function diaSemana(iso: string): number {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

/** La fase a la que pertenece una fecha, o null si está fuera de todas. */
export function faseDe(iso: string): Fase | null {
  return FASES.find((f) => iso >= f.desde && iso <= f.hasta) ?? null;
}

export type DiaPlan = {
  fecha: string;
  tipo: "LABORAL" | "FINDE" | "LIBRE" | "SIN_FASE";
  fase: Fase | null;
  tema: string | null;
  zona: string | null;
  tareas: TareaPlan[];
};

/** Qué toca un día: fase, tema, zona y la lista de tareas. */
export function planDelDia(iso: string): DiaPlan {
  const fase = faseDe(iso);
  const dow = diaSemana(iso);
  const finde = dow === 0 || dow === 6;

  if (!fase) {
    // Fuera de las fases: igual mostramos lectura y manual para no cortar el hábito.
    return { fecha: iso, tipo: "SIN_FASE", fase: null, tema: null, zona: null, tareas: TAREAS_FINDE };
  }
  if (fase.libres.includes(iso)) {
    return { fecha: iso, tipo: "LIBRE", fase, tema: null, zona: null, tareas: [] };
  }
  if (finde) {
    return { fecha: iso, tipo: "FINDE", fase, tema: null, zona: null, tareas: TAREAS_FINDE };
  }
  const tema = fase.id === "F1" ? null : TEMA_ZONA[dow]?.tema ?? null;
  const zona = fase.id === "F1" ? ZONA_F1[dow] ?? null : TEMA_ZONA[dow]?.zona ?? null;
  return { fecha: iso, tipo: "LABORAL", fase, tema, zona, tareas: TAREAS_LABORALES[fase.id] };
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** "lunes 14 de diciembre de 2026" a partir de "aaaa-mm-dd". */
export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${DIAS[diaSemana(iso)]} ${d} de ${MESES[m - 1]} de ${a}`;
}

/** Suma días a una fecha "aaaa-mm-dd" y devuelve otra "aaaa-mm-dd". */
export function sumarDiasISO(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** El rango total del plan (primer día de F1, último de F3). */
export const PLAN_DESDE = FASES[0].desde;
export const PLAN_HASTA = FASES[FASES.length - 1].hasta;
