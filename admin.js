
document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  let token = "";
  let items = [];

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }

  function auth() {
    return { Authorization: "Bearer " + token };
  }

  async function vipRequest(action, data = {}) {
    const options = {
      headers: auth()
    };

    if (data) {
      options.method = "POST";
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(data);
    }

    const response = await fetch(action, {
      ...options,
      cache: "no-store"
    });

    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Error VIP.");
    return result;
  }

  function resetForm() {
    $("forecastForm").reset();
    $("forecastId").value = "";
    $("formTitle").textContent = "Publicar pronóstico";
    $("saveBtn").textContent = "Publicar pronóstico";
    $("cancelEdit").hidden = true;
    $("formMessage").textContent = "";
    $("fecha").value = new Date().toISOString().slice(0, 10);
  }

  async function loadAdmin() {
    const r = await fetch("/api/pronosticos?todos=1", {
      headers: auth(),
      cache: "no-store"
    });

    if (!r.ok) throw new Error("No se pudieron cargar los pronósticos.");

    items = await r.json();
    if (!Array.isArray(items)) items = items.pronosticos || [];

    $("adminFeed").innerHTML = items.length
      ? items.map(x => `
        <article class="forecast ${x.tipo === "vip" ? "vip-card" : ""}">
          <span class="tag">${esc(x.estado)}</span>
          <span class="tag">${esc((x.tipo || "publico").toUpperCase())}</span>
          <h3>${esc(x.categoria)} · ${esc(x.fecha)}</h3>
          <div class="numbers">${esc(x.numeros)}</div>
          <div class="admin-card-actions">
            <button type="button" class="outline-btn" data-edit="${x.id}">Editar</button>
            <button type="button" class="outline-btn" data-delete="${x.id}">Eliminar</button>
          </div>
        </article>
      `).join("")
      : '<div class="empty">Aún no has publicado pronósticos.</div>';
  }

  async function loadMembers() {
    const feed = $("membersFeed");
    feed.innerHTML = '<div class="empty">Cargando miembros VIP...</div>';

    try {
      const members = await vipRequest("/api/vip?miembros=1", null);

      feed.innerHTML = members.length
        ? members.map(m => {
            const expired = !m.expires_at ||
              new Date(m.expires_at) <= new Date();

            const active = m.status === "active" && !expired;
            const expiry = m.expires_at
              ? new Date(m.expires_at).toLocaleDateString("es-ES")
              : "Sin fecha";

            return `
              <article class="forecast vip-card">
                <span class="tag">${active ? "ACTIVO" : "INACTIVO / VENCIDO"}</span>
                <h3>${esc(m.name)}</h3>
                <p>Usuario: <strong>${esc(m.username)}</strong></p>
                <p class="meta">Vencimiento: ${esc(expiry)}</p>
                <div class="admin-card-actions">
                  <button class="gold-btn" data-member-action="${active ? "renovar" : "activar"}" data-id="${m.id}">
                    ${active ? "Renovar 30 días" : "Activar 30 días"}
                  </button>
                  <button class="outline-btn" data-member-action="bloquear" data-id="${m.id}">
                    Bloquear
                  </button>
                  <button class="outline-btn" data-member-action="cambiar_clave" data-id="${m.id}">
                    Cambiar clave
                  </button>
                </div>
              </article>
            `;
          }).join("")
        : '<div class="empty">Todavía no tienes miembros VIP.</div>';

    } catch (error) {
      feed.innerHTML = `<div class="empty">${esc(error.message)}</div>`;
    }
  }

  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();

    token = $("password").value;
    $("loginError").textContent = "Comprobando acceso...";

    try {
      const r = await fetch("/api/pronosticos?todos=1", {
        headers: auth(),
        cache: "no-store"
      });

      if (r.status === 401) throw new Error("Contraseña incorrecta.");
      if (!r.ok) throw new Error("Error del servidor: " + r.status);

      items = await r.json();
      if (!Array.isArray(items)) items = items.pronosticos || [];

      $("loginBox").hidden = true;
      $("adminApp").hidden = false;
      $("loginError").textContent = "";

      await loadAdmin();
      await loadMembers();
      resetForm();

    } catch (err) {
      token = "";
      $("loginError").textContent = err.message;
    }
  });

  $("logout").addEventListener("click", () => {
    token = "";
    $("adminApp").hidden = true;
    $("loginBox").hidden = false;
    $("password").value = "";
    $("loginError").textContent = "";
  });

  $("refreshMembers").addEventListener("click", loadMembers);

  $("memberForm").addEventListener("submit", async e => {
    e.preventDefault();

    $("memberMessage").textContent = "Creando miembro...";

    try {
      const result = await vipRequest("/api/vip", {
        action: "crear",
        name: $("memberName").value.trim(),
        username: $("memberUser").value.trim(),
        password: $("memberPassword").value
      });

      $("memberForm").reset();
      $("memberMessage").textContent =
        "Miembro creado correctamente. Vence: " +
        new Date(result.vence).toLocaleDateString("es-ES");

      await loadMembers();

    } catch (error) {
      $("memberMessage").textContent = error.message;
    }
  });

  $("membersFeed").addEventListener("click", async e => {
    const button = e.target.closest("[data-member-action]");
    if (!button) return;

    const action = button.dataset.memberAction;
    const id = Number(button.dataset.id);

    if (action === "bloquear" &&
        !confirm("¿Seguro que deseas bloquear este miembro?")) return;

    let data = { action, id };

    if (action === "cambiar_clave") {
      const password = prompt("Escribe la nueva contraseña (mínimo 8 caracteres):");
      if (password === null) return;

      if (password.length < 8) {
        alert("La contraseña debe tener al menos 8 caracteres.");
        return;
      }

      data.password = password;
    }

    if (action === "renovar" || action === "activar") {
      if (!confirm("¿Confirmas la activación o renovación por 30 días?")) return;
    }

    try {
      await vipRequest("/api/vip", data);
      alert("Operación realizada correctamente.");
      await loadMembers();

    } catch (error) {
      alert(error.message);
    }
  });

  $("cancelEdit").addEventListener("click", resetForm);

  $("forecastForm").addEventListener("submit", async e => {
    e.preventDefault();

    const id = $("forecastId").value;
    const body = {
      estado: $("estado").value,
      fecha: $("fecha").value,
      categoria: $("categoria").value,
      numeros: $("numeros").value.trim(),
      tipo: $("tipo").value
    };

    try {
      const r = await fetch("/api/pronosticos" + (id ? "/" + id : ""), {
        method: id ? "PUT" : "POST",
        headers: {
          ...auth(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });

      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo guardar.");

      $("formMessage").textContent = id
        ? "Pronóstico actualizado."
        : "Pronóstico publicado.";

      resetForm();
      await loadAdmin();

    } catch (err) {
      $("formMessage").textContent = err.message;
    }
  });

  $("adminFeed").addEventListener("click", async e => {
    const edit = e.target.dataset.edit;
    const del = e.target.dataset.delete;

    if (edit) {
      const x = items.find(v => String(v.id) === edit);
      if (!x) return;

      $("forecastId").value = x.id;
      $("estado").value = x.estado || "Florida";
      $("fecha").value = x.fecha;
      $("categoria").value = x.categoria;
      $("tipo").value = x.tipo || "publico";
      $("numeros").value = x.numeros;

      $("formTitle").textContent = "Editar pronóstico";
      $("saveBtn").textContent = "Guardar cambios";
      $("cancelEdit").hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (del && confirm("¿Eliminar este pronóstico?")) {
      const r = await fetch("/api/pronosticos/" + del, {
        method: "DELETE",
        headers: auth()
      });

      if (r.ok) {
        await loadAdmin();
      } else {
        alert("No se pudo eliminar.");
      }
    }
  });

  resetForm();
});
