const feed=document.getElementById("feed");let selected="todos";document.getElementById("year").textContent=new Date().getFullYear();
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");selected=b.dataset.state;load()}));
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderLotteryBalls(value){return esc(value)}
async function load(){feed.innerHTML='<div class="empty">Cargando pronósticos...</div>';const quincenalSpot=document.getElementById("quincenalSpot");if(quincenalSpot)quincenalSpot.innerHTML='<div class="empty">Cargando Quincenal...</div>';try{const r=await fetch("/api/pronosticos");if(!r.ok)throw Error("HTTP "+r.status);const data=await r.json();const all=(Array.isArray(data)?data:data.pronosticos||[]).filter(x=>x.tipo!=="vip");const quincenal=all.filter(x=>/quincenal/i.test(String(x.categoria||"")));const items=all.filter(x=>!/quincenal/i.test(String(x.categoria||""))&&(selected==="todos"||x.estado===selected||x.categoria_estado===selected));document.getElementById("updated").textContent=items.length+" pronósticos";if(quincenalSpot){quincenalSpot.innerHTML=quincenal.length?quincenal.map(x=>'<article class="forecast quincenal-feature-card"><span class="tag">👑 PRONÓSTICO ESPECIAL</span><h2>EL QUINCENAL · DEL 16 AL 31 DE DICIEMBRE</h2><img src="/assets/IMG-20261216-WA0155(1).jpg" alt="Pronóstico Quincenal del 16 al 31 de diciembre" loading="lazy"><p class="meta">'+esc(x.fecha||"")+'</p></article>').join(""):'<div class="empty">El Quincenal no está publicado en este momento.</div>'}feed.innerHTML=items.length?items.map(x=>`<article class="forecast ${/decena|terminal/i.test(String(x.categoria||"")+" "+String(x.numeros||""))?"forecast-decena-terminal":""}"><span class="tag">${esc(x.estado||x.loteria||"Lotería")}</span><h3>${esc(x.categoria)}</h3><div class="numbers">${renderLotteryBalls(x.numeros)}</div><p class="meta">${esc(x.fecha||"")}</p></article>`).join(""):'<div class="empty">Todavía no hay otros pronósticos públicos publicados.</div>'}catch(e){feed.innerHTML='<div class="empty">No se pudieron cargar los pronósticos. Revisa la conexión con la API.</div>';if(quincenalSpot)quincenalSpot.innerHTML='<div class="empty">No se pudo cargar el Quincenal.</div>'}}
load();

