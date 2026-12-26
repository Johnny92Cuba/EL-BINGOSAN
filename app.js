// CARGAR LOS VALORES EDITABLES DEL BOTÓN "DECENA Y TERMINAL DEL DÍA"
(async function loadDailyPickPublic() {
  try {
    const response = await fetch("/api/daily-pick", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    const date = document.getElementById("dailyPickPublicDate");
    const decena = document.getElementById("dailyPickPublicDecena");
    const terminal = document.getElementById("dailyPickPublicTerminal");
    if (date && data.fecha) {
      const [year, month, day] = data.fecha.split("-").map(Number);
      const parsed = new Date(year, month - 1, day);
      date.textContent = new Intl.DateTimeFormat("es-ES", {
        weekday: "long", day: "2-digit", month: "2-digit", year: "numeric"
      }).format(parsed).toLocaleUpperCase("es-ES");
    }
    if (decena) decena.textContent = data.decena;
    if (terminal) terminal.textContent = data.terminal;
  } catch (error) {
    console.error("No se pudo cargar la decena y terminal del día:", error);
  }
})();

const feed=document.getElementById("feed");let selected="todos";document.getElementById("year").textContent=new Date().getFullYear();
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");selected=b.dataset.state;load()}));
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function renderLotteryBalls(value){return String(value??"").split(/(\d+)/).map(part=>/^\d+$/.test(part)?'<span class="forecast-number-box">'+esc(part)+'</span>':esc(part)).join("")}
async function load(){feed.innerHTML='<div class="empty">Cargando pronósticos...</div>';try{const r=await fetch("/api/pronosticos");if(!r.ok)throw Error("HTTP "+r.status);const data=await r.json();const items=(Array.isArray(data)?data:data.pronosticos||[]).filter(x=>x.tipo!=="vip"&&(selected==="todos"||x.estado===selected||x.categoria_estado===selected));document.getElementById("updated").textContent=items.length+" publicaciones";feed.innerHTML=items.length?items.map(x=>{const isQuincenal=/quincenal/i.test(String(x.categoria||""));return `<article class="forecast ${/decena|terminal/i.test(String(x.categoria||"")+" "+String(x.numeros||""))?"forecast-decena-terminal":""}"><div class="public-forecast-label"><span aria-hidden="true">✦</span> PRONÓSTICO PÚBLICO <span aria-hidden="true">✦</span></div><div class="public-forecast-markets">FLORIDA <span>•</span> GEORGIA <span>•</span> NEW YORK</div><span class="tag">${esc(x.estado||x.loteria||"Lotería")}</span><h3>${isQuincenal?"NÚMEROS A JUGAR DEL 16 AL 31 DE DICIEMBRE":esc(x.categoria)}</h3>${isQuincenal?'<p style="margin:14px 0;color:#e6c36a;font-size:13px;font-weight:700;">Consulta el acceso directo al pronóstico quincenal debajo de los pronósticos públicos.</p>':'<div class="numbers">'+renderLotteryBalls(x.numeros)+'</div>'}<p class="meta">${esc(x.fecha||"")}</p></article>`}).join(""):'<div class="empty">Todavía no hay pronósticos públicos publicados.</div>'}catch(e){feed.innerHTML='<div class="empty">No se pudieron cargar los pronósticos. Revisa la conexión con la API.</div>'}}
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

 
// RESULTADOS OFICIALES: AGRUPADOS POR FECHA Y DÍA DE LA SEMANA
(async function loadOfficialResults(){
  const feed=document.getElementById("resultsFeed");
  const updated=document.getElementById("resultsUpdated");
  if(!feed)return;
  try{
    const response=await fetch("/api/resultados",{cache:"no-store"});
    if(!response.ok)throw new Error("HTTP "+response.status);
    const results=await response.json();
    if(!Array.isArray(results)||!results.length){
      feed.innerHTML='<div class="empty">Todavía no hay resultados publicados.</div>';
      if(updated)updated.textContent="Sin resultados publicados";
      return;
    }
    const groups=new Map();
    results.forEach(item=>{
      const date=String(item.fecha||"Sin fecha");
      if(!groups.has(date))groups.set(date,[]);
      groups.get(date).push(item);
    });
    const dayFormatter=new Intl.DateTimeFormat("es-ES",{weekday:"long"});
    const dateFormatter=new Intl.DateTimeFormat("es-ES",{day:"2-digit",month:"long",year:"numeric"});
    feed.innerHTML=Array.from(groups.entries()).map(([date,items])=>{
      const parsed=/^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+"T12:00:00"):null;
      const weekday=parsed?dayFormatter.format(parsed):"Fecha pendiente";
      const fullDate=parsed?dateFormatter.format(parsed):esc(date);
      return `<section class="result-day-group">
        <header class="result-day-heading">
          <span class="result-weekday">${esc(weekday)}</span>
          <span class="result-full-date">${esc(fullDate)}</span>
        </header>
        <div class="results-grid">${items.map(item=>{
          const parts=String(item.resultado||"").split("-");
          const numbersHtml=parts.length>=2
            ? `<span class="result-pick3">${esc(parts[0])}</span><span class="result-number-separator">-</span><span class="result-other-numbers">${parts.slice(1).map(esc).join("-")}</span>`
            : `<span class="result-pick3">${esc(item.resultado)}</span>`;
          return `
          <article class="result-card">
            <div class="result-card-top"><span class="result-lottery"><img class="result-lottery-logo" src="${String(item.estado||"").toLowerCase().includes("flor")?"/assets/Quatro%20logos%20da%20Loteria%20da%20Fl%C3%B3rida%20animados.gif":String(item.estado||"").toLowerCase().includes("geor")?"/assets/Anima%C3%A7%C3%A3o%20da%20Loteria%20da%20Ge%C3%B3rgia%20em%20Festa.gif":String(item.estado||"").toLowerCase().includes("new")?"/assets/Anima%C3%A7%C3%A3o%20da%20Loteria%20de%20Nova%20York%20com%20Fogos.gif":""}" alt="Logo animado de ${esc(item.estado||"lotería")}" loading="lazy"><span>${esc(item.estado)}</span></span></div>
            <h3>${esc(item.sorteo||"Resultado")}</h3>
            <div class="result-numbers">${numbersHtml}</div>
          </article>`;
        }).join("")}</div>
      </section>`;
    }).join("");
    if(updated)updated.textContent=groups.size+" días con resultados";
  }catch(error){
    feed.innerHTML='<div class="empty">No se pudieron cargar los resultados oficiales.</div>';
    if(updated)updated.textContent="Conexión no disponible";
  }
})();



