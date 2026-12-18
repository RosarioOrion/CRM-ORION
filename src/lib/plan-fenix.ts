// "Mi Plan" (Plan Fénix): el plan personal de Rosario, con fases y una lista
// de tareas por día para ir tachando. Es privado: solo lo ve la CEO (ver
// /mi-plan y el menú). Las fechas se manejan como "aaaa-mm-dd" (hora de
// Uruguay), así que comparar textos alcanza y no hay líos de zona horaria.

// Indicadores que se pueden contar solos desde los datos de Orion (ver
// src/lib/plan-fenix-datos.ts). "seguimiento_lunes" es el seguimiento a
// propietarios que toca esta semana según la frecuencia pactada con cada uno
// (Pipeline): su meta se calcula al mostrar el día.
export type Indicador =
  | "propietarios_nuevos"
  | "seguimientos"
  | "seguimiento_lunes"
  | "captaciones_alquiler"
  | "captaciones_venta"
  | "interesados"
  | "visitas"
  | "postulaciones";

export const INDICADOR_LABEL: Record<Indicador, string> = {
  propietarios_nuevos: "Propietarios nuevos",
  seguimientos: "Seguimientos",
  seguimiento_lunes: "Seguimiento a propietarios (lunes)",
  captaciones_alquiler: "Captaciones de alquiler",
  captaciones_venta: "Captaciones de venta",
  interesados: "Interesados calificados",
  visitas: "Visitas",
  postulaciones: "Postulaciones / reservas",
};

/** Los que se cuentan solos. */
export const INDICADOR_AUTO: Record<Indicador, boolean> = {
  propietarios_nuevos: true,
  seguimientos: true,
  seguimiento_lunes: true,
  captaciones_alquiler: true,
  captaciones_venta: true,
  interesados: true,
  visitas: true,
  postulaciones: true,
};

