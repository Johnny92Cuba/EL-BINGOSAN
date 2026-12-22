const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=900, s-maxage=900"}});
const MONTHS={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function summarize(draws,days,source){
  if(!draws.length)throw new Error("La fuente no devolvió resultados para el período solicitado.");
  const counts=Array.from({length:10},(_,digit)=>({digit:String(digit),count:0,missing:draws.length}));
  const lastSeen=Array(10).fill(-1);
  const pairs={};
  draws.forEach((draw,index)=>{
    const n=draw.number;
    for(const char of n){const d=Number(char);counts[d].count++;if(lastSeen[d]===-1)lastSeen[d]=index;}
    for(const pair of [n.slice(0,2),n.slice(1,3)])pairs[pair]=(pairs[pair]||0)+1;
  });
  counts.forEach((item,d)=>item.missing=lastSeen[d]===-1?draws.length:lastSeen[d]);
  const pairList=Object.entries(pairs).map(([pair,count])=>({pair,count})).sort((a,b)=>b.count-a.count||a.pair.localeCompare(b.pair)).slice(0,8);
  return {source,updatedAt:new Date().toISOString(),periodDays:days,draws,digits:counts,pairs:pairList,maxCount:Math.max(...counts.map(x=>x.count))};
}
async function getNewYork(cutoff){
  const api=new URL("https://data.ny.gov/resource/6bmp-k4ic.json");
  api.searchParams.set("$select","draw_date,midday_daily,evening_daily");
  api.searchParams.set("$where","draw_date >= '"+cutoff+"T00:00:00'");
  api.searchParams.set("$order","draw_date DESC");api.searchParams.set("$limit","300");
  const response=await fetch(api.toString(),{headers:{"Accept":"application/json"},cf:{cacheTtl:900,cacheEverything:true}});
  if(!response.ok)throw new Error("La fuente de New York respondió "+response.status);
  const rows=await response.json(),draws=[];
  for(const row of rows)for(const session of ["midday_daily","evening_daily"]){
    const number=String(row[session]??"").replace(/\\D/g,"");
    if(number.length===3)draws.push({date:row.draw_date,session,number});
  }
  return draws;
}
function cellText(html){return html.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/\\s+/g," ").trim();}
async function getFlorida(cutoff,days){
  const now=new Date(),years=[now.getUTCFullYear()];
  if(new Date(cutoff+"T00:00:00Z").getUTCFullYear()!==years[0])years.push(years[0]-1);
  const pages=await Promise.all(years.map(async year=>{
    const response=await fetch("https://3-digit-lottery.com/florida-pick-3/"+year+"/",{headers:{"User-Agent":"Mozilla/5.0 EL-BINGOSAN statistics","Accept":"text/html"},cf:{cacheTtl:900,cacheEverything:true}});
    if(!response.ok)throw new Error("El archivo de Florida respondió "+response.status);
    return {year,html:await response.text()};
  }));
  const draws=[];
  for(const {year,html} of pages){
    const rows=html.match(/<tr\\b[^>]*>[\\s\\S]*?<\\/tr>/gi)||[];
    for(const row of rows){
      const cells=[...row.matchAll(/<td\\b[^>]*>([\\s\\S]*?)<\\/td>/gi)].map(m=>cellText(m[1]));
      if(cells.length<3)continue;
      const dateMatch=cells[0].match(/^([A-Za-z]{3})\\s+(\\d{1,2})/);
      if(!dateMatch)continue;
      const month=MONTHS[dateMatch[1].toLowerCase()],day=Number(dateMatch[2]);
      if(month===undefined)continue;
      const date=new Date(Date.UTC(year,month,day)).toISOString().slice(0,10);
      if(date<cutoff||date>now.toISOString().slice(0,10))continue;
      for(const [session,index] of [["midday",1],["evening",2]]){
        const numberMatch=cells[index].match(/\\b\\d{3}\\b/);
        if(numberMatch)draws.push({date,session,number:numberMatch[0]});
      }
    }
  }
  draws.sort((a,b)=>b.date.localeCompare(a.date)||(a.session==="evening"?-1:1));
  if(!draws.length)throw new Error("No se pudieron leer sorteos recientes del archivo de Florida.");
  return draws;
}
export async function onRequestGet({request}){
  try{
    const url=new URL(request.url),days=Number(url.searchParams.get("dias")||30),state=(url.searchParams.get("estado")||"ny").toLowerCase();
    if(![7,30,90].includes(days))return json({error:"Período no válido."},400);
    if(!["ny","fl"].includes(state))return json({error:"Lotería no disponible."},400);
    const cutoff=new Date(Date.now()-days*86400000).toISOString().slice(0,10);
    const draws=state==="fl"?await getFlorida(cutoff,days):await getNewYork(cutoff);
    const source=state==="fl"?"3-Digit Lottery · Archivo histórico Florida Pick 3 (Midday y Evening; fuente no oficial)":"New York State Open Data · PICK-3 (Numbers)";
    return json(summarize(draws,days,source));
  }catch(error){return json({error:error.message||"Error consultando resultados."},502)}
}
