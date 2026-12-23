
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });

const DAY = 24 * 60 * 60 * 1000;
const COOKIE = "bingosan_vip";

function admin(request, env) {
  return !!env.ADMIN_PASSWORD &&
    request.headers.get("Authorization") ===
    "Bearer " + env.ADMIN_PASSWORD;
}

async function tables(env) {
  if (!env.DB) throw new Error("Falta la base de datos D1.");

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS vip_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'inactive',
      expires_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS vip_sessions (
      token_hash TEXT PRIMARY KEY,
      member_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS bingosan_migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}

async function replaceVipForecastFor20261223(env) {
  const migrationId = "vip-forecast-2026-12-23";
  const applied = await env.DB.prepare(
    "SELECT id FROM bingosan_migrations WHERE id = ?"
  ).bind(migrationId).first();

  if (applied) return;

  await env.DB.batch([
    env.DB.prepare("DELETE FROM pronosticos WHERE tipo = 'vip'"),
    env.DB.prepare(
      "INSERT INTO pronosticos (fecha, estado, categoria, numeros, tipo) VALUES (?, ?, ?, ?, 'vip')"
    ).bind("2026-12-23", "Florida", "Números", "12-21-50-28-53"),
    env.DB.prepare(
      "INSERT INTO pronosticos (fecha, estado, categoria, numeros, tipo) VALUES (?, ?, ?, ?, 'vip')"
    ).bind("2026-12-23", "Georgia", "Números", "12-21-50-28-53"),
    env.DB.prepare(
      "INSERT INTO pronosticos (fecha, estado, categoria, numeros, tipo) VALUES (?, ?, ?, ?, 'vip')"
    ).bind("2026-12-23", "New York", "Números", "12-21-50-28-53"),
    env.DB.prepare(
      "INSERT INTO bingosan_migrations (id) VALUES (?)"
    ).bind(migrationId)
  ]);
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, b =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

async function hashToken(token) {
  const data = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", data);

  return Array.from(new Uint8Array(hash), b =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

// CONTRASEÑAS VIP: PBKDF2 CON 100000 ITERACIONES
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: new TextEncoder().encode(salt),
    iterations: 100000,
    hash: "SHA-256"
  }, key, 256);

  return Array.from(new Uint8Array(bits), b =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

function cookie(request) {
  const value = request.headers.get("Cookie") || "";

  const part = value.split(";")
    .map(x => x.trim())
    .find(x => x.startsWith(COOKIE + "="));

  return part ? part.slice(COOKIE.length + 1) : "";
}

function cookieHeader(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

async function member(request, env) {
  const token = cookie(request);
  if (!token) return null;

  const tokenHash = await hashToken(token);

  const result = await env.DB.prepare(`
    SELECT m.id, m.username, m.name, m.status, m.expires_at
    FROM vip_sessions s
    JOIN vip_members m ON m.id = s.member_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).bind(tokenHash, new Date().toISOString()).first();

  if (
    !result ||
    result.status !== "active" ||
    !result.expires_at ||
    new Date(result.expires_at) <= new Date()
  ) {
    return null;
  }

  return result;
}

// CONSULTAR MIEMBROS Y PRONÓSTICOS VIP
export async function onRequestGet({ request, env }) {
  try {
    await tables(env);

    const url = new URL(request.url);

    if (url.searchParams.get("miembros") === "1") {
      if (!admin(request, env)) {
        return json({ error: "No autorizado." }, 401);
      }

      const { results } = await env.DB.prepare(`
        SELECT id, username, name, status, expires_at, created_at
        FROM vip_members
        ORDER BY id DESC
      `).all();

      return json(results || []);
    }

    const user = await member(request, env);

    if (!user) {
      return json({
        error: "Sesión vencida o membresía inactiva."
      }, 401);
    }

    await replaceVipForecastFor20261223(env);

    const { results } = await env.DB.prepare(`
      SELECT id, fecha, estado, categoria, numeros, creado_en
      FROM pronosticos
      WHERE tipo = 'vip'
      ORDER BY fecha DESC, id DESC
    `).all();

    return json({
      usuario: user.username,
      nombre: user.name,
      vence: user.expires_at,
      pronosticos: results || []
    });

  } catch (e) {
    return json({ error: e.message }, 500);
  }
}

// CREAR, INICIAR SESIÓN Y ADMINISTRAR MIEMBROS
export async function onRequestPost({ request, env }) {
  try {
    await tables(env);

    const data = await request.json();

    // ACCESO DE MIEMBRO VIP
    if (data.action === "login") {
      const username = String(data.username || "")
        .trim().toLowerCase();

      const password = String(data.password || "");

      const user = await env.DB.prepare(
        "SELECT * FROM vip_members WHERE username = ?"
      ).bind(username).first();

      if (
        !user ||
        user.status !== "active" ||
        !user.expires_at ||
        new Date(user.expires_at) <= new Date()
      ) {
        return json({
          error: "Usuario o contraseña incorrectos, o membresía vencida."
        }, 401);
      }

      // Cloudflare Workers admite como máximo 100000 iteraciones PBKDF2.
      const check = await passwordHash(password, user.salt);

      if (check !== user.password_hash) {
        return json({
          error: "Usuario o contraseña incorrectos."
        }, 401);
      }

      const token = randomToken();
      const tokenHash = await hashToken(token);
      const expires = new Date(
        Date.now() + 7 * DAY
      ).toISOString();

      await env.DB.prepare(`
        INSERT INTO vip_sessions
        (token_hash, member_id, expires_at)
        VALUES (?, ?, ?)
      `).bind(tokenHash, user.id, expires).run();

      return json({
        ok: true,
        usuario: user.username,
        nombre: user.name,
        vence: user.expires_at
      }, 200, {
        "Set-Cookie": cookieHeader(
          token,
          7 * 24 * 60 * 60
        )
      });
    }

    // CERRAR SESIÓN
    if (data.action === "logout") {
      const token = cookie(request);

      if (token) {
        await env.DB.prepare(
          "DELETE FROM vip_sessions WHERE token_hash = ?"
        ).bind(await hashToken(token)).run();
      }

      return json({ ok: true }, 200, {
        "Set-Cookie": cookieHeader("", 0)
      });
    }

    // COMPROBAR ACCESO ADMINISTRADOR
    if (!admin(request, env)) {
      return json({ error: "No autorizado." }, 401);
    }

    // CREAR MIEMBRO VIP
    if (data.action === "crear") {
      const username = String(data.username || "")
        .trim().toLowerCase();

      const name = String(data.name || "").trim();
      const password = String(data.password || "");

      if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
        return json({
          error: "Usuario: usa 3-30 caracteres, letras, números, punto, guion o guion bajo."
        }, 400);
      }

      if (!name || password.length < 8) {
        return json({
          error: "Nombre obligatorio y contraseña de mínimo 8 caracteres."
        }, 400);
      }

      const salt = randomToken();
      const hash = await passwordHash(password, salt);

      const expires = new Date(
        Date.now() + 30 * DAY
      ).toISOString();

      await env.DB.prepare(`
        INSERT INTO vip_members
        (username, name, password_hash, salt, status, expires_at)
        VALUES (?, ?, ?, ?, 'active', ?)
      `).bind(
        username,
        name,
        hash,
        salt,
        expires
      ).run();

      return json({
        ok: true,
        mensaje: "Miembro creado por 30 días.",
        vence: expires
      }, 201);
    }

    // ACTIVAR O RENOVAR MEMBRESÍA
    if (
      data.action === "renovar" ||
      data.action === "activar"
    ) {
      const id = Number(data.id);

      if (!Number.isInteger(id) || id < 1) {
        return json({ error: "ID inválido." }, 400);
      }

      const old = await env.DB.prepare(
        "SELECT expires_at FROM vip_members WHERE id = ?"
      ).bind(id).first();

      if (!old) {
        return json({ error: "Miembro no encontrado." }, 404);
      }

      const base =
        data.action === "renovar" &&
        old.expires_at &&
        new Date(old.expires_at) > new Date()
          ? new Date(old.expires_at).getTime()
          : Date.now();

      const expires = new Date(
        base + 30 * DAY
      ).toISOString();

      await env.DB.prepare(`
        UPDATE vip_members
        SET status = 'active', expires_at = ?
        WHERE id = ?
      `).bind(expires, id).run();

      return json({
        ok: true,
        vence: expires
      });
    }

    // BLOQUEAR MIEMBRO
    if (data.action === "bloquear") {
      const id = Number(data.id);

      if (!Number.isInteger(id) || id < 1) {
        return json({ error: "ID inválido." }, 400);
      }

      await env.DB.prepare(`
        UPDATE vip_members
        SET status = 'inactive'
        WHERE id = ?
      `).bind(id).run();

      await env.DB.prepare(
        "DELETE FROM vip_sessions WHERE member_id = ?"
      ).bind(id).run();

      return json({ ok: true });
    }

    // CAMBIAR CONTRASEÑA
    if (data.action === "cambiar_clave") {
      const id = Number(data.id);
      const password = String(data.password || "");

      if (
        !Number.isInteger(id) ||
        id < 1 ||
        password.length < 8
      ) {
        return json({
          error: "ID inválido o contraseña demasiado corta."
        }, 400);
      }

      const salt = randomToken();
      const hash = await passwordHash(password, salt);

      await env.DB.prepare(`
        UPDATE vip_members
        SET password_hash = ?, salt = ?
        WHERE id = ?
      `).bind(hash, salt, id).run();

      await env.DB.prepare(
        "DELETE FROM vip_sessions WHERE member_id = ?"
      ).bind(id).run();

      return json({ ok: true });
    }

    return json({
      error: "Acción desconocida."
    }, 400);

  } catch (e) {
    return json({
      error: e.message || "Error interno del servidor."
    }, 500);
  }
}
