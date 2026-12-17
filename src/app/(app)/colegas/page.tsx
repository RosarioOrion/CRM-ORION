import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { busquedas, contactos, propiedadesColegas, usuarios } from "@/db/schema";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { diasDesde, DIAS_VIGENCIA_COLEGA, nombreColega, pideConfirmar } from "@/lib/colegas";
import { evaluarMatch } from "@/lib/coincidencias";
import { numeroWhatsApp } from "@/lib/seguimientos";
import { AccionesColega, NuevaPropiedadColega } from "./acciones-colega";

// Propiedades de colegas: lo que en el portal parecía de dueño y era de un
// agente o inmobiliaria. Las que comparten entran en Coincidencias.

const PESTANAS = [
  { clave: "comparten", label: "🤝 Comparten" },
  { clave: "confirmar", label: "⏰ Para confirmar" },
  { clave: "no", label: "🚫 No comparten" },
  { clave: "baja", label: "Dadas de baja" },
] as const;
type Pestana = (typeof PESTANAS)[number]["clave"];

const fecha = (d: Date) =>
  d.toLocaleDateString("es-UY", { timeZone: "America/Montevideo", day: "2-digit", month: "2-digit", year: "numeric" });

export default async function ColegasPage({ searchParams }: { searchParams: Promise<{ ver?: string; q?: string }> }) {
  const sesion = await obtenerSesion();
  const { ver, q } = await searchParams;

  let filas: (typeof propiedadesColegas.$inferSelect & { agente: string })[] = [];
  try {
    filas = (
      await db
        .select({ p: propiedadesColegas, agente: usuarios.nombre })
        .from(propiedadesColegas)
        .innerJoin(usuarios, eq(propiedadesColegas.agenteId, usuarios.id))
        .orderBy(desc(propiedadesColegas.creadoEn))
    ).map((r) => ({ ...r.p, agente: r.agente }));
  } catch {
    filas = []; // tabla todavía no creada
  }

  const ahora = new Date();
  const grupo = (f: (typeof filas)[number]): Pestana =>
    !f.comparte ? "no" : !f.activa ? "baja" : pideConfirmar(f.confirmadaEn, ahora) ? "confirmar" : "comparten";

  const conteo = Object.fromEntries(PESTANAS.map((p) => [p.clave, filas.filter((f) => grupo(f) === p.clave).length])) as Record<
    Pestana,
    number
  >;
  const actual: Pestana =
    PESTANAS.find((p) => p.clave === ver)?.clave ?? (conteo.confirmar > 0 && !ver ? "confirmar" : "comparten");

  const busqueda = (q ?? "").trim().toLowerCase();
  const visibles = filas
    .filter((f) => grupo(f) === actual)
    .filter(
      (f) =>
        !busqueda ||
        [f.titulo, f.colega, f.inmobiliaria, f.zona, f.tipo, f.telefono].some((x) => (x ?? "").toLowerCase().includes(busqueda))
    );

  // Búsquedas activas propias, para mostrar cuántas encajan con cada ficha.
  const misBusquedas = await db
    .select({
      id: busquedas.id,
      operacion: busquedas.operacion,
      tipo: busquedas.tipo,
      zona: busquedas.zona,
      precioMin: busquedas.precioMin,
      precioMax: busquedas.precioMax,
      moneda: busquedas.moneda,
    })
    .from(busquedas)
    .innerJoin(contactos, eq(busquedas.contactoId, contactos.id))
    .where(and(eq(contactos.agenteId, sesion!.userId), eq(busquedas.activa, true)));

  const encajan = (f: (typeof filas)[number]) =>
    f.zona
      ? misBusquedas.filter(
          (b) =>
            evaluarMatch({ ...f, codigo: "", zona: f.zona ?? "" }, b).matchea
        ).length
      : 0;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-orion-navy dark:text-white">Propiedades de colegas</h1>
          <p className="max-w-2xl text-sm text-gray-500 dark:text-gray-400">
            Avisos que eran de otro agente o inmobiliaria. Las que <b>comparten</b> se cruzan solas con las búsquedas en{" "}
            <Link href="/coincidencias" className="underline">
              Coincidencias
            </Link>
            . Cada {DIAS_VIGENCIA_COLEGA} días Orion te pide confirmar si siguen disponibles.
          </p>
        </div>
        <NuevaPropiedadColega />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PESTANAS.map((p) => (
          <Link
            key={p.clave}
            href={`/colegas?ver=${p.clave}`}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              actual === p.clave
                ? "bg-orion-navy text-white"
                : "bg-white text-gray-600 ring-1 ring-gray-200 hover:ring-orion-navy dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700"
            }`}
          >
            {p.label} ({conteo[p.clave]})
          </Link>
        ))}
        <form className="ml-auto" action="/colegas">
          <input type="hidden" name="ver" value={actual} />
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Buscar colega, barrio, título…"
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs dark:border-gray-600 dark:bg-gray-900 dark:text-white"
          />
        </form>
      </div>

      {actual === "confirmar" && visibles.length > 0 && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          Pasaron más de {DIAS_VIGENCIA_COLEGA} días: preguntale al colega si sigue disponible y marcalo. Mientras tanto siguen
          apareciendo en Coincidencias con el aviso “confirmar”.
        </p>
      )}

      {visibles.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-200 bg-white p-6 text-center text-sm text-gray-400 dark:border-gray-700 dark:bg-gray-800">
          {actual === "comparten"
            ? "Todavía no hay propiedades de colegas. Se cargan desde una captación con “🤝 Es colega” o con “+ Propiedad de colega”."
            : "Nada por acá."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((f) => {
            const wa = numeroWhatsApp(f.telefono);
            const n = f.comparte && f.activa ? encajan(f) : 0;
            const puede = f.agenteId === sesion!.userId || esCEO(sesion!.rol);
            return (
              <div
                key={f.id}
                className="flex flex-col gap-1.5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      f.operacion === "VENTA"
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                    }`}
                  >
                    {f.operacion === "VENTA" ? "Venta" : "Alquiler"}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      f.comparte
                        ? "bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300"
                        : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                    }`}
                  >
                    {f.comparte ? `Comparte${f.honorarios ? ` · ${f.honorarios}` : ""}` : "No comparte"}
                  </span>
                  <span className="text-xs text-gray-400">{f.tipo}</span>
                </div>
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{f.titulo}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {[
                    f.zona,
                    f.direccion,
                    f.precio != null ? `${f.moneda === "UYU" ? "$" : "USD"} ${f.precio.toLocaleString("es-UY")}` : null,
                    f.dormitorios != null ? `${f.dormitorios} dorm.` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sin tipo/barrio: completalo para que entre en Coincidencias"}
                </p>
                <p className="text-xs font-medium text-orion-navy dark:text-orion-gold">
                  👤 {nombreColega(f.colega, f.inmobiliaria)}
                  {f.telefono ? ` · ${f.telefono}` : ""}
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {f.telefono && (
                    <a href={`tel:${f.telefono}`} className="text-orion-navy underline dark:text-orion-gold">
                      📞 Llamar
                    </a>
                  )}
                  {wa && (
                    <a
                      href={`https://wa.me/${wa}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 underline dark:text-emerald-400"
                    >
                      💬 WhatsApp
                    </a>
                  )}
                  {f.link && (
                    <a href={f.link} target="_blank" rel="noreferrer" className="text-orion-navy underline dark:text-orion-gold">
                      🔗 Ver aviso
                    </a>
                  )}
                </div>
                {n > 0 && (
                  <Link
                    href="/coincidencias"
                    className="self-start rounded-full bg-orion-gold/20 px-2 py-0.5 text-[11px] font-semibold text-orion-navy hover:underline dark:text-orion-gold"
                  >
                    🎯 Encaja con {n} búsqueda{n === 1 ? "" : "s"} tuya{n === 1 ? "" : "s"}
                  </Link>
                )}
                {f.notas && (
                  <details className="text-[11px] text-gray-500 dark:text-gray-400">
                    <summary className="cursor-pointer">Notas e historial</summary>
                    <p className="mt-1 whitespace-pre-line">{f.notas}</p>
                  </details>
                )}
                <p className="text-[11px] text-gray-400">
                  Cargó {f.agente} el {fecha(f.creadoEn)}
                  {f.comparte && f.activa ? ` · confirmada hace ${diasDesde(f.confirmadaEn, ahora)} días` : ""}
                </p>
                {puede && (
                  <AccionesColega
                    p={{
                      id: f.id,
                      colega: f.colega,
                      inmobiliaria: f.inmobiliaria ?? "",
                      telefono: f.telefono ?? "",
                      comparte: f.comparte,
                      honorarios: f.honorarios ?? "",
                      titulo: f.titulo,
                      operacion: f.operacion,
                      tipo: f.tipo,
                      zona: f.zona ?? "",
                      direccion: f.direccion ?? "",
                      precio: f.precio != null ? String(f.precio) : "",
                      moneda: f.moneda,
                      dormitorios: f.dormitorios != null ? String(f.dormitorios) : "",
                      banos: f.banos != null ? String(f.banos) : "",
                      link: f.link ?? "",
                      notas: f.notas ?? "",
                    }}
                    activa={f.activa}
                    pideConfirmar={f.comparte && f.activa && pideConfirmar(f.confirmadaEn, ahora)}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
