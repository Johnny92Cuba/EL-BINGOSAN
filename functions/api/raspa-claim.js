const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function hashIp(ip, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, "0")).join("");
}

async function ensure(env) {
  if (!env.DB) throw new Error("Falta la vinculación D1 llamada DB.");
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS raspa_claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_hash TEXT NOT NULL,
    numbers TEXT NOT NULL,
    choice TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'pendiente',
    UNIQUE(ip_hash, numbers)
  )`).run();
}

export async function onRequestPost({ request, env }) {
  try {
    await ensure(env);
    if (!env.ADMIN_PASSWORD) return json({ error: "Falta configurar ADMIN_PASSWORD." }, 503);
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip) return json({ error: "No se pudo verificar el boleto." }, 400);
    const ipHash = await hashIp(ip, env.ADMIN_PASSWORD);
    const body = await request.json();
    const choice = String(body.choice || "");
    if (!["dinero", "vip"].includes(choice)) return json({ error: "Elección no válida." }, 400);

    const play = await env.DB.prepare(`
      SELECT numbers, winner FROM raspa_plays_24h
      WHERE ip_hash = ? AND winner = 1
        AND julianday(created_at) > julianday('now', '-24 hours')
      ORDER BY julianday(created_at) DESC LIMIT 1
    `).bind(ipHash).first();
    if (!play) return json({ error: "No encontramos un boleto ganador vigente para esta conexión." }, 403);

    const result = await env.DB.prepare(`
      INSERT OR IGNORE INTO raspa_claims (ip_hash, numbers, choice)
      VALUES (?, ?, ?)
    `).bind(ipHash, play.numbers, choice).run();

    const claim = await env.DB.prepare(`
      SELECT id, numbers, choice, created_at, status FROM raspa_claims
      WHERE ip_hash = ? AND numbers = ? LIMIT 1
    `).bind(ipHash, play.numbers).first();

    if (!result.meta?.changes) {
      return json({ error: "Este boleto ya tiene una reclamación registrada.", claim }, 409);
    }
    return json({ ok: true, claim }, 201);
  } catch (error) {
    return json({ error: error.message || "No se pudo registrar el premio." }, 500);
  }
}
