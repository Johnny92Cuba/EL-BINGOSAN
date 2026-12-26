(() => {
  const ticket = document.getElementById("scratchTicket");
  const numbersBox = document.getElementById("scratchNumbers");
  const canvas = document.getElementById("scratchCover");
  const playButton = document.getElementById("scratchPlay");
  const status = document.getElementById("scratchStatus");
  const hint = document.getElementById("scratchHint");
  const win = document.getElementById("scratchWin");
  let currentNumbers = [];
  let isWinner = false;
  let drawing = false;
  let revealed = false;
  let ctx;
  let cooldownTimer = null;
  const winnerChoices = document.getElementById("scratchWinnerChoices");
  const cashChoice = document.getElementById("scratchCashChoice");
  const vipChoice = document.getElementById("scratchVipChoice");
  const choiceNote = document.getElementById("scratchChoiceNote");
  const countdown = document.getElementById("scratchCountdown");
  const whatsappNumber = "5548988339871";

  function startCooldown(seconds) {
    if (cooldownTimer) clearInterval(cooldownTimer);
    let remaining = Math.max(0, Number(seconds) || 0);
    const update = () => {
      if (remaining <= 0) {
        clearInterval(cooldownTimer);
        cooldownTimer = null;
        playButton.hidden = false;
        playButton.disabled = false;
        playButton.textContent = "🎫 JUGAR DE NUEVO";
        message("¡Ya pasaron 24 horas! Puedes obtener un nuevo boleto.");
        return;
      }
      const hours = Math.floor(remaining / 3600);
      const minutes = Math.floor((remaining % 3600) / 60);
      const secondsLeft = remaining % 60;
      const clock = String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + ":" + String(secondsLeft).padStart(2, "0");
      countdown.querySelector(".scratch-countdown-time").textContent = clock;
      message("Ya jugaste. Podrás volver a jugar en " + clock + ".");
      remaining--;
    };
    update();
    cooldownTimer = setInterval(update, 1000);
  }

  function message(text) { status.textContent = text; }

  async function request(url, options) {
    const response = await fetch(url, { cache: "no-store", ...options });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "No se pudo conectar con el juego.");
    return data;
  }

  function paintCover() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const gradient = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    gradient.addColorStop(0, "#77736a");
    gradient.addColorStop(.35, "#d9d5c9");
    gradient.addColorStop(.7, "#8c887e");
    gradient.addColorStop(1, "#c9c4b7");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = "rgba(30,28,24,.16)";
    for (let i = 0; i < 850; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * rect.width, Math.random() * rect.height, Math.random() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#24211b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 19px Arial";
    ctx.fillText("RASPA AQUÍ ✨", rect.width / 2, rect.height / 2);
    ctx.font = "700 10px Arial";
    ctx.fillText("DESCUBRE TUS NÚMEROS", rect.width / 2, rect.height / 2 + 26);
    ctx.globalCompositeOperation = "destination-out";
  }

  function renderGame(data) {
    currentNumbers = data.numbers || [];
    isWinner = !!data.winner;
    const savedReveal = localStorage.getItem("bingosan_raspa_revealed_" + currentNumbers.join("-")) === "1";
    revealed = savedReveal;
    winnerChoices.classList.remove("show");
    choiceNote.classList.remove("show");
    numbersBox.innerHTML = currentNumbers.map(n => '<span class="scratch-number">' + String(n).replace(/[^0-9]/g, "") + '</span>').join("");
    ticket.hidden = savedReveal;
    hint.hidden = savedReveal;
    countdown.hidden = !savedReveal;
    win.classList.remove("show");
    canvas.classList.remove("is-gone");
    if (!savedReveal) requestAnimationFrame(paintCover);
    else canvas.classList.add("is-gone");
    playButton.hidden = true;
    message(data.alreadyPlayed ? "Ya jugaste en las últimas 24 horas." : "¡Boleto creado! Raspa la tarjeta para descubrir tus números.");
    startCooldown(data.remainingSeconds);
    if (savedReveal) showCompletedState();
  }

  function showCompletedState() {
    ticket.hidden = true;
    hint.hidden = true;
    countdown.hidden = false;
    if (isWinner) {
      win.innerHTML = "🎉 ¡FELICIDADES! ¡COMBINACIÓN GANADORA!<br>Has ganado 2.000 CUP.<br><small>Johnny92 verificará tu boleto y coordinará la entrega.</small>";
      win.classList.add("show");
      winnerChoices.classList.add("show");
      choiceNote.classList.add("show");
    } else {
      win.classList.remove("show");
      winnerChoices.classList.remove("show");
      choiceNote.classList.remove("show");
    }
  }

  function revealCard() {
    if (revealed) return;
    revealed = true;
    localStorage.setItem("bingosan_raspa_revealed_" + currentNumbers.join("-"), "1");
    canvas.classList.add("is-gone");
    hint.hidden = true;
    ticket.hidden = true;
    countdown.hidden = false;
    message("Ya descubriste tu boleto. Podrás volver a jugar cuando termine la cuenta regresiva.");
    if (isWinner) {
      win.innerHTML = "🎉 ¡FELICIDADES! ¡COMBINACIÓN GANADORA!<br>Has ganado 2.000 CUP.<br><small>Johnny92 verificará tu boleto y coordinará la entrega.</small>";
      win.classList.add("show");
      winnerChoices.classList.add("show");
      choiceNote.classList.add("show");
    } else {
      winnerChoices.classList.remove("show");
      choiceNote.classList.remove("show");
      win.innerHTML = "🍀 Gracias por jugar. ¡Mucha suerte en la próxima!";
      win.classList.add("show");
    }
  }

  function scratchAt(event) {
    if (!drawing || revealed || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  function scratchedEnough() {
    if (!ctx || revealed) return;
    const rect = canvas.getBoundingClientRect();
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const step = Math.max(4, Math.floor(Math.min(canvas.width, canvas.height) / 80)) * 4;
    let clear = 0;
    let total = 0;
    for (let i = 3; i < pixels.length; i += step) {
      total++;
      if (pixels[i] < 80) clear++;
    }
    if (total && clear / total > .38) revealCard();
  }

  canvas.addEventListener("pointerdown", event => {
    if (revealed) return;
    drawing = true;
    canvas.setPointerCapture?.(event.pointerId);
    scratchAt(event);
  });
  canvas.addEventListener("pointermove", event => {
    if (!drawing) return;
    scratchAt(event);
  });
  canvas.addEventListener("pointerup", () => { drawing = false; scratchedEnough(); });
  canvas.addEventListener("pointercancel", () => { drawing = false; scratchedEnough(); });

  async function sendWinnerChoice(choice) {
    cashChoice.disabled = true;
    vipChoice.disabled = true;
    message("Registrando tu elección y verificando el boleto...");
    try {
      const result = await request("/api/raspa-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice })
      });
      const numbers = currentNumbers.join(" - ");
      const selected = choice === "dinero" ? "RETIRAR EL PREMIO DE 2.000 CUP" : "RECIBIR UN MES DE ACCESO AL GRUPO VIP EN LUGAR DEL DINERO";
      const messageText = "Hola Johnny92. ¡Gané en Raspa y Gana de EL BINGOSAN! Reclamación #" + result.claim.id + ". Mi boleto: " + numbers + ". Mi decisión: " + selected + ". Solicito verificar mi premio y coordinar la entrega.";
      const url = "https://wa.me/" + whatsappNumber + "?text=" + encodeURIComponent(messageText);
      message("¡Elección registrada! Ahora envía el mensaje de WhatsApp para avisar a Johnny92.");
      window.open(url, "_blank", "noopener");
    } catch (error) {
      message(error.message);
      cashChoice.disabled = false;
      vipChoice.disabled = false;
    }
  }

  cashChoice.addEventListener("click", () => sendWinnerChoice("dinero"));
  vipChoice.addEventListener("click", () => sendWinnerChoice("vip"));

  playButton.addEventListener("click", async () => {
    playButton.disabled = true;
    message("Preparando tu boleto...");
    try {
      const data = await request("/api/raspa", { method: "POST" });
      renderGame(data);
    } catch (error) {
      message(error.message);
      playButton.disabled = false;
    }
  });

  (async () => {
    try {
      const data = await request("/api/raspa");
      if (data.played) renderGame({ ...data, alreadyPlayed: true });
      else if (data.paused) {
        playButton.hidden = true;
        countdown.hidden = true;
        message("🏆 ¡Ya tenemos un ganador! El juego está temporalmente cerrado. Johnny92 anunciará el próximo boleto.");
      } else message("Puedes jugar una vez cada 24 horas por dirección IP. Pulsa «Jugar hoy» para comenzar.");
    } catch (error) {
      message(error.message);
      playButton.disabled = true;
    }
  })();

  window.addEventListener("resize", () => {
    if (ticket.hidden || revealed) return;
    paintCover();
  });
})();