// CONTADOR DE VISITAS EN VIVO (páginas vistas)
const liveVisits=document.getElementById("liveVisits");
async function refreshLiveVisits(){
  if(!liveVisits || document.visibilityState==="hidden")return;
  try{
    const response=await fetch("/api/visitas",{cache:"no-store"});
    if(!response.ok)throw new Error("No se pudo consultar el contador");
    const data=await response.json();
    liveVisits.textContent=Number(data.total||0).toLocaleString("es-ES");
  }catch(error){liveVisits.textContent="—";}
}
async function registerPageView(){
  try{
    const response=await fetch("/api/visitas",{method:"POST",cache:"no-store"});
    if(!response.ok)throw new Error("No se pudo registrar la visita");
    const data=await response.json();
    if(liveVisits)liveVisits.textContent=Number(data.total||0).toLocaleString("es-ES");
  }catch(error){refreshLiveVisits();}
}
registerPageView();
window.setInterval(refreshLiveVisits,60000);
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible")refreshLiveVisits();
});

 
// ESTADÍSTICAS AUTOMÁTICAS DE LOTERÍA
(function(){
  const period=document.getElementById("statsPeriod");
  const lottery=document.getElementById("statsLottery");
  const grid=document.getElementById("statsGrid");
  const notice=document.getElementById("statsNotice");
  const updated=document.getElementById("statsUpdated");
  const source=document.getElementById("statsSource");
  const refresh=document.getElementById("refreshStats");
  if(!period||!lottery||!grid||!notice)return;
  function card(title,body){return '<article class="stats-card"><h3>'+title+'</h3>'+body+'</article>'}
  async function loadStats(){
    if(!["ny","fl","ga"].includes(lottery.value)){
      notice.textContent="Esta fuente todavía no está conectada. No mostraremos cifras estimadas ni resultados inventados.";
      grid.innerHTML="";
      return;
    }
    notice.textContent="Consultando resultados históricos...";
    grid.innerHTML="";
    refresh.disabled=true;
    try{
      const response=await fetch("/api/estadisticas?estado="+encodeURIComponent(lottery.value)+"&dias="+encodeURIComponent(period.value),{cache:"no-store"});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||("HTTP "+response.status));
      if(!data.draws||!data.draws.length)throw new Error("No hay sorteos disponibles para este período.");
      const digits=data.digits;
      const hot=[...digits].sort((a,b)=>b.count-a.count).slice(0,3);
      const cold=[...digits].sort((a,b)=>a.count-b.count).slice(0,3);
      const overdue=[...digits].sort((a,b)=>b.missing-a.missing).slice(0,3);
      const pairs=data.pairs.slice(0,6);
      const topNumbers=Array.isArray(data.topNumbers)?data.topNumbers:[];
      const topNumbersHtml=topNumbers.length?'<div class="stats-numbers stats-top-picks">'+topNumbers.map((x,i)=>'<span class="stats-number"><small>#'+(i+1)+'</small><b>'+x.number+'</b><small>'+x.count+' veces</small></span>').join("")+'</div>':'<p class="stats-muted">Todavía no hay suficientes datos.</p>';
      const digitRows=list=>list.map(x=>'<span class="stats-number"><b>'+x.digit+'</b><small>'+x.count+' apariciones</small></span>').join("");
      grid.innerHTML=
        card("⭐ 5 NÚMEROS DESTACADOS · POR FRECUENCIA",topNumbersHtml)+
        card("🔥 DÍGITOS CALIENTES",'<div class="stats-numbers">'+digitRows(hot)+'</div>')+
        card("❄️ DÍGITOS FRÍOS",'<div class="stats-numbers">'+digitRows(cold)+'</div>')+
        card("⏳ MÁS ATRASADOS",'<div class="stats-numbers">'+overdue.map(x=>'<span class="stats-number"><b>'+x.digit+'</b><small>'+x.missing+' sorteos sin salir</small></span>').join("")+'</div>')+
        card("🔗 PAREJAS MÁS REPETIDAS",'<div class="stats-pairs">'+(pairs.length?pairs.map(x=>'<span><b>'+x.pair+'</b> · '+x.count+'</span>').join(""):"Sin datos")+'</div>')+
        card("📊 FRECUENCIA DE DÍGITOS",'<div class="stats-bars">'+digits.map(x=>'<div class="stats-bar-row"><b>'+x.digit+'</b><span><i style="width:'+Math.round(x.count/Math.max(1,data.maxCount)*100)+'%"></i></span><small>'+x.count+'</small></div>').join("")+'</div>')+
        card("📅 MUESTRA ANALIZADA",'<strong class="stats-total">'+data.draws.length+'</strong><p class="stats-muted">resultados de mediodía y noche</p>');
      notice.textContent="Estadísticas calculadas correctamente.";
      updated.textContent="Actualizado: "+new Date(data.updatedAt).toLocaleString("es");
      source.textContent="Fuente: "+data.source+" · "+data.draws.length+" resultados analizados.";
    }catch(error){
      notice.textContent="No se pudieron cargar las estadísticas. "+error.message;
    }finally{refresh.disabled=false}
  }
  period.addEventListener("change",loadStats);
  lottery.addEventListener("change",loadStats);
  refresh.addEventListener("click",loadStats);
  window.loadBingosanStats = loadStats;
})();
