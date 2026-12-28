"use client";

import { useState, useTransition } from "react";
import { fechasContrato, fechaTexto, leerFecha, MESES_CONTRATO } from "@/lib/contrato-alquiler";
import { borrarAvisoContrato, guardarAvisoContrato } from "./contrato-actions";

/** Ficha de una propiedad alquilada o cerrada: cuándo avisar que vence el contrato. */
export function AvisoContrato({
  propiedadId,
  hoy,
  aviso,
}: {
  propiedadId: string;
  /** Hoy en Uruguay, "aaaa-mm-dd". */
  hoy: string;
  aviso: { fecha: string; notas: string | null } | null;
}) {
  const [abierto, setAbierto] = useState(false);
  const [inicio, setInicio] = useState(hoy);
  const [meses, setMeses] = useState(String(MESES_CONTRATO));
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  const desde = leerFecha(inicio);
  const n = Number(meses);
  const previa = desde && n >= 3 && n <= 120 ? fechasContrato(desde, n) : null;
  const campo =
    "rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 outline-none focus:border-orion-navy dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100";

  function correr(f: () => Promise<{ error?: string }>) {
    setError(null);
    start(async () => {
      const r = await f();
      if (r.error) setError(r.error);
      else setAbierto(false);
    });
  }

  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">🔑 Vencimiento del alquiler</p>
          {aviso ? (
            <>
              <p>
                Orion te avisa el <b>{aviso.fecha}</b> para hablar con el dueño.
              </p>
              {aviso.notas && <p className="text-xs opacity-80">{aviso.notas}</p>}
            </>
          ) : (
            <p>Agendá un aviso 2 meses antes de que venza el contrato.</p>
          )}
        </div>
        {!abierto && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAbierto(true)}
              className="rounded-lg bg-orion-navy px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              {aviso ? "Cambiar fechas" : "Agendar aviso"}
            </button>
            {aviso && (
              <button
                type="button"
                disabled={pendiente}
                onClick={() => correr(() => borrarAvisoContrato(propiedadId))}
                className="text-xs font-semibold hover:underline disabled:opacity-60"
              >
                Quitar
              </button>
            )}
          </div>
        )}
      </div>
      {abierto && (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs">
            Inicio del contrato
            <input
              type="date"
              name="inicioContrato"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className={campo}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Duración (meses)
            <input
              type="number"
              name="mesesContrato"
              min={3}
              max={120}
              value={meses}
              onChange={(e) => setMeses(e.target.value)}
              className={`${campo} w-24`}
            />
          </label>
          <button
            type="button"
            disabled={pendiente || !previa}
            onClick={() => correr(() => guardarAvisoContrato(propiedadId, inicio, n))}
            className="rounded-lg bg-orion-navy px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {pendiente ? "Guardando…" : "Guardar aviso"}
          </button>
          <button type="button" onClick={() => setAbierto(false)} className="py-2 text-xs font-semibold hover:underline">
            Cancelar
          </button>
          {previa && (
            <p className="w-full text-xs">
              Vence el {fechaTexto(previa.vence)}. Aviso: {fechaTexto(previa.aviso)}.
            </p>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
