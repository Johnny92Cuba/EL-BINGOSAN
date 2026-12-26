(() => {
  "use strict";

  const titulo = document.getElementById("welcomeTitle");
  const mensaje = document.getElementById("welcomeMessage");
  const franja = document.getElementById("welcomeTime");
  const formulario = document.getElementById("welcomeNameForm");
  const campo = document.getElementById("welcomeName");
  const cambiar = document.getElementById("welcomeChangeName");
  if (!titulo || !mensaje || !franja || !formulario || !campo || !cambiar) return;

  const clave = "bingosanVisitorName";
  const obtenerSaludo = () => {
    const hora = new Date().getHours();
    if (hora >= 5 && hora < 12) return "¡Buenos días!";
    if (hora >= 12 && hora < 19) return "¡Buenas tardes!";
    return "¡Buenas noches!";
  };

  const mostrarNombre = nombre => {
    franja.textContent = obtenerSaludo().toLocaleUpperCase("es");
    titulo.textContent = nombre ? obtenerSaludo() + " " + nombre + "!" : "¡Bienvenido a EL BINGOSAN!";
    mensaje.textContent = nombre
      ? "Qué bueno tenerte por aquí. ¡Suerte y bendiciones!"
      : "Comparte un momento de suerte con nuestra comunidad.";
    formulario.hidden = Boolean(nombre);
    cambiar.hidden = !nombre;
    campo.value = "";
  };

  let nombreGuardado = "";
  try {
    nombreGuardado = (localStorage.getItem(clave) || "").trim().slice(0, 24);
  } catch (error) {
    // La bienvenida sigue funcionando aunque el navegador bloquee el almacenamiento.
  }
  mostrarNombre(nombreGuardado);

  formulario.addEventListener("submit", event => {
    event.preventDefault();
    const nombre = campo.value.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!nombre) {
      campo.focus();
      return;
    }
    try {
      localStorage.setItem(clave, nombre);
    } catch (error) {
      // El nombre se muestra durante esta visita aunque no pueda guardarse.
    }
    mostrarNombre(nombre);
  });

  cambiar.addEventListener("click", () => {
    try {
      localStorage.removeItem(clave);
    } catch (error) {
      // No impedir que el visitante vuelva a escribir su nombre.
    }
    mostrarNombre("");
    campo.focus();
  });
})();