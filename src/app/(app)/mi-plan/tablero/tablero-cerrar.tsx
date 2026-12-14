"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { cerrarTablero } from "../actions";

// Notas del tablero y botón "Cerrar semana".
export function TableroCerrar({
  fecha,
  queFunciono,
  queAjusto,
  datos,
}: {
  fecha: string;
  queFunciono: string;
  queAjusto: string;
  datos: unknown;
}) {
  const router = useRouter();
  const [estado, accion, pend] = useActionState(
    async (prev: { error?: string; ok?: number }, fd: FormData) => {
      const r = await cerrarTablero(prev, fd);
      if (r.ok) router.refresh();
      return r;
    },
    {} as { error?: string; ok?: number }
  );

  const input =
    "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100";

  return (
    <form action={accion} className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <input type="hidden" name="fecha" value={fecha} />
      <input type="hidden" name="datos" value={JSON.stringify(datos)} />
      <label className="block text-sm font-semibold text-orion-navy dark:text-white">
        ✅ Qué funcionó
        <textarea name="queFunciono" defaultValue={queFunciono} rows={3} className={input} placeholder="Lo que salió bien esta semana…" />
      </label>
      <label className="mt-3 block text-sm font-semibold text-orion-navy dark:text-white">
        🔧 Qué ajusto la semana que viene
        <textarea name="queAjusto" defaultValue={queAjusto} rows={3} className={input} placeholder="Lo que voy a cambiar…" />
      </label>
      {estado.error && <p className="mt-2 text-sm text-red-600">{estado.error}</p>}
      {estado.ok && <p className="mt-2 text-sm text-emerald-600">✓ Tablero guardado.</p>}
      <button type="submit" disabled={pend} className="mt-3 rounded-lg bg-orion-navy px-4 py-2 text-sm font-semibold text-white hover:bg-orion-navy-light disabled:opacity-60">
        {pend ? "Guardando…" : "Cerrar semana"}
      </button>
    </form>
  );
}
