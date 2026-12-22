const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=900, s-maxage=900"}});
export async function onRequestGet({request}){
  try{
    const url=new URL(request.url);
    const days=Number(url.searchParams.get("dias")||30);
    if(![7,30,90].includes(days))return json({error:"Período no válido."},400);
    const cutoff=new Date(Date.now()-days*86400000).toISOString().slice(0,10);
    const api=new URL("https://data.ny.gov/resource/6bmp-k4ic.json");
    api.searchParams.set("$select","draw_date,midday_daily,evening_daily");
    api.searchParams.set("$where","draw_date >= '"+cutoff+"T00:00:00'");
    api.searchParams.set("$order","draw_date DESC");
    api.searchParams.set("$limit","300");
    const response=await fetch(api.toString(),{headers:{"Accept":"application/json"},cf:{cacheTtl:900,cacheEverything:true}});
    if(!response.ok)throw new Error("La fuente de datos de New York respondió "+response.status);
    const rows=await response.json();
    const draws=[];
    for(const row of rows){
      for(const session of ["midday_daily","evening_daily"]){
        const value=String(row[session]??"").replace(/\D/g,"");
        if(value.length===3)draws.push({date:row.draw_date,session,number:value});
      }
    }
    if(!draws.length)return json({error:"La fuente no devolvió resultados para el período solicitado."},502);
    const counts=Array.from({length:10},(_,digit)=>({digit:String(digit),count:0,missing:draws.length}));
    const lastSeen=Array(10).fill(-1);
    const pairs={};
    draws.forEach((draw,index)=>{
      const n=draw.number;
      for(const char of n){
        const d=Number(char);
        counts[d].count++;
        if(lastSeen[d]===-1)lastSeen[d]=index;
      }
      for(const pair of [n.slice(0,2),n.slice(1,3)])pairs[pair]=(pairs[pair]||0)+1;
    });
    counts.forEach((item,d)=>item.missing=lastSeen[d]===-1?draws.length:lastSeen[d]);
    counts.sort((a,b)=>a.digit.localeCompare(b.digit));
    const pairList=Object.entries(pairs).map(([pair,count])=>({pair,count})).sort((a,b)=>b.count-a.count||a.pair.localeCompare(b.pair)).slice(0,8);
    return json({
      source:"New York State Open Data · PICK-3 (Numbers)",
      updatedAt:new Date().toISOString(),
      periodDays:days,
      draws,
      digits:counts,
      pairs:pairList,
      maxCount:Math.max(...counts.map(x=>x.count))
    });
  }catch(error){return json({error:error.message||"Error consultando resultados."},502)}
}
