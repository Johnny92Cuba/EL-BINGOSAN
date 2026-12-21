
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
  return {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json"
  };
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

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  token = $("password").value;

  try {
    const r = await fetch("/api/pronosticos?todos=1", {
      headers: auth()
    });

    if (!r.ok) {
      throw new Error("Contraseña incorrecta o error de conexión");
    }

    $("loginBox").hidden = true;
    $("adminApp").hidden = false;
    $("loginError").textContent = "";

    await loadAdmin();
  } catch (err) {
    $("loginError").textContent = err.message;
    token = "";
  }
});

$("logout").onclick = () => {
  token = "";
  $("adminApp").hidden = true;
  $("loginBox").hidden = false;
  $("password").value = "";
  $("loginError").textContent = "";
};

$("cancelEdit").onclick = resetForm;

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
    const r = await fetch(
      "/api/pronosticos" + (id ? "/" + id : ""),
      {
        method: id ? "PUT" : "POST",
        headers: auth(),
        body: JSON.stringify(body)
      }
    );

    const d = await r.json();

    if (!r.ok) {
      throw new Error(d.error || "No se pudo guardar");
    }

    $("formMessage").textContent = "Pronóstico publicado.";
    resetForm();
    await loadAdmin();

  } catch (err) {
    $("formMessage").textContent = err.message;
  }
});

async function loadAdmin() {
  const r = await fetch("/api/pronosticos?todos=1", {
    headers: auth()
  });

  if (!r.ok) {
    throw new Error("No se pudieron cargar los pronósticos");
  }

  items = await r.json();

  if (!Array.isArray(items)) {
    items = items.pronosticos || [];
  }

  if (items.length === 0) {
    $("adminFeed").innerHTML =
      '<div class="empty">Aún no has publicado pronósticos.</div>';
    return;
  }

  $("adminFeed").innerHTML = items.map(x => `
    <article class="forecast ${x.tipo === "vip" ? "vip-card" : ""}">
      <span class="tag">${esc(x.estado || "")}</span>
      <span class="tag">${esc((x.tipo || "publico").toUpperCase())}</span>
      <h3>${esc(x.categoria)} · ${esc(x.fecha)}</h3>
      <div class="numbers">${esc(x.numeros)}</div>
      <div class="admin-card-actions">
        <button class="outline-btn" data-edit="${x.id}">Editar</button>
        <button class="outline-btn" data-delete="${x.id}">Eliminar</button>
      </div>
    </article>
  `).join("");
}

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
      alert("No se pudo eliminar");
    }
  }
});

resetForm();
