import { sendBingosanPush } from "../_lib/onesignal.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  }
});

function authorized(request, env) {
  return !!env.ADMIN_PASSWORD &&
    request.headers.get("Authorization") === "Bearer " + env.ADMIN_PASSWORD;
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "No autorizado." }, 401);

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: "El mensaje no tiene un formato válido." }, 400);
  }

  const title = typeof data.title === "string" ? data.title.trim() : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";
  if (!title || title.length > 80 || !message || message.length > 240) {
    return json({ error: "El título debe tener hasta 80 caracteres y el mensaje hasta 240." }, 400);
  }

  try {
    const push = await sendBingosanPush(env, {
      category: "announcement",
      title,
      message,
      url: "https://el-bingosan.pages.dev/"
    });
    if (!push.sent) {
      return json({
        error: push.reason || "OneSignal no pudo aceptar la notificación.",
        push
      }, 503);
    }
    return json({ ok: true, push });
  } catch (error) {
    console.error("Error enviando notificación manual:", error);
    return json({ error: "Ocurrió un error al contactar el servicio de notificaciones." }, 502);
  }
}
