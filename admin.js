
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

  async function loadDailyPickAdmin() {
    const message = $("dailyPickAdminMessage");
    try {
      const response = await fetch("/api/daily-pick", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar la decena y terminal del día.");
      $("dailyPickAdminDate").value = data.fecha;
      $("dailyPickAdminDecena").value = data.decena;
      $("dailyPickAdminTerminal").value = data.terminal;
      message.textContent = "";
    } catch (error) {
      message.textContent = error.message;
    }
  }

  $("dailyPickAdminForm").addEventListener("submit", async e => {
    e.preventDefault();
    const button = $("saveDailyPickAdmin");
    button.disabled = true;
    $("dailyPickAdminMessage").textContent = "Guardando cambios...";
    try {
      const response = await fetch("/api/daily-pick", {
        method: "PUT",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha: $("dailyPickAdminDate").value,
          decena: $("dailyPickAdminDecena").value.trim(),
          terminal: $("dailyPickAdminTerminal").value.trim()
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron guardar los cambios.");
      $("dailyPickAdminMessage").textContent = "¡Listo! Los valores del botón público se actualizaron.";
    } catch (error) {
      $("dailyPickAdminMessage").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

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


  function localToday(){
    const now=new Date();
    return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  }
  function resetResultForm(){
    $("resultForm").reset();$("resultId").value="";$("resultFecha").value=localToday();
    $("resultFormTitle").textContent="Publicar resultado oficial";$("saveResultBtn").textContent="Publicar resultado";
    $("cancelResultEdit").hidden=true;$("resultMessage").textContent="";
  }
  async function loadResults(){
    const feed=$("resultsAdminFeed");feed.innerHTML='<div class="empty">Cargando resultados oficiales...</div>';
    try{
      const response=await fetch("/api/resultados?todos=1",{headers:auth(),cache:"no-store"});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudieron cargar los resultados.");
      const results=Array.isArray(data)?data:[];
      feed.innerHTML=results.length?results.map(x=>`<article class="forecast"><span class="tag">${esc(x.estado)}</span><h3>${esc(x.sorteo)} · ${esc(x.fecha)}</h3><div class="numbers">${esc(x.resultado)}</div><div class="admin-card-actions"><button type="button" class="outline-btn" data-result-edit="${x.id}">Editar</button><button type="button" class="outline-btn" data-result-delete="${x.id}">Eliminar</button></div></article>`).join(""):'<div class="empty">Todavía no has publicado resultados oficiales.</div>';
    }catch(error){feed.innerHTML=`<div class="empty">${esc(error.message)}</div>`;}
  }

  let scratchGameActive = false;

  async function loadScratchWinners() {
    const feed = $("scratchWinnersFeed");
    if (!feed) return;
    feed.innerHTML = '<div class="empty">Cargando ganadores...</div>';
    try {
      const response = await fetch("/api/raspa-admin", { headers: auth(), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar los ganadores.");
      scratchGameActive = !!data.active;
      $("scratchGameStatus").textContent = scratchGameActive
        ? "🟢 Juego habilitado: se aceptan nuevas jugadas."
        : "🔴 Juego pausado: hay un ganador o fue pausado por administración.";
      $("toggleScratchGame").textContent = scratchGameActive ? "Pausar el juego" : "Habilitar próximo juego";
      const claims = Array.isArray(data.claims) ? data.claims : [];
      feed.innerHTML = claims.length ? claims.map(x => {
        const nums = (() => { try { return JSON.parse(x.numbers).join(" · "); } catch (_) { return esc(x.numbers); } })();
        const choice = x.choice === "vip" ? "Un mes de Grupo VIP" : "Retirar 2.000 CUP";
        return '<article class="forecast"><span class="tag">RECLAMACIÓN #' + esc(x.id) + '</span><span class="tag">' + esc(x.status) + '</span><h3>' + esc(choice) + '</h3><div class="numbers">' + esc(nums) + '</div><p class="meta">Fecha: ' + esc(new Date(x.created_at.replace(" ", "T") + "Z").toLocaleString("es-ES")) + '</p></article>';
      }).join("") : '<div class="empty">Todavía no hay ganadores registrados.</div>';
    } catch (error) {
      feed.innerHTML = '<div class="empty">' + esc(error.message) + '</div>';
    }
  }

  $("refreshScratchWinners")?.addEventListener("click", loadScratchWinners);
  $("toggleScratchGame")?.addEventListener("click", async () => {
    const action = scratchGameActive ? "pausar" : "activar";
    if (!confirm(action === "activar" ? "¿Habilitar un nuevo ciclo de Raspa y Gana?" : "¿Pausar las nuevas jugadas?")) return;
    const button = $("toggleScratchGame");
    button.disabled = true;
    try {
      const response = await fetch("/api/raspa-admin", {
        method: "PUT",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify({ action })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cambiar el estado del juego.");
      await loadScratchWinners();
    } catch (error) {
      $("scratchGameStatus").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });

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
      await loadDailyPickAdmin();
      await loadMembers();
      await loadResults();
      await loadScratchWinners();
      resetForm();
      resetResultForm();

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

  $("refreshResults").addEventListener("click", loadResults);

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


  $("cancelResultEdit").addEventListener("click",resetResultForm);
  $("resultForm").addEventListener("submit",async e=>{
    e.preventDefault();const id=$("resultId").value;
    const body={estado:$("resultEstado").value,fecha:$("resultFecha").value,sorteo:$("resultSorteo").value.trim(),resultado:$("resultNumbers").value.trim()};
    $("resultMessage").textContent="Guardando resultado...";
    try{
      const response=await fetch("/api/resultados"+(id?"/"+id:""),{method:id?"PUT":"POST",headers:{...auth(),"Content-Type":"application/json"},body:JSON.stringify(body)});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo guardar el resultado.");
      resetResultForm();$("resultMessage").textContent=id?"Resultado actualizado.":"Resultado publicado correctamente.";await loadResults();
    }catch(error){$("resultMessage").textContent=error.message;}
  });
  $("resultsAdminFeed").addEventListener("click",async e=>{
    const edit=e.target.closest("[data-result-edit]");const del=e.target.closest("[data-result-delete]");
    if(edit){
      try{
        const response=await fetch("/api/resultados?todos=1",{headers:auth(),cache:"no-store"});const all=await response.json();
        if(!response.ok)throw new Error(all.error||"No se pudo recuperar el resultado.");
        const item=all.find(x=>String(x.id)===edit.dataset.resultEdit);if(!item)return;
        $("resultId").value=item.id;$("resultEstado").value=item.estado;$("resultFecha").value=item.fecha;
        $("resultSorteo").value=item.sorteo;$("resultNumbers").value=item.resultado;
        $("resultFormTitle").textContent="Editar resultado oficial";$("saveResultBtn").textContent="Guardar cambios";
        $("cancelResultEdit").hidden=false;$("resultMessage").textContent="";
        $("resultForm").scrollIntoView({behavior:"smooth",block:"center"});
      }catch(error){$("resultMessage").textContent=error.message;}
    }
    if(del&&confirm("¿Eliminar este resultado oficial?")){
      try{const response=await fetch("/api/resultados/"+del.dataset.resultDelete,{method:"DELETE",headers:auth()});const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo eliminar.");await loadResults();}
      catch(error){alert(error.message);}
    }
  });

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
  resetResultForm();
});
