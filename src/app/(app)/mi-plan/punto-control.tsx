"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { guardarDecision } from "./actions";

// Tarjeta destacada de un punto de control: la decisión a tomar ese día y un
// campo para anotar la decisión tomada.
export function PuntoControl({ fecha, texto, inicial }: { fecha: string; texto: string; inicial: string | null }) {
  const router = useRouter();
  const [valor, setValor] = useState(inicial ?? "");
  const [, start] = useTransition();
  const [guardado, setGuardado] = useState(false);

  return (
    <div className="mb-4 rounded-xl border-2 border-orion-gold bg-orion-gold/10 p-4">
      <p className="text-sm font-bold text-orion-navy dark:text-orion-gold">🧭 Punto de control — decisión a tomar</p>
      <p className="mt-1 text-sm text-gray-800 dark:text-gray-100">{texto}</p>
      <label className="mt-3 block text-xs font-semibold text-gray-600 dark:text-gray-300">
        Decisión tomada
        <textarea
          value={valor}
          onChange={(e) => { setValor(e.target.value); setGuardado(false); }}
          onBlur={() =>
            start(async () => {
              await guardarDecision(fecha, valor);
              setGuardado(true);
              router.refresh();
            })
          }
          rows={2}
          placeholder="Anotá qué decidiste…"
          className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
        />
      </label>
      {guardado && <p className="mt-1 text-xs text-emerald-600">✓ Guardado</p>}
    </div>
  );
}
