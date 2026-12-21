const feed=document.getElementById("feed");let selected="todos";document.getElementById("year").textContent=new Date().getFullYear();
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");selected=b.dataset.state;load()}));
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function load(){feed.innerHTML='<div class="empty">Cargando pronósticos...</div>';try{const r=await fetch("/api/pronosticos");if(!r.ok)throw Error("HTTP "+r.status);const data=await r.json();const items=(Array.isArray(data)?data:data.pronosticos||[]).filter(x=>x.tipo!=="vip"&&(selected==="todos"||x.estado===selected||x.categoria_estado===selected));document.getElementById("updated").textContent=items.length+" publicaciones";feed.innerHTML=items.length?items.map(x=>`<article class="forecast"><span class="tag">${esc(x.estado||x.loteria||"Lotería")}</span><h3>${esc(x.categoria)}</h3><div class="numbers">${esc(x.numeros)}</div><p class="meta">${esc(x.fecha||"")}</p></article>`).join(""):'<div class="empty">Todavía no hay pronósticos públicos publicados.</div>'}catch(e){feed.innerHTML='<div class="empty">No se pudieron cargar los pronósticos. Revisa la conexión con la API.</div>'}}
load();

// CONTADOR DE VISITAS EN VIVO (páginas vistas)
const liveVisits=document.getElementById("liveVisits");
async function refreshLiveVisits(){
  if(!liveVisits)return;
  try{
    const response=await fetch("/api/visitas",{cache:"no-store"});
    if(!response.ok)throw new Error("No se pudo consultar el contador");
    const data=await response.json();
    liveVisits.textContent=Number(data.total||0).toLocaleString("es-ES");
  }catch(error){liveVisits.textContent="—";}
}
async function registerPageView(){
  try{await fetch("/api/visitas",{method:"POST",cache:"no-store"});}catch(error){}
  refreshLiveVisits();
}
registerPageView();
window.setInterval(refreshLiveVisits,10000);


// GUÍA PÚBLICA: SIGNIFICADOS SIMBÓLICOS DEL 00 AL 99
(function initNumberMeanings(){
  const meanings=["Inicio, nuevas oportunidades y caminos por abrir.","La pareja, la unión y el equilibrio.","Creatividad, expresión y comunicación.","Estabilidad, orden y bases firmes.","Cambios, movimiento y libertad.","Amor, familia y armonía.","Intuición, reflexión y búsqueda interior.","Abundancia, esfuerzo y prosperidad.","Cierres, aprendizaje y renovación.","Comienzos, iniciativa y decisión.","Dualidad, acuerdos y cooperación.","Inspiración, alegría y sociabilidad.","Trabajo constante y disciplina.","Paciencia, estructura y responsabilidad.","Transformación y adaptación.","Protección, hogar y afecto.","Esperanza, confianza y nuevos planes.","Fortaleza, perseverancia y avance.","Sabiduría, observación y prudencia.","Éxito, reconocimiento y metas.","Amistad, apoyo y compañerismo.","Justicia, equilibrio y decisiones.","Energía, entusiasmo y acción.","Suerte, oportunidades y optimismo.","Familia, unión y raíces.","Aprendizaje, estudio y descubrimiento.","Paciencia, serenidad y calma.","Viajes, cambios y movimiento.","Prosperidad, administración y logros.","Lealtad, compromiso y confianza.","Creatividad, talento y expresión.","Orden, planificación y constancia.","Encuentros, alianzas y colaboración.","Valentía, iniciativa y superación.","Alegría, celebración y buenas noticias.","Responsabilidad, cuidado y protección.","Intuición, sueños y sensibilidad.","Independencia, decisión y libertad.","Equilibrio, paz y reconciliación.","Ambición, progreso y determinación.","Renovación, limpieza y nuevos comienzos.","Comunicación, mensajes y noticias.","Paciencia, madurez y experiencia.","Movimiento, aventura y exploración.","Amor propio, armonía y belleza.","Trabajo, esfuerzo y recompensa.","Unión, acuerdos y sociedad.","Fe, esperanza y confianza.","Cambios positivos y crecimiento.","Cierre de etapa y preparación.","Dinero, recursos y estabilidad material.","Hogar, familia y tranquilidad.","Ideas, ingenio e imaginación.","Protección, seguridad y respaldo.","Éxito después del esfuerzo.","Decisiones importantes y nuevos rumbos.","Amistad sincera y solidaridad.","Energía, pasión y motivación.","Sabiduría, silencio y reflexión.","Oportunidad inesperada y sorpresa.","Paciencia ante los retos y resistencia.","Liderazgo, autoridad y firmeza.","Armonía entre mente y corazón.","Viaje, distancia y reencuentro.","Celebración, alegría y unión.","Disciplina, rutina y organización.","Cambios de ambiente y adaptación.","Fortuna, abundancia y expansión.","Aprendizaje a través de la experiencia.","Perdón, reconciliación y paz.","Fuerza interior y determinación.","Nuevos proyectos y creatividad.","Protección espiritual y confianza.","Trabajo en equipo y cooperación.","Reconocimiento y recompensa.","Equilibrio familiar y afecto.","Verdad, claridad y sinceridad.","Movimiento rápido y noticias.","Paciencia, espera y preparación.","Triunfo, logro y satisfacción.","Concentración, enfoque y propósito.","Generosidad, ayuda y solidaridad.","Renacer, transformación y cambio.","Prosperidad compartida y acuerdos.","Intuición, misterio y profundidad.","Estabilidad, seguridad y constancia.","Aventura, curiosidad y descubrimiento.","Amor, ternura y cercanía.","Metas altas y superación personal.","Cierre favorable y nuevos horizontes.","Orden, responsabilidad y compromiso.","Inspiración, arte y sensibilidad.","Decisión, coraje y acción.","Paz interior y equilibrio.","Alegría, suerte y celebración.","Unión, confianza y apoyo mutuo.","Renovación, energía y vitalidad.","Paciencia, sabiduría y buen juicio.","Abundancia, éxito y plenitud.","Comienzo de ciclo y oportunidad."];
  const input=document.getElementById("numberMeaningInput");
  const searchButton=document.getElementById("searchNumberMeaning");
  const result=document.getElementById("numberMeaningResult");
  const grid=document.getElementById("numberMeaningGrid");
  if(!input||!searchButton||!result||!grid)return;
  function showMeaning(value){
    const raw=String(value).trim();
    if(!/^\\d{1,2}$/.test(raw)){result.innerHTML='<span class="number-result-placeholder">Escribe un número válido del 00 al 99.</span>';return;}
    const number=Number(raw);
    if(number<0||number>99){result.innerHTML='<span class="number-result-placeholder">El número debe estar entre 00 y 99.</span>';return;}
    const key=String(number).padStart(2,"0");
    result.innerHTML='<span class="number-meaning-number">'+key+'</span><span class="number-meaning-text">'+meanings[number]+'</span>';
    input.value=key;
    grid.querySelectorAll("button").forEach(button=>button.classList.toggle("active",button.dataset.number===key));
  }
  for(let number=0;number<100;number++){
    const key=String(number).padStart(2,"0");
    const button=document.createElement("button");
    button.type="button";button.textContent=key;button.dataset.number=key;
    button.setAttribute("aria-label","Consultar significado del "+key);
    button.addEventListener("click",()=>showMeaning(key));
    grid.appendChild(button);
  }
  searchButton.addEventListener("click",()=>showMeaning(input.value));
  input.addEventListener("keydown",event=>{if(event.key==="Enter")showMeaning(input.value);});
})();