export type TareaPlan = {
  /** Id estable (se guarda en plan_checks junto con la fecha). */
  id: string;
  hora: string;
  texto: string;
  /** Meta numérica opcional (ej. 5 propietarios): muestra "logrado / meta". */
  meta?: number;
  /** Indicador automático al que corresponde (para contar solo). */
  indicador?: Indicador;
  /** Hábito diario para el % semanal de lectura/manual. */
  habito?: "lectura" | "manual";
  /** Solo estos días de la semana (1 lunes … 5 viernes). Sin esto: todos. */
  dias?: number[];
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
// Decisión de Rosario (dic. 2026): llamar o escribir a propietarios rinde de
// 15:30 a 18:30, así que la captación (contacto) y el seguimiento van a la
// tarde; a la mañana se buscan los avisos y se cargan en Orion. El seguimiento
// a propietarios es los lunes (martes si quedó pendiente) y su meta sale del
// Pipeline: a quién le toca esta semana según lo pactado (semanal, cada 15 o
// 30 días; los que no quieren seguimiento no cuentan).
const SEGUIMIENTO_LUNES: TareaPlan = {
  id: "seg-lunes",
  hora: "15:30",
  texto: "Seguimiento a propietarios (lo pactado con cada uno)",
  indicador: "seguimiento_lunes",
  dias: [1, 2],
};

const TAREAS_LABORALES: Record<Fase["id"], TareaPlan[]> = {
  F1: [
    { id: "f1-cap-nuevos", hora: "08:00", texto: "Buscar avisos de dueños (Marketplace y portales) y cargarlos en Orion", meta: 5, indicador: "propietarios_nuevos" },
    { id: "f1-lectura", hora: "09:00", texto: "Lectura de mentalidad 20 min (ómnibus)", habito: "lectura" },
    SEGUIMIENTO_LUNES,
    { id: "f1-cap-contacto", hora: "15:30", texto: "Captación: llamar o escribir a los dueños cargados" },
    { id: "f1-cap-antiguos", hora: "15:30", texto: "Propietarios antiguos", meta: 3 },
    { id: "f1-manual", hora: "18:00", texto: "Manual 30 min (ómnibus)", habito: "manual" },
    { id: "f1-orion", hora: "20:30", texto: "Registrar todo en Orion" },
  ],
  F2: [
    { id: "f2-lectura", hora: "07:30", texto: "Lectura 20 min", habito: "lectura" },
    { id: "f2-agenda", hora: "08:00", texto: "Revisar agenda y semáforo" },
    { id: "f2-cap", hora: "08:30", texto: "Buscar avisos de dueños y cargarlos en Orion", meta: 20, indicador: "propietarios_nuevos" },
    { id: "f2-visitas", hora: "11:00", texto: "Visitas del corredor", meta: 3, indicador: "visitas" },
    { id: "f2-publicaciones", hora: "12:00", texto: "Publicaciones" },
    { id: "f2-manual", hora: "13:30", texto: "Manual 30 min", habito: "manual" },
    { id: "f2-interesados", hora: "14:00", texto: "Interesados calificados", meta: 5, indicador: "interesados" },
    SEGUIMIENTO_LUNES,
    { id: "f2-cap-contacto", hora: "15:30", texto: "Captación: llamar o escribir a los dueños cargados" },
    { id: "f2-orion", hora: "18:30", texto: "Cierre en Orion" },
  ],
  F3: [
    { id: "f3-cap", hora: "07:15", texto: "Buscar avisos de dueños y cargarlos en Orion", meta: 15, indicador: "propietarios_nuevos" },
    { id: "f3-lectura", hora: "08:00", texto: "Lectura 20 min (ómnibus)", habito: "lectura" },
    { id: "f3-interesados", hora: "08:20", texto: "Responder interesados", meta: 5, indicador: "interesados" },
    SEGUIMIENTO_LUNES,
    { id: "f3-cap-contacto", hora: "15:30", texto: "Captación desde el ómnibus: llamar o escribir a los dueños cargados" },
    { id: "f3-visitas", hora: "16:00", texto: "Visitas", meta: 2, indicador: "visitas" },
    { id: "f3-orion", hora: "18:30", texto: "Cierre en Orion" },
    { id: "f3-manual", hora: "19:00", texto: "Manual 30 min", habito: "manual" },
  ],
};

// Sábados y domingos (todas las fases): solo lectura y manual.
const TAREAS_FINDE: TareaPlan[] = [
  { id: "finde-lectura", hora: "09:00", texto: "Lectura 20 min", habito: "lectura" },
  { id: "finde-manual", hora: "10:00", texto: "Manual 30 min", habito: "manual" },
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
  const tareas = TAREAS_LABORALES[fase.id].filter((t) => !t.dias || t.dias.includes(dow));
  return { fecha: iso, tipo: "LABORAL", fase, tema, zona, tareas };
}

/**
 * Completa la tarea "Seguimiento a propietarios" con lo que toca esta semana
 * (Pipeline). Sin datos (otra semana): queda sin meta. El martes solo aparece
 * si quedó alguno pendiente del lunes.
 */
export function conSeguimientoLunes(
  dia: DiaPlan,
  datos: { total: number; hechos: number } | null
): DiaPlan {
  if (!dia.tareas.some((t) => t.indicador === "seguimiento_lunes")) return dia;
  const dow = diaSemana(dia.fecha);
  const tareas = dia.tareas
    .filter((t) => !(t.indicador === "seguimiento_lunes" && dow === 2 && (!datos || datos.hechos >= datos.total)))
    .map((t) => {
      if (t.indicador !== "seguimiento_lunes" || !datos) return t;
      const texto =
        datos.total === 0
          ? `${t.texto} · esta semana no le toca a nadie`
          : dow === 2
            ? "Seguimientos a propietarios que quedaron del lunes"
            : t.texto;
      return { ...t, texto, meta: datos.total };
    });
  return { ...dia, tareas };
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

// --- Parte 2: metas semanales y mensuales, y utilidades ------------------

export const META_SEMANAL: Record<Fase["id"], Partial<Record<Indicador, number>>> = {
  F1: { propietarios_nuevos: 25, captaciones_alquiler: 2 },
  F2: {
    propietarios_nuevos: 100,
    captaciones_alquiler: 7,
    captaciones_venta: 1,
    interesados: 25,
    visitas: 15,
    postulaciones: 4,
  },
  F3: {
    propietarios_nuevos: 75,
    captaciones_alquiler: 5,
    captaciones_venta: 1,
    interesados: 25,
    visitas: 12,
    postulaciones: 3,
  },
};

// Metas del mes (solo los meses con plan activo). "YYYY-MM".
export const META_MENSUAL: Record<string, Partial<Record<Indicador, number>>> = {
  "2027-01": { captaciones_alquiler: 20, captaciones_venta: 4, visitas: 50 },
  "2027-02": { captaciones_alquiler: 20, captaciones_venta: 4, visitas: 50 },
  "2027-03": { captaciones_alquiler: 20, captaciones_venta: 4, visitas: 50 },
};

/** Lunes (como "aaaa-mm-dd") de la semana de una fecha. */
export function lunesISO(iso: string): string {
  const dow = diaSemana(iso); // 0 dom … 6 sáb
  const atras = (dow + 6) % 7; // días hasta el lunes
  return sumarDiasISO(iso, -atras);
}

/** Los 7 días (lunes a domingo) de la semana de una fecha. */
export function semanaDias(iso: string): string[] {
  const lun = lunesISO(iso);
  return Array.from({ length: 7 }, (_, i) => sumarDiasISO(lun, i));
}

/** Mes "aaaa-mm" de una fecha. */
export function mesISO(iso: string): string {
  return iso.slice(0, 7);
}

/** Primer y último día del mes de una fecha (como "aaaa-mm-dd"). */
export function rangoMes(iso: string): { desde: string; hasta: string } {
  const [a, m] = iso.split("-").map(Number);
  const desde = `${a}-${String(m).padStart(2, "0")}-01`;
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return { desde, hasta: `${a}-${String(m).padStart(2, "0")}-${String(ultimo).padStart(2, "0")}` };
}

/** Fase que manda en una semana: la del lunes, o la del primer día que tenga fase. */
export function faseDeSemana(iso: string): Fase | null {
  for (const d of semanaDias(iso)) {
    const f = faseDe(d);
    if (f) return f;
  }
  return null;
}

/** Color de una barra según el % logrado (verde ≥100, amarillo 60–99, rojo <60). */
export function colorAvance(pct: number): "verde" | "amarillo" | "rojo" {
  if (pct >= 100) return "verde";
  if (pct >= 60) return "amarillo";
  return "rojo";
}

const _PORTAREA: Record<string, { indicador?: Indicador; habito?: "lectura" | "manual" }> = {};
for (const lista of [...Object.values(TAREAS_LABORALES), TAREAS_FINDE]) {
  for (const t of lista) _PORTAREA[t.id] = { indicador: t.indicador, habito: t.habito };
}
/** Qué indicador (y/o hábito) corresponde a una tarea, por su id. */
export function metaDeTarea(id: string): { indicador?: Indicador; habito?: "lectura" | "manual" } {
  return _PORTAREA[id] ?? {};
}


// --- Parte 3: puntos de control, dinero y rachas -------------------------

/** Decisiones puntuales a tomar un día dado (se destacan arriba de la lista). */
export const PUNTOS_CONTROL: Record<string, string> = {
  "2026-12-18": "Sociedad con César y Huillen, o seguir sola con una agente. Medio horario en la fábrica.",
  "2027-01-08": "Primera evaluación: cómo responden los propietarios y cuántas visitas hay.",
  "2027-01-15": "Si no hay cobros ni operaciones avanzadas, cambiar la estrategia hoy.",
  "2027-01-22": "Zonas, viviendas y escuelas para Rosario y Mateo.",
  "2027-01-29": "Balance de enero y decisión de mudanza (plan A febrero / plan B escuela primero).",
  "2027-02-26": "Balance de febrero y gastos del nuevo hogar.",
  "2027-03-31": "Balance del trimestre y decisión de sumar una agente en abril.",
};

export const TIPOS_MOVIMIENTO = [
  "comision_alquiler",
  "comision_venta",
  "fabrica",
  "feria",
  "otro_ingreso",
  "gasto",
] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const TIPO_MOVIMIENTO_LABEL: Record<TipoMovimiento, string> = {
  comision_alquiler: "Comisión de alquiler",
  comision_venta: "Comisión de venta",
  fabrica: "Fábrica",
  feria: "Feria",
  otro_ingreso: "Otro ingreso",
  gasto: "Gasto",
};

export const ESTADOS_MOVIMIENTO = ["proyectado", "reservado", "facturado", "cobrado"] as const;
export type EstadoMovimiento = (typeof ESTADOS_MOVIMIENTO)[number];

export const ESTADO_MOVIMIENTO_LABEL: Record<EstadoMovimiento, string> = {
  proyectado: "Proyectado",
  reservado: "Reservado",
  facturado: "Facturado",
  cobrado: "Cobrado",
};

export const esTipoMovimiento = (v: unknown): v is TipoMovimiento =>
  (TIPOS_MOVIMIENTO as readonly string[]).includes(v as string);
export const esEstadoMovimiento = (v: unknown): v is EstadoMovimiento =>
  (ESTADOS_MOVIMIENTO as readonly string[]).includes(v as string);
export const esGasto = (tipo: string) => tipo === "gasto";

/** Marcas del fondo de mudanza (en pesos). */
export const FONDO_MARCAS = { ajustado: 80000, objetivo: 100000, margen: 120000 } as const;
