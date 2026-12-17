"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { TIPOS_PROPIEDAD } from "@/lib/propiedades";
import {
  confirmarVigente,
  crearPropiedadColega,
  darDeBaja,
  editarPropiedadColega,
  eliminarPropiedadColega,
  type DatosPropiedadColega,
} from "./actions";

const campo =
  "w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm text-gray-800 outline-none focus:border-orion-navy dark:border-gray-600 dark:bg-gray-900 dark:text-white";
const btn = "rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const btnGris = `${btn} border-gray-300 text-gray-700 hover:border-orion-navy hover:text-orion-navy dark:border-gray-600 dark:text-gray-200`;
const btnVerde = `${btn} border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300`;
const btnRosa = `${btn} border-pink-300 bg-pink-50 text-pink-800 hover:bg-pink-100 dark:border-pink-800 dark:bg-pink-900/30 dark:text-pink-300`;

const VACIO: DatosPropiedadColega = {
  colega: "",
  inmobiliaria: "",
  telefono: "",
  comparte: true,
  honorarios: "",
  titulo: "",
  operacion: "VENTA",
  tipo: "Apartamento",
  zona: "",
  direccion: "",
  precio: "",
  moneda: "USD",
  dormitorios: "",
  banos: "",
  link: "",
  notas: "",
};

type Accion = () => Promise<{ ok?: boolean; error?: string }>;

function useCorrer() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function correr(accion: Accion, despues?: () => void, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return;
    setError(null);
    start(async () => {
      try {
        const r = await accion();
        if (r.error) return setError(r.error);
        despues?.();
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo guardar.");
      }
    });
  }
  return { pending, error, correr };
}

/** Botón "+ Propiedad de colega" y su formulario (alta a mano). */
export function NuevaPropiedadColega() {
  const [abierto, setAbierto] = useState(false);
  const { pending, error, correr } = useCorrer();
  if (!abierto)
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="rounded-lg bg-orion-navy px-4 py-2 text-sm font-semibold text-white transition hover:bg-orion-navy-light"
      >
        + Propiedad de colega
      </button>
    );
  return (
    <div className="w-full rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <FormPropiedadColega
        inicial={VACIO}
        pending={pending}
        error={error}
        textoGuardar="Guardar"
        onCancelar={() => setAbierto(false)}
        onGuardar={(d) => correr(() => crearPropiedadColega(d), () => setAbierto(false))}
      />
    </div>
  );
}

/** Acciones de cada ficha: confirmar vigencia, dar de baja, editar, eliminar. */
export function AccionesColega({
  p,
  activa,
  pideConfirmar,
}: {
  p: DatosPropiedadColega & { id: string };
  activa: boolean;
  pideConfirmar: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const { pending, error, correr } = useCorrer();

  if (editando)
    return (
      <div className="mt-1 border-t border-gray-100 pt-2 dark:border-gray-700">
        <FormPropiedadColega
          inicial={p}
          pending={pending}
          error={error}
          textoGuardar="Guardar cambios"
          onCancelar={() => setEditando(false)}
          onGuardar={(d) => correr(() => editarPropiedadColega(p.id, d), () => setEditando(false))}
        />
      </div>
    );

  return (
    <div className="mt-1 flex flex-col gap-1.5 border-t border-gray-100 pt-2 dark:border-gray-700">
      {pideConfirmar && <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">⏰ ¿Sigue disponible?</p>}
      <div className="flex flex-wrap gap-1.5">
        {p.comparte && activa && (
          <>
            <button type="button" disabled={pending} onClick={() => correr(() => confirmarVigente(p.id))} className={btnVerde}>
              ✔ Sigue disponible
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => correr(() => darDeBaja(p.id), undefined, "¿Ya no está disponible? Sale de Coincidencias (queda en “Dadas de baja”).")}
              className={btnGris}
            >
              Ya no está
            </button>
          </>
        )}
        {p.comparte && !activa && (
          <button type="button" disabled={pending} onClick={() => correr(() => confirmarVigente(p.id))} className={btnVerde}>
            ↩ Volvió a estar disponible
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => setEditando(true)} className={btnGris}>
          ✏️ Editar
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => correr(() => eliminarPropiedadColega(p.id), undefined, "¿Eliminar esta ficha de colega? No se puede recuperar.")}
          className="ml-auto text-[11px] text-gray-400 hover:text-red-600"
        >
          Eliminar
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

function FormPropiedadColega({
  inicial,
  pending,
  error,
  textoGuardar,
  onCancelar,
  onGuardar,
}: {
  inicial: DatosPropiedadColega;
  pending: boolean;
  error: string | null;
  textoGuardar: string;
  onCancelar: () => void;
  onGuardar: (d: DatosPropiedadColega) => void;
}) {
  const [v, setV] = useState<DatosPropiedadColega>(inicial);
  const set = (k: keyof DatosPropiedadColega) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Colega</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <input value={v.colega} onChange={set("colega")} placeholder="Nombre del agente" className={campo} />
        <input value={v.inmobiliaria} onChange={set("inmobiliaria")} placeholder="Inmobiliaria" className={campo} />
        <input value={v.telefono} onChange={set("telefono")} placeholder="Teléfono" inputMode="tel" className={campo} />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-700 dark:text-gray-200">
        <label className="flex items-center gap-1">
          <input type="radio" checked={v.comparte} onChange={() => setV({ ...v, comparte: true })} /> Comparte
        </label>
        <label className="flex items-center gap-1">
          <input type="radio" checked={!v.comparte} onChange={() => setV({ ...v, comparte: false })} /> No comparte
        </label>
        {v.comparte && (
          <input
            value={v.honorarios}
            onChange={set("honorarios")}
            placeholder="Honorarios (ej. 50 %)"
            className={`${campo} max-w-[12rem]`}
          />
        )}
      </div>

      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gray-400">Propiedad</p>
      <input value={v.titulo} onChange={set("titulo")} placeholder="Título (ej. Apto 2 dorm. en Pocitos)" className={campo} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select value={v.operacion} onChange={set("operacion")} className={campo}>
          <option value="VENTA">Venta</option>
          <option value="ALQUILER">Alquiler</option>
        </select>
        <select value={v.tipo} onChange={set("tipo")} className={campo}>
          {!TIPOS_PROPIEDAD.includes(v.tipo as (typeof TIPOS_PROPIEDAD)[number]) && <option value={v.tipo}>{v.tipo || "Tipo…"}</option>}
          {TIPOS_PROPIEDAD.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input value={v.zona} onChange={set("zona")} placeholder="Barrio / zona" className={campo} />
        <input value={v.direccion} onChange={set("direccion")} placeholder="Dirección" className={campo} />
        <div className="flex gap-1">
          <select value={v.moneda} onChange={set("moneda")} className={`${campo} w-auto`}>
            <option value="USD">USD</option>
            <option value="UYU">$</option>
          </select>
          <input value={v.precio} onChange={set("precio")} placeholder="Precio" inputMode="numeric" className={campo} />
        </div>
        <input value={v.dormitorios} onChange={set("dormitorios")} placeholder="Dormitorios" inputMode="numeric" className={campo} />
        <input value={v.banos} onChange={set("banos")} placeholder="Baños" inputMode="numeric" className={campo} />
        <input value={v.link} onChange={set("link")} placeholder="Link del aviso" className={campo} />
      </div>
      <textarea value={v.notas} onChange={set("notas")} placeholder="Notas" rows={2} className={campo} />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => onGuardar(v)} className={btnRosa}>
          {pending ? "Guardando…" : textoGuardar}
        </button>
        <button type="button" onClick={onCancelar} className={btnGris}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
