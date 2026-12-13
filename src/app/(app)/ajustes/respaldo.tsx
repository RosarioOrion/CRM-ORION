"use client";

import { useState } from "react";

// "Descargar respaldo": baja un Excel con todos los datos de Orion, para
// guardar una copia en la compu. Solo lo ve la CEO (está en Ajustes).
export function DescargarRespaldo() {
  const [bajando, setBajando] = useState(false);

  async function bajar() {
    setBajando(true);
    try {
      const r = await fetch("/api/respaldo");
      if (!r.ok) throw new Error();
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const nombre =
        /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? "orion-respaldo.xlsx";
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      alert("No se pudo generar el respaldo. Probá de nuevo en un momento.");
    } finally {
      setBajando(false);
    }
  }

  return (
    <div className="mb-8 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:bg-gray-800 dark:border-gray-700">
      <h2 className="text-base font-bold text-orion-navy dark:text-white">🛟 Copia de seguridad</h2>
      <p className="mt-1 mb-4 text-sm text-gray-500 dark:text-gray-400">
        Descargá un Excel con todos los datos de Orion (contactos, propiedades, reservas, comisiones, tasaciones y
        equipo) para guardarlo en tu computadora. No incluye las fotos ni las contraseñas. Hacelo cada tanto, así
        siempre tenés una copia tuya por las dudas.
      </p>
      <button
        type="button"
        onClick={bajar}
        disabled={bajando}
        className="rounded-lg bg-orion-navy px-4 py-2 text-sm font-semibold text-white hover:bg-orion-navy-light disabled:opacity-60"
      >
        {bajando ? "Preparando el archivo…" : "⬇️ Descargar respaldo (Excel)"}
      </button>
    </div>
  );
}
