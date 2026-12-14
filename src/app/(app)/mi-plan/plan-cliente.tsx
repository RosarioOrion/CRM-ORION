"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TareaPlan } from "@/lib/plan-fenix";
import { guardarCheck } from "./actions";

export type CheckGuardado = { idTarea: string; hecho: boolean; cantidad: number | null; nota: string | null };

type Estado = { hecho: boolean; cantidad: number | null; nota: string | null };

export function PlanCliente({
  fecha,
  tareas,
  checks,
}: {
  fecha: string;
  tareas: TareaPlan[];
  checks: CheckGuardado[];
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const inicial: Record<string, Estado> = {};
  for (const t of tareas) {
    const c = checks.find((x) => x.idTarea === t.id);
    inicial[t.id] = { hecho: c?.hecho ?? false, cantidad: c?.cantidad ?? null, nota: c?.nota ?? null };
  }
  const [estado, setEstado] = useState<Record<string, Estado>>(inicial);

  function guardar(idTarea: string, cambio: Partial<Estado>) {
    const nuevo = { ...estado[idTarea], ...cambio };
    setEstado((e) => ({ ...e, [idTarea]: nuevo }));
    start(async () => {
      await guardarCheck({ fecha, idTarea, hecho: nuevo.hecho, cantidad: nuevo.cantidad, nota: nuevo.nota });
      router.refresh();
    });
  }

  const hechas = tareas.filter((t) => estado[t.id]?.hecho).length;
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
          <div
            className="h-full rounded-full bg-orion-gold transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        {pct === 100 && <p className="mt-2 text-sm font-semibold text-emerald-600">🎉 ¡Día completo! Bien ahí.</p>}
      </div>

      <ul className="flex flex-col gap-2">
        {tareas.map((t) => {
          const e = estado[t.id];
          return (
            <li
              key={t.id}
              className={`rounded-xl border p-3 transition ${
                e.hecho
                  ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-900/20"
                  : "border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
              }`}
            >
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={e.hecho}
                  onChange={(ev) => guardar(t.id, { hecho: ev.target.checked })}
                  className="mt-1 h-5 w-5 flex-shrink-0 accent-orion-navy"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="rounded bg-orion-navy/10 px-1.5 py-0.5 text-[11px] font-semibold text-orion-navy dark:bg-white/10 dark:text-orion-gold">
                      {t.hora}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        e.hecho ? "text-gray-400 line-through" : "text-gray-800 dark:text-gray-100"
                      }`}
                    >
                      {t.texto}
                    </span>
                  </span>

                  {t.meta != null && (
                    <span className="mt-2 flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                      Logrado:
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={e.cantidad ?? ""}
                        placeholder="0"
                        onChange={(ev) =>
                          setEstado((st) => ({
                            ...st,
                            [t.id]: { ...st[t.id], cantidad: ev.target.value === "" ? null : Number(ev.target.value) },
                          }))
                        }
                        onBlur={() => guardar(t.id, { cantidad: e.cantidad })}
                        className="w-16 rounded border border-gray-300 px-2 py-1 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
                      />
                      <span className="font-semibold">/ {t.meta}</span>
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
