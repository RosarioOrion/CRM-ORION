import ExcelJS from "exceljs";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  comisiones,
  contactos,
  propiedades,
  reservasAlquiler,
  reservasVenta,
  tasaciones,
  usuarios,
} from "@/db/schema";

// Respaldo de los datos de Orion en un Excel (una pestaña por cosa), solo
// para la CEO. Pensado para que Rosario guarde una copia en su compu: si
// algo pasa con Railway, no se pierde nada. No incluye las fotos (pesan
// mucho) ni las contraseñas.

const ROL_LABEL: Record<string, string> = {
  CEO: "CEO",
  ADMINISTRADOR: "Administrador",
  TEAM_LEADER: "Líder",
  AGENTE: "Agente",
};

/** Fecha en hora de Uruguay como "dd/mm/aaaa" (vacío si no hay). */
function fecha(d: Date | null | undefined): string {
  if (!d) return "";
  const uy = new Date(d.getTime() - 3 * 3600 * 1000);
  const dd = String(uy.getUTCDate()).padStart(2, "0");
  const mm = String(uy.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${uy.getUTCFullYear()}`;
}

const siNo = (v: boolean | null | undefined) => (v ? "Sí" : "No");

export async function generarRespaldo(): Promise<Buffer> {
  const [
    us,
    cs,
    props,
    rv,
    ra,
    coms,
    tas,
  ] = await Promise.all([
    db.select().from(usuarios),
    db.select().from(contactos),
    // Sin la columna de fotos (pesa); se cuenta aparte.
    db
      .select({
        id: propiedades.id,
        codigo: propiedades.codigo,
        titulo: propiedades.titulo,
        operacion: propiedades.operacion,
        tipo: propiedades.tipo,
        zona: propiedades.zona,
        direccion: propiedades.direccion,
        departamento: propiedades.departamento,
        precio: propiedades.precio,
        moneda: propiedades.moneda,
        m2Cubiertos: propiedades.m2Cubiertos,
        m2Privados: propiedades.m2Privados,
        m2Terreno: propiedades.m2Terreno,
        dormitorios: propiedades.dormitorios,
        banos: propiedades.banos,
        estado: propiedades.estado,
        publicadaWeb: propiedades.publicadaWeb,
        duenoId: propiedades.duenoId,
        agenteId: propiedades.agenteId,
        creadoEn: propiedades.creadoEn,
        fotos: sql<number>`coalesce(jsonb_array_length(${propiedades.fotos}), 0)`,
      })
      .from(propiedades),
    db.select().from(reservasVenta),
    db.select().from(reservasAlquiler),
    db.select().from(comisiones),
    db.select().from(tasaciones),
  ]);

  const nombreUsuario = new Map(us.map((u) => [u.id, u.nombre]));
  const nombreContacto = new Map(cs.map((c) => [c.id, c.nombre]));
  const nombreReservaV = new Map(rv.map((r) => [r.id, r.nombrePropiedad]));
  const nombreReservaA = new Map(ra.map((r) => [r.id, r.nombrePropiedad]));
  const agente = (id: string | null) => (id ? nombreUsuario.get(id) ?? "" : "");

  const wb = new ExcelJS.Workbook();
  wb.creator = "Orion Propiedades";
  wb.created = new Date();

  // Crea una pestaña con encabezado en negrita y anchos cómodos.
  function hoja(nombre: string, columnas: { header: string; key: string; width?: number }[], filas: Record<string, unknown>[]) {
    const ws = wb.addWorksheet(nombre, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = columnas.map((c) => ({ header: c.header, key: c.key, width: c.width ?? 18 }));
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1F3A" } };
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    filas.forEach((f) => ws.addRow(f));
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columnas.length } };
  }

  // Portada con fecha y totales (primera pestaña).
  const portada = wb.addWorksheet("Respaldo", { properties: { tabColor: { argb: "FFC9A24A" } } });
  portada.getColumn(1).width = 30;
  portada.getColumn(2).width = 16;
  portada.addRow(["Respaldo de Orion Propiedades"]).font = { bold: true, size: 14 };
  portada.addRow(["Generado el", fecha(new Date())]);
  portada.addRow([]);
  portada.addRow(["Contenido", "Cantidad"]).font = { bold: true };
  for (const [n, c] of [
    ["Contactos", cs.length],
    ["Propiedades", props.length],
    ["Reservas de venta", rv.length],
    ["Reservas de alquiler", ra.length],
    ["Comisiones", coms.length],
    ["Tasaciones", tas.length],
    ["Equipo", us.length],
  ] as const) {
    portada.addRow([n, c]);
  }
  portada.addRow([]);
  portada.addRow(["No incluye las fotos ni las contraseñas."]);

  hoja(
    "Contactos",
    [
      { header: "Nombre", key: "nombre", width: 28 },
      { header: "Teléfono", key: "telefono", width: 16 },
      { header: "Email", key: "email", width: 26 },
      { header: "Categoría", key: "categoria", width: 14 },
      { header: "Roles", key: "roles", width: 22 },
      { header: "Origen", key: "origen", width: 16 },
      { header: "Agente", key: "ag", width: 20 },
      { header: "Archivado", key: "arch", width: 10 },
      { header: "Notas", key: "notas", width: 40 },
      { header: "Creado", key: "creado", width: 12 },
    ],
    cs.map((c) => ({
      nombre: c.nombre,
      telefono: c.telefono ?? "",
      email: c.email ?? "",
      categoria: c.categoria ?? "",
      roles: Array.isArray(c.roles) ? (c.roles as string[]).join(", ") : "",
      origen: c.origen ?? "",
      ag: agente(c.agenteId),
      arch: siNo(c.archivado),
      notas: c.notas ?? "",
      creado: fecha(c.creadoEn),
    }))
  );

  hoja(
    "Propiedades",
    [
      { header: "Código", key: "codigo", width: 10 },
      { header: "Título", key: "titulo", width: 34 },
      { header: "Operación", key: "op", width: 11 },
      { header: "Tipo", key: "tipo", width: 14 },
      { header: "Zona", key: "zona", width: 16 },
      { header: "Dirección", key: "dir", width: 24 },
      { header: "Departamento", key: "depto", width: 14 },
      { header: "Precio", key: "precio", width: 12 },
      { header: "Moneda", key: "moneda", width: 8 },
      { header: "Dorm.", key: "dorm", width: 7 },
      { header: "Baños", key: "banos", width: 7 },
      { header: "m² cub.", key: "m2c", width: 8 },
      { header: "m² priv.", key: "m2p", width: 8 },
      { header: "m² terreno", key: "m2t", width: 10 },
      { header: "Estado", key: "estado", width: 12 },
      { header: "Dueño", key: "dueno", width: 24 },
      { header: "Agente", key: "ag", width: 20 },
      { header: "En web", key: "web", width: 8 },
      { header: "Fotos", key: "fotos", width: 7 },
      { header: "Creado", key: "creado", width: 12 },
    ],
    props.map((p) => ({
      codigo: p.codigo,
      titulo: p.titulo,
      op: p.operacion,
      tipo: p.tipo,
      zona: p.zona,
      dir: p.direccion ?? "",
      depto: p.departamento ?? "",
      precio: p.precio ?? "",
      moneda: p.moneda ?? "",
      dorm: p.dormitorios ?? "",
      banos: p.banos ?? "",
      m2c: p.m2Cubiertos ?? "",
      m2p: p.m2Privados ?? "",
      m2t: p.m2Terreno ?? "",
      estado: p.estado,
      dueno: nombreContacto.get(p.duenoId ?? "") ?? "",
      ag: agente(p.agenteId),
      web: siNo(p.publicadaWeb),
      fotos: Number(p.fotos) || 0,
      creado: fecha(p.creadoEn),
    }))
  );

  hoja(
    "Reservas venta",
    [
      { header: "Propiedad", key: "prop", width: 30 },
      { header: "Estado", key: "estado", width: 12 },
      { header: "Vendedor", key: "vend", width: 22 },
      { header: "Comprador", key: "comp", width: 22 },
      { header: "Precio cierre USD", key: "precio", width: 15 },
      { header: "Com. vendedor", key: "cv", width: 13 },
      { header: "Com. comprador", key: "cc", width: 13 },
      { header: "Reparto", key: "reparto", width: 16 },
      { header: "Agente", key: "ag", width: 20 },
      { header: "Reserva", key: "fr", width: 12 },
      { header: "Boleto", key: "fb", width: 12 },
      { header: "Escritura", key: "fe", width: 12 },
    ],
    rv.map((r) => ({
      prop: r.nombrePropiedad,
      estado: r.estado,
      vend: r.vendedorNombre ?? "",
      comp: r.compradorNombre ?? "",
      precio: r.precioCierre ?? "",
      cv: r.comisionVendedor ?? "",
      cc: r.comisionComprador ?? "",
      reparto: r.tipoComision ?? "",
      ag: agente(r.agenteId),
      fr: fecha(r.fechaReserva),
      fb: fecha(r.fechaBoleto),
      fe: fecha(r.fechaEscritura),
    }))
  );

  hoja(
    "Reservas alquiler",
    [
      { header: "Propiedad", key: "prop", width: 30 },
      { header: "Estado", key: "estado", width: 12 },
      { header: "Propietario", key: "propio", width: 22 },
      { header: "Inquilino", key: "inq", width: 22 },
      { header: "Precio mensual", key: "precio", width: 13 },
      { header: "Moneda", key: "moneda", width: 8 },
      { header: "Meses", key: "meses", width: 7 },
      { header: "Comisión total USD", key: "com", width: 16 },
      { header: "Reparto", key: "reparto", width: 16 },
      { header: "Agente", key: "ag", width: 20 },
      { header: "Reserva", key: "fr", width: 12 },
      { header: "Firma", key: "ff", width: 12 },
    ],
    ra.map((r) => ({
      prop: r.nombrePropiedad,
      estado: r.estado,
      propio: r.propietarioNombre ?? "",
      inq: r.inquilinoNombre ?? "",
      precio: r.precioMensual ?? "",
      moneda: r.moneda ?? "",
      meses: r.duracionMeses ?? "",
      com: r.comisionTotalUsd ?? "",
      reparto: r.tipoComision ?? "",
      ag: agente(r.agenteId),
      fr: fecha(r.fechaReserva),
      ff: fecha(r.fechaFirma),
    }))
  );

  hoja(
    "Comisiones",
    [
      { header: "Operación", key: "op", width: 11 },
      { header: "Propiedad", key: "prop", width: 30 },
      { header: "Beneficiario", key: "benef", width: 22 },
      { header: "Concepto", key: "concepto", width: 40 },
      { header: "%", key: "pct", width: 8 },
      { header: "Monto USD", key: "monto", width: 12 },
      { header: "Pagada", key: "pagada", width: 9 },
      { header: "Fecha pago", key: "fp", width: 12 },
      { header: "Creada", key: "creada", width: 12 },
    ],
    coms.map((c) => ({
      op: c.tipoOperacion === "VENTA" ? "Venta" : "Alquiler",
      prop:
        (c.reservaVentaId ? nombreReservaV.get(c.reservaVentaId) : null) ??
        (c.reservaAlquilerId ? nombreReservaA.get(c.reservaAlquilerId) : null) ??
        "",
      benef: c.beneficiarioId ? nombreUsuario.get(c.beneficiarioId) ?? "" : "🏢 Empresa",
      concepto: c.concepto,
      pct: c.porcentaje,
      monto: c.monto,
      pagada: siNo(c.pagada),
      fp: fecha(c.fechaPago),
      creada: fecha(c.creadoEn),
    }))
  );

  hoja(
    "Tasaciones",
    [
      { header: "Tipo", key: "tipo", width: 14 },
      { header: "Dirección", key: "dir", width: 28 },
      { header: "Zona", key: "zona", width: 16 },
      { header: "m²", key: "m2", width: 8 },
      { header: "Valor estimado USD", key: "valor", width: 16 },
      { header: "Agente", key: "ag", width: 20 },
      { header: "Creada", key: "creada", width: 12 },
    ],
    tas.map((t) => ({
      tipo: t.tipo ?? "",
      dir: t.direccion ?? "",
      zona: t.zona ?? "",
      m2: t.m2 ?? "",
      valor: t.valorEstimado ?? "",
      ag: agente(t.agenteId),
      creada: fecha(t.creadoEn),
    }))
  );

  hoja(
    "Equipo",
    [
      { header: "Nombre", key: "nombre", width: 24 },
      { header: "Email", key: "email", width: 26 },
      { header: "Teléfono", key: "tel", width: 16 },
      { header: "Rol", key: "rol", width: 14 },
      { header: "Responsable", key: "resp", width: 24 },
      { header: "Activo", key: "activo", width: 8 },
    ],
    us.map((u) => ({
      nombre: u.nombre,
      email: u.email,
      tel: u.telefono ?? "",
      rol: ROL_LABEL[u.rol] ?? u.rol,
      resp: agente(u.teamLeaderId),
      activo: siNo(u.activo),
    }))
  );

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/** Nombre del archivo: orion-respaldo-aaaa-mm-dd.xlsx */
export function nombreArchivoRespaldo(ahora: Date = new Date()): string {
  const uy = new Date(ahora.getTime() - 3 * 3600 * 1000);
  const f = `${uy.getUTCFullYear()}-${String(uy.getUTCMonth() + 1).padStart(2, "0")}-${String(uy.getUTCDate()).padStart(2, "0")}`;
  return `orion-respaldo-${f}.xlsx`;
}
