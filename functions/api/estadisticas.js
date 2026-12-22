const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=900, s-maxage=900"}});
const MONTHS={ene:0,jan:0,feb:1,mar:2,abr:3,apr:3,may:4,jun:5,jul:6,ago:7,aug:7,sep:8,oct:9,nov:10,dic:11,dec:11};
function summarize(draws,days,source){
  if(!draws.length)throw new Error("La fuente no devolvió resultados para el período solicitado.");
  const counts=Array.from({length:10},(_,digit)=>({digit:String(digit),count:0,missing:draws.length}));
  const lastSeen=Array(10).fill(-1),pairs={},numberCounts={};
  draws.forEach((draw,index)=>{
    const n=draw.number;
    numberCounts[n]=(numberCounts[n]||0)+1;
    for(const char of n){const d=Number(char);counts[d].count++;if(lastSeen[d]===-1)lastSeen[d]=index;}
    if(n.length>=3){for(const pair of [n.slice(0,2),n.slice(1,3)])pairs[pair]=(pairs[pair]||0)+1;}
    else if(n.length===2)pairs[n]=(pairs[n]||0)+1;
  });
  counts.forEach((item,d)=>item.missing=lastSeen[d]===-1?draws.length:lastSeen[d]);
  const pairList=Object.entries(pairs).map(([pair,count])=>({pair,count})).sort((a,b)=>b.count-a.count||a.pair.localeCompare(b.pair)).slice(0,8);
  const topNumbers=Object.entries(numberCounts).map(([number,count])=>({number,count})).sort((a,b)=>b.count-a.count||a.number.localeCompare(b.number)).slice(0,5);
  return {source,updatedAt:new Date().toISOString(),periodDays:days,draws,digits:counts,pairs:pairList,topNumbers,maxCount:Math.max(...counts.map(x=>x.count))};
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
    const number=String(row[session]??"").replace(/\D/g,"");
    if(number.length===3)draws.push({date:row.draw_date,session,number});
  }
  return draws;
}
function plainText(html){
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;|&#160;/gi," ")
    .replace(/&middot;|&#183;/gi,"·")
    .replace(/&mdash;|&#8212;/gi,"—")
    .replace(/&amp;/gi,"&")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(Number(n)))
    .replace(/\s+/g," ").trim();
}
async function getFlorida(cutoff,days){
  const response=await fetch("https://labolitadecuba.com/ultimos-30-dias",{headers:{"Accept":"text/html,application/xhtml+xml","User-Agent":"Mozilla/5.0"},cf:{cacheTtl:600,cacheEverything:true}});
  if(!response.ok)throw new Error("La Bolita Cubana respondió HTTP "+response.status);
  const text=plainText(await response.text());
  const datePattern=/(\d{1,2})\s+(ene|jan|feb|mar|abr|apr|may|jun|jul|ago|aug|sep|oct|nov|dic|dec)\s+(\d{4})/gi;
  const dates=[...text.matchAll(datePattern)],draws=[];
  for(let i=0;i<dates.length;i++){
    const match=dates[i],day=Number(match[1]),month=MONTHS[match[2].toLowerCase()],year=Number(match[3]);
    if(month===undefined)continue;
    const date=new Date(Date.UTC(year,month,day)).toISOString().slice(0,10);
    const start=match.index+match[0].length,end=i+1<dates.length?dates[i+1].index:text.length;
    const section=text.slice(start,end);
    for(const session of ["Noche","Mediodía"]){
      const sessionMatch=section.match(new RegExp(session+"\\s+(—|\\d\\s+\\d{2})","i"));
      if(!sessionMatch||sessionMatch[1]==="—")continue;
      const number=sessionMatch[1].replace(/\s/g,"");
      if(number.length===3&&date>=cutoff)draws.push({date,session:session.toLowerCase(),number});
    }
  }
  const unique=new Map();
  for(const draw of draws)unique.set(draw.date+"-"+draw.session,draw);
  const result=[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)||(a.session==="noche"?-1:1));
  if(!result.length)throw new Error("La Bolita Cubana respondió, pero no se pudieron reconocer los resultados Pick 3.");
  return result;
}

async function getGeorgia(cutoff){
  const response=await fetch("https://lotterylogs.com/states/georgia/results/",{headers:{"Accept":"text/html,application/xhtml+xml","User-Agent":"Mozilla/5.0"},cf:{cacheTtl:600,cacheEverything:true}});
  if(!response.ok)throw new Error("Lottery Logs respondió HTTP "+response.status);
  const text=plainText(await response.text());
  const rowPattern=/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})\s+(\d{3}|[–—-])\s+(\d{3}|[–—-])\s+(\d{3}|[–—-])\b/g;
  const months={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
  const now=new Date(),draws=[];
  for(const match of text.matchAll(rowPattern)){
    const month=months[match[2].toLowerCase()],day=Number(match[3]);
    let year=now.getUTCFullYear();
    if(month>now.getUTCMonth())year--;
    const date=new Date(Date.UTC(year,month,day)).toISOString().slice(0,10);
    if(date<cutoff)continue;
    ["midday","evening","night"].forEach((session,index)=>{
      const number=match[index+4];
      if(/^\d{3}$/.test(number))draws.push({date,session,number});
    });
  }
  const unique=new Map();
  for(const draw of draws)unique.set(draw.date+"-"+draw.session,draw);
  const result=[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)||["midday","evening","night"].indexOf(b.session)-["midday","evening","night"].indexOf(a.session));
  if(!result.length)throw new Error("Lottery Logs respondió, pero no se reconocieron los resultados de Georgia. Comprueba el formato de la tabla.");
  return result;
}

export async function onRequestGet({request}){
  try{
    const url=new URL(request.url),days=Number(url.searchParams.get("dias")||30),state=(url.searchParams.get("estado")||"ny").toLowerCase();
    if(![7,30,90].includes(days))return json({error:"Período no válido."},400);
    if(!["ny","fl","ga"].includes(state))return json({error:"Lotería no disponible."},400);
    const cutoff=new Date(Date.now()-days*86400000).toISOString().slice(0,10);
    const draws=state==="fl"?await getFlorida(cutoff,days):state==="ga"?await getGeorgia(cutoff):await getNewYork(cutoff);
    const source=state==="fl"?"La Bolita Cubana · resultados Florida Pick 3 (mediodía y noche; página de últimos 30 días)":state==="ga"?"Lottery Logs · Georgia Cash 3 (Midday, Evening y Night; resultados registrados desde Georgia Lottery)":"New York State Open Data · PICK-3 (Numbers)";
    return json(summarize(draws,days,source));
  }catch(error){return json({error:error.message||"Error consultando resultados."},502)}
}
