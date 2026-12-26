const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate"
  }
});

function saoPauloDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

async function ensureTable(env) {
  if (!env.DB) throw new Error("Falta la vinculación D1 llamada DB.");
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
    date: row.play_date
  };
}

async function findToday(env, ipHash, date) {
  return env.DB.prepare(
    "SELECT numbers, winner, play_date FROM raspa_plays WHERE ip_hash = ? AND play_date = ?"
  ).bind(ipHash, date).first();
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
    const date = saoPauloDate();
    const ipHash = await hashIp(ip, env.ADMIN_PASSWORD);
    const existing = await findToday(env, ipHash, date);
    return existing ? json(publicPlay(existing, true)) : json({ played: false, date });
  } catch (error) {
    return json({ error: error.message || "Error al consultar el juego." }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    await ensureTable(env);
    if (!env.ADMIN_PASSWORD) return json({ error: "El juego necesita que esté configurado ADMIN_PASSWORD en Cloudflare." }, 503);
    const ip = request.headers.get("CF-Connecting-IP");
    if (!ip) return json({ error: "No se pudo verificar la dirección IP." }, 400);
    const date = saoPauloDate();
    const ipHash = await hashIp(ip, env.ADMIN_PASSWORD);
    const existing = await findToday(env, ipHash, date);
    if (existing) return json(publicPlay(existing, true));

    const numbers = makeNumbers();
    const winningCombination = ["81", "23", "09", "12", "46"];
    const sortedNumbers = [...numbers].sort();
    const winner = sortedNumbers.every((number, index) => number === [...winningCombination].sort()[index]);
    await env.DB.prepare(
      "INSERT OR IGNORE INTO raspa_plays (ip_hash, play_date, numbers, winner) VALUES (?, ?, ?, ?)"
    ).bind(ipHash, date, JSON.stringify(numbers), winner ? 1 : 0).run();

    const saved = await findToday(env, ipHash, date);
    if (!saved) throw new Error("No se pudo guardar tu boleto.");
    return json(publicPlay(saved, false), 201);
  } catch (error) {
    return json({ error: error.message || "No se pudo crear el boleto." }, 500);
  }
}