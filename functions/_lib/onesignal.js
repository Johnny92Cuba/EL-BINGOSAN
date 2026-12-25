const APP_ID = "58c2371f-2d98-42a4-b6d4-ea121fd27fe1";

export async function sendBingosanPush(env, { category, title, message, url = "https://el-bingosan.pages.dev/" }) {
  if (!env.ONESIGNAL_REST_API_KEY) {
    return { sent: false, reason: "Falta configurar ONESIGNAL_REST_API_KEY en Cloudflare Pages." };
  }

  const response = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: {
      "Authorization": "Key " + env.ONESIGNAL_REST_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      app_id: APP_ID,
      target_channel: "push",
      included_segments: ["Subscribed Users"],
      name: "EL BINGOSAN · " + category,
      headings: { es: title, en: title },
      contents: { es: message, en: message },
      url,
      data: { category }
    })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.id) {
    // Show only OneSignal's diagnostic response; never log or expose the REST API key.
    const details = result.errors
      ? (Array.isArray(result.errors) ? result.errors.join("; ") : JSON.stringify(result.errors))
      : (result.error || result.message || "Respuesta sin detalle");
    console.error("OneSignal push error:", response.status, details);
    return {
      sent: false,
      reason: "OneSignal respondió HTTP " + response.status + ": " + String(details).slice(0, 500)
    };
  }

  return { sent: true, id: result.id };
}
