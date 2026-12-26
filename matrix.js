/* EL BINGOSAN · FONDO MATRIX ANIMADO
   Efecto decorativo ligero; no interviene con los controles ni el contenido. */
(() => {
  const reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion || document.getElementById("matrixRainLayer")) return;

  const canvas = document.createElement("canvas");
  canvas.id = "matrixRainLayer";
  canvas.className = "matrix-rain-layer";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) {
    canvas.remove();
    return;
  }

  const glyphs = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZアイウエオカキクケコサシスセソタチツテトナニヌネノ";
  const fontSize = 17;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let columns = [];
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastFrame = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.ceil(width / fontSize);
    columns = Array.from({ length: count }, () =>
      Math.random() * (height / fontSize)
    );
  }

  function draw(timestamp) {
    if (document.hidden) {
      frame = 0;
      return;
    }
    if (timestamp - lastFrame < 48) {
      frame = requestAnimationFrame(draw);
      return;
    }
    lastFrame = timestamp;

    ctx.fillStyle = "rgba(3, 8, 6, 0.075)";
    ctx.fillRect(0, 0, width, height);
    ctx.font = fontSize + "px monospace";

    for (let i = 0; i < columns.length; i++) {
      const char = glyphs.charAt(Math.floor(Math.random() * glyphs.length));
      const x = i * fontSize;
      const y = columns[i] * fontSize;
      ctx.fillStyle = Math.random() > 0.985
        ? "rgba(190, 255, 205, 0.9)"
        : "rgba(35, 220, 95, 0.62)";
      ctx.fillText(char, x, y);

      if (y > height && Math.random() > 0.975) {
        columns[i] = 0;
      } else {
        columns[i] += 0.55 + Math.random() * 0.45;
      }
    }

    frame = requestAnimationFrame(draw);
  }

  function start() {
    if (!document.hidden && !frame) {
      lastFrame = 0;
      frame = requestAnimationFrame(draw);
    }
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  resize();
  start();
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
  });
})();
