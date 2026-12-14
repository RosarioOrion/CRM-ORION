"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ESTADOS_MOVIMIENTO,
  ESTADO_MOVIMIENTO_LABEL,
  TIPOS_MOVIMIENTO,
  TIPO_MOVIMIENTO_LABEL,
  type EstadoMovimiento,
} from "@/lib/plan-fenix";
import {
  borrarMovimiento,
  cambiarEstadoMovimiento,
  crearMovimiento,
  guardarConfigPlan,
  importarReserva,
} from "../actions";

export type MovVista = {
  id: string;
  fecha: string;
  concepto: string;
  tipo: string;
  monto: number;
  moneda: string;
  estado: string;
};
export type ReservasImportar = {
  ventas: { id: string; nombre: string; estado: string }[];
  alquileres: { id: string; nombre: string; estado: string }[];
};

const input =
  "rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-orion-navy dark:border-gray-700 dark:bg-gray-900 dark:text-white";

const fmt = (monto: number, moneda: string) =>
  `${moneda === "USD" ? "USD" : "$"} ${monto.toLocaleString("es-UY")}`;

export function FondoCliente({
  hoy,
  config,
  movimientos,
  reservas,
}: {
  hoy: string;
  config: { saldoInicial: number; porcentajePersonal: number; tipoCambio: number };
  movimientos: MovVista[];
  reservas: ReservasImportar;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [abrirMov, setAbrirMov] = useState(false);
  const [abrirConfig, setAbrirConfig] = useState(false);
  const [estadoMov, accionMov, pendMov] = useActionState(crearMovimiento, {} as { error?: string; ok?: number });
  const [estadoCfg, accionCfg, pendCfg] = useActionState(guardarConfigPlan, {} as { error?: string; ok?: number });
  const hayReservas = reservas.ventas.length + reservas.alquileres.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Reservas para importar */}
      {hayReservas && (
        <div className="rounded-xl border border-orion-gold/40 bg-orion-gold/5 p-4">
          <p className="mb-2 text-sm font-semibold text-orion-navy dark:text-white">
            💡 Reservas para agregar al fondo
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {reservas.alquileres.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">🏠 {r.nombre}</span>
                <button
                  type="button"
                  onClick={() => start(async () => { await importarReserva("alquiler", r.id); router.refresh(); })}
                  className="shrink-0 rounded-lg bg-orion-navy px-3 py-1 text-xs font-semibold text-white"
                >
                  + Reservado
                </button>
              </li>
            ))}
            {reservas.ventas.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">🔑 {r.nombre}</span>
                <button
                  type="button"
                  onClick={() => start(async () => { await importarReserva("venta", r.id); router.refresh(); })}
                  className="shrink-0 rounded-lg bg-orion-navy px-3 py-1 text-xs font-semibold text-white"
                >
                  + Reservado
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-gray-500">
            Calcula tu comisión con tu porcentaje personal ({config.porcentajePersonal}%). Después la editás si hace falta.
          </p>
        </div>
      )}

      {/* Botones */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setAbrirMov((v) => !v)}
          className="rounded-lg bg-orion-navy px-4 py-2 text-sm font-semibold text-white hover:bg-orion-navy-light"
        >
          + Movimiento
        </button>
        <button
          type="button"
          onClick={() => setAbrirConfig((v) => !v)}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-orion-navy hover:border-orion-navy dark:border-gray-600 dark:text-white"
        >
          ⚙️ Saldo inicial y %
        </button>
      </div>

      {/* Form movimiento */}
      {abrirMov && (
        <form action={accionMov} key={estadoMov.ok ?? "m"} className="grid grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-2 dark:border-gray-700 dark:bg-gray-800">
          <input name="concepto" placeholder="Concepto *" required className={`sm:col-span-2 ${input}`} />
          <select name="tipo" defaultValue="comision_alquiler" className={input}>
            {TIPOS_MOVIMIENTO.map((t) => (
              <option key={t} value={t}>{TIPO_MOVIMIENTO_LABEL[t]}</option>
            ))}
          </select>
          <select name="estado" defaultValue="proyectado" className={input}>
            {ESTADOS_MOVIMIENTO.map((e) => (
              <option key={e} value={e}>{ESTADO_MOVIMIENTO_LABEL[e]}</option>
            ))}
          </select>
          <input name="monto" type="number" min="0" step="1" placeholder="Monto *" required className={input} />
          <select name="moneda" defaultValue="UYU" className={input}>
            <option value="UYU">$ (pesos)</option>
            <option value="USD">USD</option>
          </select>
          <label className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            TC
            <input name="tipoCambio" type="number" step="0.01" defaultValue={config.tipoCambio} className={`w-24 ${input}`} />
          </label>
          <input name="fecha" type="date" defaultValue={hoy} className={input} />
          <input name="nota" placeholder="Nota (opcional)" className={`sm:col-span-2 ${input}`} />
          {estadoMov.error && <p className="text-sm text-red-600 sm:col-span-2">{estadoMov.error}</p>}
          <button type="submit" disabled={pendMov} className="rounded-lg bg-orion-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">
            {pendMov ? "Guardando…" : "Guardar movimiento"}
          </button>
        </form>
      )}

      {/* Config */}
      {abrirConfig && (
        <form action={accionCfg} className="grid grid-cols-1 gap-2 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-3 dark:border-gray-700 dark:bg-gray-800">
          <label className="flex flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
            Saldo inicial ($)
            <input name="saldoInicial" type="number" defaultValue={config.saldoInicial} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
            Mi % personal
            <input name="porcentajePersonal" type="number" step="0.1" defaultValue={config.porcentajePersonal} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
            Tipo de cambio
            <input name="tipoCambio" type="number" step="0.01" defaultValue={config.tipoCambio} className={input} />
          </label>
          {estadoCfg.error && <p className="text-sm text-red-600 sm:col-span-3">{estadoCfg.error}</p>}
          <button type="submit" disabled={pendCfg} className="rounded-lg bg-orion-navy px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-3">
            {pendCfg ? "Guardando…" : "Guardar"}
          </button>
        </form>
      )}

      {/* Lista de movimientos */}
      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Movimientos ({movimientos.length})</h2>
        {movimientos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-400 dark:border-gray-600 dark:bg-gray-800">
            Todavía no cargaste movimientos.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
            {movimientos.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-800 dark:text-gray-100">{m.concepto}</p>
                  <p className="text-[11px] text-gray-400">
                    {TIPO_MOVIMIENTO_LABEL[m.tipo as keyof typeof TIPO_MOVIMIENTO_LABEL] ?? m.tipo} · {m.fecha}
                  </p>
                </div>
                <span className={`font-semibold ${m.tipo === "gasto" ? "text-red-600" : "text-orion-navy dark:text-white"}`}>
                  {m.tipo === "gasto" ? "−" : ""}{fmt(m.monto, m.moneda)}
                </span>
                <select
                  value={m.estado}
                  onChange={(e) => start(async () => { await cambiarEstadoMovimiento(m.id, e.target.value); router.refresh(); })}
                  className="rounded border border-gray-300 px-1.5 py-1 text-xs dark:border-gray-600 dark:bg-gray-900"
                >
                  {ESTADOS_MOVIMIENTO.map((e) => (
                    <option key={e} value={e}>{ESTADO_MOVIMIENTO_LABEL[e as EstadoMovimiento]}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => { if (window.confirm("¿Borrar este movimiento?")) start(async () => { await borrarMovimiento(m.id); router.refresh(); }); }}
                  className="text-xs text-gray-400 hover:text-red-600"
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
