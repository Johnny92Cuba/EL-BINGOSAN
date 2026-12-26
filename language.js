/* EL BINGOSAN · detección automática de idioma y traducción de la página */
(() => {
  "use strict";

  const selector = document.getElementById("bingosanLanguage");
  const idiomas = ["es", "en", "pt"];
  const detectarIdioma = () => {
    const preferencias = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || "es"];
    for (const preferencia of preferencias) {
      const idioma = String(preferencia).toLowerCase().split("-")[0];
      if (idiomas.includes(idioma)) return idioma;
    }
    return "es";
  };

  let preferencia = "auto";
  try {
    preferencia = localStorage.getItem("bingosanLanguage") || "auto";
  } catch (error) {
    // Se usa la detección del navegador si el almacenamiento está bloqueado.
  }
  const idioma = preferencia === "auto" ? detectarIdioma() : preferencia;
  document.documentElement.lang = idioma;

  const establecerCookie = valor => {
    const expiracion = new Date(Date.now() + 365 * 864e5).toUTCString();
    document.cookie = "googtrans=" + (valor ? "/es/" + valor : "") +
      "; expires=" + (valor ? expiracion : "Thu, 01 Jan 1970 00:00:00 GMT") + "; path=/; SameSite=Lax";
  };

  if (idioma === "es") establecerCookie("");
  else establecerCookie(idioma);

  if (selector) {
    selector.value = preferencia;
    selector.addEventListener("change", () => {
      const nuevo = idiomas.includes(selector.value) ? selector.value : "auto";
      try {
        localStorage.setItem("bingosanLanguage", nuevo);
      } catch (error) {
        // La selección se aplica igualmente durante esta visita mediante la cookie.
      }
      const destino = nuevo === "auto" ? detectarIdioma() : nuevo;
      establecerCookie(destino === "es" ? "" : destino);
      window.location.reload();
    });
  }

  window.googleTranslateElementInit = () => {
    if (!window.google || !window.google.translate || !document.getElementById("google_translate_element")) return;
    new window.google.translate.TranslateElement({
      pageLanguage: "es",
      includedLanguages: "en,pt",
      autoDisplay: false
    }, "google_translate_element");
  };

  const script = document.createElement("script");
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  script.async = true;
  script.onerror = () => console.warn("El servicio de traducción no está disponible; se muestra el idioma original.");
  document.head.appendChild(script);
})();