// HISTORIAL FLORIDA 2026: lectura en la página de los PDF oficiales Pick 3 y Pick 4.
(function(){
  const month=document.getElementById("flHistoryMonth");
  const refresh=document.getElementById("flHistoryRefresh");
  const toggle=document.getElementById("flHistoryToggle");
  const content=document.getElementById("flHistoryContent");
  const status=document.getElementById("flHistoryStatus");
  const table=document.getElementById("flHistoryTable");
  if(!month||!refresh||!toggle||!content||!status||!table)return;
  const PDFJS_VERSION="3.11.174";
  const YEAR_START="2026-01-01";
  let allRows=[];
  let loading=false;
  const setStatus=(title,message)=>{
    status.querySelector("strong").textContent=title;
    status.querySelector("span").textContent=message;
  };
  const loadPdfJs=()=>{
    if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
    return new Promise((resolve,reject)=>{
      const existing=document.querySelector('script[data-fl-pdfjs="1"]');
      if(existing){
        existing.addEventListener("load",()=>window.pdfjsLib?resolve(window.pdfjsLib):reject(new Error("No se pudo iniciar el lector PDF.")),{once:true});
        existing.addEventListener("error",()=>reject(new Error("No se pudo cargar el lector PDF.")),{once:true});
        return;
      }
      const script=document.createElement("script");
      script.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/"+PDFJS_VERSION+"/pdf.min.js";
      script.dataset.flPdfjs="1";
      script.onload=()=>window.pdfjsLib?resolve(window.pdfjsLib):reject(new Error("El lector PDF no está disponible."));
      script.onerror=()=>reject(new Error("No se pudo cargar el lector PDF."));
      document.head.appendChild(script);
    });
  };
  const normalizeDigits=value=>value.replace(/\s|-/g,"");
  async function readGame(pdfjs,game){
    const response=await fetch("/api/florida-pdf?juego="+game,{cache:"no-store"});
    if(!response.ok)throw new Error("No se pudo descargar el archivo oficial Pick "+game+" (HTTP "+response.status+").");
    const bytes=new Uint8Array(await response.arrayBuffer());
    const pdf=await pdfjs.getDocument({data:bytes}).promise;
    const found=[];
    const digitGroup=game==="3"?"(\\d(?:\\s*-\\s*\\d){2})":"(\\d(?:\\s*-\\s*\\d){3})";
    const rowPattern=new RegExp("(\\d{1,2}/\\d{1,2}/\\d{4})\\s+"+digitGroup+"\\s+FB\\s+\\d\\s+"+digitGroup+"\\s+FB\\s+\\d","g");
    for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
      const page=await pdf.getPage(pageNo);
      const content=await page.getTextContent();
      const text=content.items.map(item=>item.str).join(" ").replace(/\s+/g," ");
      let oldestRowDate="9999-99-99";
      for(const match of text.matchAll(rowPattern)){
        const parts=match[1].split("/");
        const date=parts[2]+"-"+parts[0].padStart(2,"0")+"-"+parts[1].padStart(2,"0");
        if(date<oldestRowDate)oldestRowDate=date;
        if(date>=YEAR_START&&date<"2027-01-01"){
          found.push({date,midday:normalizeDigits(match[2]),evening:normalizeDigits(match[3])});
        }
      }
      if(oldestRowDate<YEAR_START)break;
    }
    if(!found.length)throw new Error("No se reconocieron filas del archivo oficial Pick "+game+".");
    return found;
  }
  function render(){
    const selected=month.value;
    const rows=allRows.filter(row=>selected==="all"||Number(row.date.slice(5,7))-1===Number(selected));
    if(!rows.length){
      table.innerHTML='<div class="fl-history-loading">No hay resultados disponibles para este mes.</div>';
      return;
    }
    const fmt=new Intl.DateTimeFormat("es-ES",{day:"2-digit",month:"long",year:"numeric",timeZone:"UTC"});
    const pair=(p3,p4)=>{
      const three=p3||"—";
      const four=String(p4||"");
      const fourDisplay=four.length===4?four.slice(0,2)+"-"+four.slice(2):four||"—";
      return three+"-"+fourDisplay;
    };
    table.innerHTML='<div class="fl-history-days">'+
      rows.map(row=>'<section class="fl-history-day"><h3>'+fmt.format(new Date(row.date+"T12:00:00Z"))+'</h3><div class="fl-history-periods"><div class="fl-history-period fl-history-midday"><h4>☀️ MEDIODÍA</h4><strong class="fl-history-number">'+pair(row.p3m,row.p4m)+'</strong></div><div class="fl-history-period fl-history-night"><h4>🌙 NOCHE</h4><strong class="fl-history-number">'+pair(row.p3e,row.p4e)+'</strong></div></div></section>').join("")+
      '</div><div class="fl-history-count">'+rows.length+' días mostrados · '+allRows.length+' días cargados</div>';
  }
  async function load(){
    if(loading)return;
    loading=true;refresh.disabled=true;refresh.textContent="CARGANDO…";
    table.innerHTML='<div class="fl-history-loading">Descargando y leyendo los archivos oficiales…</div>';
    setStatus("CONECTANDO CON FLORIDA LOTTERY","Leyendo los historiales oficiales de Pick 3 y Pick 4. Los resultados aparecerán aquí, sin abrir otras páginas.");
    try{
      const pdfjs=await loadPdfJs();
      pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/"+PDFJS_VERSION+"/pdf.worker.min.js";
      const [p3,p4]=await Promise.all([readGame(pdfjs,"3"),readGame(pdfjs,"4")]);
      const merged=new Map();
      p3.forEach(row=>{const item=merged.get(row.date)||{date:row.date};item.p3m=row.midday;item.p3e=row.evening;merged.set(row.date,item);});
      p4.forEach(row=>{const item=merged.get(row.date)||{date:row.date};item.p4m=row.midday;item.p4e=row.evening;merged.set(row.date,item);});
      allRows=[...merged.values()].sort((a,b)=>b.date.localeCompare(a.date));
      if(!allRows.length)throw new Error("Los archivos oficiales no contienen resultados de 2026.");
      render();
      const last=allRows[0].date;
      setStatus("HISTORIAL CARGADO · "+allRows.length+" DÍAS","Fuente oficial consultada. Última fecha disponible en los archivos: "+last+". Pulsa ACTUALIZAR para volver a consultar.");
    }catch(error){
      console.error("Historial Florida:",error);
      table.innerHTML='<div class="fl-history-loading">No se pudo cargar el historial. '+String(error.message||error)+'</div>';
      setStatus("NO SE PUDO CARGAR","Comprueba tu conexión y vuelve a pulsar ACTUALIZAR. No se mostrarán números que no hayan podido verificarse.");
    }finally{
      loading=false;refresh.disabled=false;refresh.textContent="↻ ACTUALIZAR";
    }
  }
  toggle.addEventListener("click",()=>{
    const isOpen=toggle.getAttribute("aria-expanded")==="true";
    content.hidden=isOpen;
    toggle.setAttribute("aria-expanded",String(!isOpen));
    toggle.textContent=isOpen?"＋ VER RESULTADOS":"− CERRAR RESULTADOS";
  });
  month.addEventListener("change",()=>{if(allRows.length)render();});
  refresh.addEventListener("click",load);
  load();
})();
