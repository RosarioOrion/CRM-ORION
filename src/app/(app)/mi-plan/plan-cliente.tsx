"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Indicador, TareaPlan } from "@/lib/plan-fenix";
import { guardarCheck } from "./actions";

export type CheckGuardado = { idTarea: string; hecho: boolean; cantidad: number | null; nota: string | null };

type Estado = { hecho: boolean; ajuste: number };

export function PlanCliente({
  fecha,
  tareas,
  checks,
  auto,
}: {
  fecha: string;
  tareas: TareaPlan[];
  checks: CheckGuardado[];
  /** Conteo automático del día por indicador. */
  auto: Partial<Record<Indicador, number>>;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const inicial: Record<string, Estado> = {};
  for (const t of tareas) {
    const c = checks.find((x) => x.idTarea === t.id);
    inicial[t.id] = { hecho: c?.hecho ?? false, ajuste: c?.cantidad ?? 0 };
  }
  const [estado, setEstado] = useState<Record<string, Estado>>(inicial);

  const autoDe = (t: TareaPlan) => (t.indicador ? auto[t.indicador] ?? 0 : 0);
  const logradoDe = (t: TareaPlan) => autoDe(t) + (estado[t.id]?.ajuste ?? 0);
  const hechoDe = (t: TareaPlan) =>
    estado[t.id]?.hecho || (t.meta != null && logradoDe(t) >= t.meta);

  function guardar(idTarea: string, cambio: Partial<Estado>) {
    const nuevo = { ...estado[idTarea], ...cambio };
    setEstado((e) => ({ ...e, [idTarea]: nuevo }));
    start(async () => {
      await guardarCheck({ fecha, idTarea, hecho: nuevo.hecho, cantidad: nuevo.ajuste });
      router.refresh();
    });
  }

  const hechas = tareas.filter((t) => hechoDe(t)).length;
  const pct = tareas.length ? Math.round((hechas / tareas.length) * 100) : 0;

  return (
    <div>
      {/* Barra de avance del día */}
      <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="font-semibold text-orion-navy dark:text-white">Avance del día</span>
          <span className="text-gray-500 dark:text-gray-400">
            {hechas} de {tareas.length} · {pct}%
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
          <div className="h-full rounded-full bg-orion-gold transition-all" style={{ width: `${pct}%` }} />
        </div>
        {pct === 100 && <p className="mt-2 text-sm font-semibold text-emerald-600">🎉 ¡Día completo! Bien ahí.</p>}
      </div>

      <ul className="flex flex-col gap-2">
        {tareas.map((t) => {
          const hecho = hechoDe(t);
          const autoN = autoDe(t);
          const ajuste = estado[t.id]?.ajuste ?? 0;
          const logrado = autoN + ajuste;
          return (
            <li
              key={t.id}
              className={`rounded-xl border p-3 transition ${
                hecho
                  ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-900/20"
                  : "border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={hecho}
                  onChange={(ev) => guardar(t.id, { hecho: ev.target.checked })}
                  className="mt-1 h-5 w-5 flex-shrink-0 accent-orion-navy"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="rounded bg-orion-navy/10 px-1.5 py-0.5 text-[11px] font-semibold text-orion-navy dark:bg-white/10 dark:text-orion-gold">
                      {t.hora}
                    </span>
                    <span
                      className={`text-sm font-medium ${hecho ? "text-gray-400 line-through" : "text-gray-800 dark:text-gray-100"}`}
                    >
                      {t.texto}
                    </span>
                  </div>

                  {t.meta != null && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-orion-navy dark:text-white">
                        {logrado}/{t.meta}
                      </span>
                      {t.indicador && autoN > 0 && (
                        <span className="text-xs text-gray-400">
                          (auto {autoN}
                          {ajuste ? ` + ${ajuste}` : ""})
                        </span>
                      )}
                      <span className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => guardar(t.id, { ajuste: ajuste - 1 })}
                          className="h-7 w-7 rounded-full border border-gray-300 text-sm font-bold text-gray-600 hover:border-orion-navy dark:border-gray-600 dark:text-gray-300"
                          aria-label="Restar uno"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => guardar(t.id, { ajuste: ajuste + 1 })}
                          className="h-7 w-7 rounded-full border border-gray-300 text-sm font-bold text-gray-600 hover:border-orion-navy dark:border-gray-600 dark:text-gray-300"
                          aria-label="Sumar uno"
                        >
                          +
                        </button>
                      </span>
                    </div>
                  )}
                  {t.meta != null && t.indicador && (
                    <p className="mt-1 text-[11px] text-gray-400">
                      Se cuenta solo desde Orion. Con + y − sumá lo que hiciste y todavía no cargaste.
                    </p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
