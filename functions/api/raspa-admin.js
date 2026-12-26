const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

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
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS raspa_control (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await env.DB.prepare("INSERT OR IGNORE INTO raspa_control (id, active) VALUES (1, 1)").run();
}

function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  return !!env.ADMIN_PASSWORD && header === "Bearer " + env.ADMIN_PASSWORD;
}

export async function onRequestGet({ request, env }) {
  try {
    await ensure(env);
    if (!authorized(request, env)) return json({ error: "No autorizado." }, 401);
    const claims = await env.DB.prepare("SELECT id, numbers, choice, created_at, status FROM raspa_claims ORDER BY id DESC LIMIT 100").all();
    const control = await env.DB.prepare("SELECT active FROM raspa_control WHERE id = 1").first();
    return json({ claims: claims.results || [], active: !!control?.active });
  } catch (error) {
    return json({ error: error.message || "No se pudieron cargar los ganadores." }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  try {
    await ensure(env);
    if (!authorized(request, env)) return json({ error: "No autorizado." }, 401);
    const body = await request.json();
    if (body.action !== "activar" && body.action !== "pausar") return json({ error: "Acción no válida." }, 400);
    const active = body.action === "activar" ? 1 : 0;
    await env.DB.prepare("UPDATE raspa_control SET active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1").bind(active).run();
    return json({ ok: true, active: !!active });
  } catch (error) {
    return json({ error: error.message || "No se pudo actualizar el juego." }, 500);
  }
}
