/* EL BINGOSAN · SERVICE WORKER ROBUSTO · ACTUALIZACIÓN 20270101 */
const CACHE_NAME = "bingosan-20270101";
const ARCHIVOS = [
  "/", "/index.html", "/styles.css", "/app.js",
  "/admin.html", "/admin.js", "/vip.html", "/vip.js",
  "/raspa.html", "/raspa.js", "/matrix.js", "/welcome.js",
  "/language.js", "/manifest.webmanifest"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Un archivo opcional que falle no debe impedir instalar el Service Worker.
    await Promise.allSettled(ARCHIVOS.map(async ruta => {
      const respuesta = await fetch(ruta, { cache: "no-store" });
      if (respuesta.ok) await cache.put(ruta, respuesta);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const claves = await caches.keys();
    await Promise.all(claves.filter(clave => clave.startsWith("bingosan-") && clave !== CACHE_NAME)
      .map(clave => caches.delete(clave)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const solicitud = event.request;
  const url = new URL(solicitud.url);
  if (solicitud.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/api/")) return;

  event.respondWith((async () => {
    try {
      // Evita reutilizar JavaScript/CSS antiguo desde la caché HTTP del navegador.
      const respuesta = await fetch(solicitud, { cache: "no-store" });
      if (respuesta && respuesta.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(solicitud, respuesta.clone());
      }
      return respuesta;
    } catch (error) {
      const cacheado = await caches.match(solicitud, { ignoreSearch: true }) ||
        await caches.match(url.pathname);
      if (cacheado) return cacheado;
      if (solicitud.mode === "navigate") {
        const inicio = await caches.match("/index.html");
        if (inicio) return inicio;
      }
      return new Response("Recurso temporalmente no disponible.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
      });
    }
  })());
});
