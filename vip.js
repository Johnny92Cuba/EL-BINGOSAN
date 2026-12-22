document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }

  function renderLotteryBalls(value) {
    return esc(value).replace(/\d+/g, number =>
      `<span class="vip-number-token">${number}</span>`
    );
  }

  async function api(url = "/api/vip", options = {}) {
    const response = await fetch(url, {
      cache: "no-store",
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.headers || {})
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Error de conexión.");
    }

    return data;
  }

  function mostrarPronosticos(items) {
    $("vipFeed").innerHTML = items.length
      ? items.map(x => `
        <article class="vip-forecast-card ${/decena|terminal/i.test(String(x.categoria||"")+" "+String(x.numeros||""))?"forecast-decena-terminal":""}">
          <div class="vip-forecast-top">
            <span class="vip-state-tag">${esc(x.estado)}</span>
            <span class="vip-exclusive-tag">✦ CONTENIDO VIP</span>
          </div>
          <div class="vip-forecast-heading">
            <span class="vip-card-kicker">PRONÓSTICO EXCLUSIVO</span>
            <h3>${/quincenal/i.test(String(x.categoria||""))?"NÚMEROS A JUGAR DEL 16 AL 31 DE DICIEMBRE":esc(x.categoria)}</h3>
            <span class="vip-forecast-date">${esc(x.fecha)}</span>
          </div>
          <div class="vip-number-stage">
            <img class="vip-trophy-flamingo" src="/flamenco-trofeo.gif" alt="" aria-hidden="true" loading="lazy" decoding="async">
            <div class="vip-number-display">${/decena|terminal/i.test(String(x.categoria||"")+" "+String(x.numeros||"")) ? esc(x.numeros) : renderLotteryBalls(x.numeros)}</div>
            <img class="vip-trophy-flamingo" src="/flamenco-trofeo.gif" alt="" aria-hidden="true" loading="lazy" decoding="async">
          </div>
          <div class="vip-card-footer"><span>SUERTE Y BENDICIONES</span></div>
        </article>
      `).join("")
      : '<div class="empty vip-empty">Todavía no hay pronósticos VIP publicados.</div>';
  }

  async function cargarZonaVIP() {
    const data = await api();

    $("memberName").textContent = data.nombre;
    $("memberUsername").textContent = data.usuario;

    $("memberExpiry").textContent = new Date(
      data.vence
    ).toLocaleDateString("es-ES");

    mostrarPronosticos(data.pronosticos || []);

    $("loginBox").hidden = true;
    $("vipArea").hidden = false;
  }

  $("loginForm").addEventListener("submit", async event => {
    event.preventDefault();

    $("loginMessage").textContent = "Verificando acceso...";

    try {
      await api("/api/vip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          username: $("username").value,
          password: $("password").value
        })
      });

      $("loginMessage").textContent = "";
      await cargarZonaVIP();

    } catch (error) {
      $("loginMessage").textContent = error.message;
    }
  });

  $("logout").addEventListener("click", async () => {
    try {
      await api("/api/vip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" })
      });
    } catch (error) {
      console.error(error);
    }

    $("vipArea").hidden = true;
    $("loginBox").hidden = false;
    $("password").value = "";
    $("loginMessage").textContent = "Sesión cerrada.";
  });

  cargarZonaVIP().catch(() => {
    $("loginBox").hidden = false;
    $("vipArea").hidden = true;
  });
});
