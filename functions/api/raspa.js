const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate"
  }
});

async function ensureTable(env) {
  if (!env.DB) throw new Error("Falta la vinculación D1 llamada DB.");

  // Conservamos el historial anterior, pero usamos una tabla nueva sin
  // la antigua restricción de una jugada por fecha calendario.
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS raspa_plays (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_hash TEXT NOT NULL,
      play_date TEXT NOT NULL,
      numbers TEXT NOT NULL,
      winner INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(ip_hash, play_date)
    )
  `).run();
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS raspa_plays_24h (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_hash TEXT NOT NULL,
      numbers TEXT NOT NULL,
      winner INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_raspa_plays_24h_ip_created ON raspa_plays_24h (ip_hash, created_at)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS raspa_migrations (name TEXT PRIMARY KEY)").run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS raspa_control (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await env.DB.prepare("INSERT OR IGNORE INTO raspa_control (id, active) VALUES (1, 1)").run();

  const migrated = await env.DB.prepare("SELECT name FROM raspa_migrations WHERE name = 'legacy_to_24h'").first();
  if (!migrated) {
    await env.DB.prepare(`
      INSERT INTO raspa_plays_24h (ip_hash, numbers, winner, created_at)
      SELECT ip_hash, numbers, winner, COALESCE(created_at, CURRENT_TIMESTAMP)
      FROM raspa_plays
    `).run();
    await env.DB.prepare("INSERT OR IGNORE INTO raspa_migrations (name) VALUES ('legacy_to_24h')").run();
  }
}

async function hashIp(ip, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(ip)
  );
  return Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, "0")).join("");
}

function publicPlay(row, alreadyPlayed = false) {
  return {
    played: true,
    alreadyPlayed,
    numbers: JSON.parse(row.numbers),
    winner: Number(row.winner) === 1,
    remainingSeconds: Math.max(0, Number(row.remaining_seconds) || 0),
    nextPlayAt: row.next_play_at
  };
}

async function findRecent(env, ipHash) {
  return env.DB.prepare(`
    SELECT numbers, winner, created_at,
      MAX(0, CAST((julianday(created_at, '+24 hours') - julianday('now')) * 86400 AS INTEGER)) AS remaining_seconds,
      datetime(created_at, '+24 hours') || 'Z' AS next_play_at
    FROM raspa_plays_24h
    WHERE ip_hash = ? AND julianday(created_at) > julianday('now', '-24 hours')
    ORDER BY julianday(created_at) DESC
    LIMIT 1
  `).bind(ipHash).first();
}

function makeNumbers() {
  const values = new Set();
  while (values.size < 5) {
    const bytes = crypto.getRandomValues(new Uint32Array(1));
    values.add(String(bytes[0] % 100).padStart(2, "0"));
  }
  return Array.from(values);
}

export async function onRequestGet({ request, env }) {
  try {
    await ensureTable(env);
    if (!env.ADMIN_PASSWORD) return json({ error: "El juego necesita que esté configurado ADMIN_PASSWORD en Cloudflare." }, 503);
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip) return json({ error: "No se pudo verificar la dirección IP." }, 400);
    const ipHash = await hashIp(ip, env.ADMIN_PASSWORD);
    const existing = await findRecent(env, ipHash);
    if (existing) return json(publicPlay(existing, true));
    const control = await env.DB.prepare("SELECT active FROM raspa_control WHERE id = 1").first();
    if (!control?.active) return json({ played: false, paused: true });
    return json({ played: false });
  } catch (error) {
    return json({ error: error.message || "Error al consultar el juego." }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    await ensureTable(env);
    if (!env.ADMIN_PASSWORD) return json({ error: "El juego necesita que esté configurado ADMIN_PASSWORD en Cloudflare." }, 503);
    const control = await env.DB.prepare("SELECT active FROM raspa_control WHERE id = 1").first();
    if (!control?.active) return json({ error: "El juego está pausado porque ya hay un ganador. Espera el próximo boleto." }, 423);
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip) return json({ error: "No se pudo verificar la dirección IP." }, 400);
    const ipHash = await hashIp(ip, env.ADMIN_PASSWORD);
    const numbers = makeNumbers();
    const winningCombination = ["81", "23", "09", "12", "46"];
    const sortedNumbers = [...numbers].sort();
    const winner = sortedNumbers.every((number, index) => number === [...winningCombination].sort()[index]);

    // La inserción condicional y la consulta se ejecutan en un batch D1.
    // La condición se basa en 24 horas reales desde created_at, no en el día.
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO raspa_plays_24h (ip_hash, numbers, winner)
        SELECT ?, ?, ?
        WHERE NOT EXISTS (
          SELECT 1 FROM raspa_plays_24h
          WHERE ip_hash = ? AND julianday(created_at) > julianday('now', '-24 hours')
        )
      `).bind(ipHash, JSON.stringify(numbers), winner ? 1 : 0, ipHash)
    ]);

    const saved = await findRecent(env, ipHash);
    if (saved && Number(saved.winner) === 1) {
      await env.DB.prepare("UPDATE raspa_control SET active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = 1").run();
    }
    if (!saved) throw new Error("No se pudo guardar tu boleto. Inténtalo de nuevo.");
    const createdNow = saved.numbers === JSON.stringify(numbers);
    return json(publicPlay(saved, !createdNow), createdNow ? 201 : 200);
  } catch (error) {
    return json({ error: error.message || "No se pudo crear el boleto." }, 500);
  }
}
