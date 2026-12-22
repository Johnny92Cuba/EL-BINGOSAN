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
    const number=String(row[session]??"").replace(/\D/g,"");
    if(number.length===3)draws.push({date:row.draw_date,session,number});
  }
  return draws;
}
function cellText(html){return html.replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/&#183;|&middot;/gi,"·").replace(/\\s+/g," ").trim();}
async function getFlorida(cutoff,days){
  const now=new Date(),currentYear=now.getUTCFullYear();
  const firstYear=new Date(cutoff+"T00:00:00Z").getUTCFullYear();
  const years=[];for(let year=currentYear;year>=firstYear;year--)years.push(year);
  const pages=await Promise.all(years.map(async year=>{
    const response=await fetch("https://3-digit-lottery.com/florida-pick-3/"+year+"/",{headers:{"Accept":"text/html,application/xhtml+xml","User-Agent":"Mozilla/5.0"},cf:{cacheTtl:600,cacheEverything:true}});
    if(!response.ok)throw new Error("El archivo de Florida respondió HTTP "+response.status);
    return {year,html:await response.text()};
  }));
  const draws=[];
  for(const {year,html} of pages){
    const rows=html.match(/<tr\\b[^>]*>[\\s\\S]*?<\\/tr>/gi)||[];
    for(const row of rows){
      const cells=[...row.matchAll(/<(?:td|th)\\b[^>]*>([\\s\\S]*?)<\\/(?:td|th)>/gi)].map(m=>cellText(m[1]));
      const dateCell=cells.find(cell=>/[A-Za-z]{3}\\s+\\d{1,2}/.test(cell));
      if(!dateCell)continue;
      const dateMatch=dateCell.match(/([A-Za-z]{3})\\s+(\\d{1,2})/);
      if(!dateMatch)continue;
      const month=MONTHS[dateMatch[1].toLowerCase()],day=Number(dateMatch[2]);
      if(month===undefined||day<1||day>31)continue;
      const date=new Date(Date.UTC(year,month,day)).toISOString().slice(0,10);
      if(date<cutoff||date>now.toISOString().slice(0,10))continue;
      const numbers=cells.filter(cell=>/^\\d{3}$/.test(cell));
      if(numbers.length>=2){
        draws.push({date,session:"midday",number:numbers[0]});
        draws.push({date,session:"evening",number:numbers[1]});
      }
    }
  }
  const unique=new Map();
  for(const draw of draws)unique.set(draw.date+"-"+draw.session,draw);
  const result=[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)||(a.session==="evening"?-1:1));
  if(!result.length)throw new Error("La página de Florida respondió, pero no se reconoció su tabla de sorteos.");
  return result;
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
