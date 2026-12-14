import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { ahoraUY } from "@/lib/calendario";
import { FONDO_MARCAS } from "@/lib/plan-fenix";
import {
  listarMovimientos,
  obtenerConfig,
  resumenFondo,
  resumenMesDinero,
  reservasSinImportar,
} from "@/lib/plan-fenix-dinero";
import { FondoCliente } from "./fondo-cliente";

export const dynamic = "force-dynamic";

const pesos = (n: number) => `$ ${n.toLocaleString("es-UY")}`;

function hoyISO(): string {
  const n = ahoraUY();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export default async function FondoPage() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  if (!esCEO(sesion.rol)) redirect("/dashboard");

  const hoy = hoyISO();
  const mes = hoy.slice(0, 7);
  const [config, fondo, mesDin, movs, reservas] = await Promise.all([
    obtenerConfig(sesion.userId),
    resumenFondo(sesion.userId),
    resumenMesDinero(sesion.userId, mes),
    listarMovimientos(sesion.userId),
    reservasSinImportar(sesion.userId),
  ]);

  const pct = Math.max(0, Math.min(100, Math.round((fondo.fondo / FONDO_MARCAS.margen) * 100)));
  const marca = (v: number) => (v / FONDO_MARCAS.margen) * 100;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-1 flex items-center gap-2">
        <h1 className="text-2xl font-bold text-orion-navy dark:text-white">🏦 Fondo de mudanza</h1>
        <Link href="/mi-plan" className="ml-auto text-xs font-semibold text-orion-navy underline dark:text-orion-gold">
          ← Volver al día
        </Link>
      </div>

      <p className="mb-4 rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
        Este fondo es <strong>solo para la mudanza</strong>: lo que vas apartando y los gastos propios de mudarte. Tus
        gastos del día a día (celular, comida, etc.) van en <strong>Mis finanzas 💰</strong>, que es tu planilla
        completa y es aparte de acá.
      </p>

      {/* Fondo con barra y 3 marcas */}
      <div className="mb-4 rounded-xl bg-orion-navy p-5 text-white">
        <p className="text-sm text-white/70">Fondo acumulado</p>
        <p className="mt-1 text-3xl font-bold">{pesos(fondo.fondo)}</p>
        <div className="relative mt-5 h-3 rounded-full bg-white/15">
          <div className="h-full rounded-full bg-orion-gold transition-all" style={{ width: `${pct}%` }} />
          {([["ajustado", FONDO_MARCAS.ajustado], ["objetivo", FONDO_MARCAS.objetivo], ["margen", FONDO_MARCAS.margen]] as const).map(
            ([k, v]) => (
              <span key={k} className="absolute top-0 h-3 w-px bg-white/50" style={{ left: `${marca(v)}%` }} />
            )
          )}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-white/60">
          <span>$80.000 ajustado</span>
          <span>$100.000 objetivo</span>
          <span>$120.000 margen</span>
        </div>
        <p className="mt-3 text-xs text-white/70">
          Saldo inicial {pesos(fondo.saldoInicial)} + cobrado {pesos(fondo.ingresosCobrados)} − gastos {pesos(fondo.gastos)}
        </p>
      </div>

      {/* En camino */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-gray-700 dark:bg-gray-800">
          <p className="text-[11px] uppercase tracking-wide text-gray-400">En camino · reservado</p>
          <p className="mt-1 text-lg font-bold text-amber-600">{pesos(fondo.reservado)}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-center dark:border-gray-700 dark:bg-gray-800">
          <p className="text-[11px] uppercase tracking-wide text-gray-400">En camino · facturado</p>
          <p className="mt-1 text-lg font-bold text-sky-600">{pesos(fondo.facturado)}</p>
        </div>
      </div>
      <p className="mb-4 -mt-2 text-[11px] text-gray-400">Lo reservado y facturado todavía no suma al fondo; se cuenta al cobrar.</p>

      {/* Resumen del mes */}
      <div className="mb-5 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        <h2 className="mb-2 text-sm font-bold text-orion-navy dark:text-white">Resumen de {MESES[Number(mes.slice(5)) - 1]}</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[11px] text-gray-400">Cobrado</p>
            <p className="font-bold text-emerald-600">{pesos(mesDin.cobrado)}</p>
          </div>
          <div>
            <p className="text-[11px] text-gray-400">Gastos</p>
            <p className="font-bold text-red-600">{pesos(mesDin.gastos)}</p>
          </div>
          <div>
            <p className="text-[11px] text-gray-400">Cierres cobrados</p>
            <p className="font-bold text-orion-navy dark:text-white">{mesDin.cierres}</p>
          </div>
        </div>
      </div>

      <FondoCliente
        hoy={hoy}
        config={config}
        movimientos={movs.map((m) => ({
          id: m.id,
          fecha: m.fecha,
          concepto: m.concepto,
          tipo: m.tipo,
          monto: m.monto,
          moneda: m.moneda,
          estado: m.estado,
        }))}
        reservas={{
          ventas: reservas.ventas.map((v) => ({ id: v.id, nombre: v.nombre, estado: v.estado })),
          alquileres: reservas.alquileres.map((a) => ({ id: a.id, nombre: a.nombre, estado: a.estado })),
        }}
      />
    </div>
  );
}
