import { obtenerSesion } from "@/lib/auth";
import { esCEO } from "@/lib/permisos";
import { generarRespaldo, nombreArchivoRespaldo } from "@/lib/respaldo";

// Descarga del respaldo en Excel. Solo la CEO (tiene todos los datos).
export async function GET() {
  const sesion = await obtenerSesion();
  if (!sesion || !esCEO(sesion.rol)) return new Response("No autorizado", { status: 401 });

  const buffer = await generarRespaldo();
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Length": String(buffer.length),
      "Content-Disposition": `attachment; filename="${nombreArchivoRespaldo()}"`,
      "Cache-Control": "no-store",
    },
  });
}
