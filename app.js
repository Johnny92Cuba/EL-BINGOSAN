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
