import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { pushEnviados, usuarios } from "@/db/schema";
import { ahoraUY } from "@/lib/calendario";
import { enviarAUsuarios } from "@/lib/push";

// Recordatorio push de los viernes a las 18:30 para completar el tablero de la
// semana (solo la CEO). Se chequea cada minuto; se manda una sola vez por
// viernes (dedup con push_enviados, igual que los recordatorios de la agenda).

export async function revisarTableroViernes() {
  const n = ahoraUY();
  if (n.getDay() !== 5) return; // 5 = viernes
  const minutos = n.getHours() * 60 + n.getMinutes();
  if (minutos < 18 * 60 + 30 || minutos >= 18 * 60 + 45) return; // ventana 18:30–18:44

  const iso = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  const clave = `tablero:${iso}`;
  const insertadas = await db
    .insert(pushEnviados)
    .values({ clave })
    .onConflictDoNothing()
    .returning({ clave: pushEnviados.clave });
  if (insertadas.length === 0) return; // ya se mandó este viernes

  const ceos = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.rol, "CEO"), eq(usuarios.activo, true)));
  if (ceos.length === 0) return;

  await enviarAUsuarios(
    ceos.map((c) => c.id),
    {
      title: "Tablero de la semana",
      body: "Completá el tablero de la semana",
      url: "/mi-plan/tablero",
      tag: clave,
    }
  );
}

let iniciado = false;
export function iniciarTableroViernes() {
  if (iniciado) return;
  iniciado = true;
  const tick = () =>
    revisarTableroViernes().catch((e) => {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/does not exist/.test(msg)) console.error("[tablero-viernes]", msg);
    });
  setTimeout(tick, 20_000);
  setInterval(tick, 60_000);
}
