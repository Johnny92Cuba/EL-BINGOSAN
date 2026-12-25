const SOURCES={
  "3":"https://files.floridalottery.com/exptkt/pick3_winning-numbers-history.pdf",
  "4":"https://files.floridalottery.com/exptkt/pick4_winning-numbers-history.pdf"
};
export async function onRequestGet({request}){
  const url=new URL(request.url);
  const game=url.searchParams.get("juego");
  if(!Object.prototype.hasOwnProperty.call(SOURCES,game))return new Response("Juego no válido.",{status:400});
  try{
    const response=await fetch(SOURCES[game],{headers:{"Accept":"application/pdf"},cf:{cacheTtl:1800,cacheEverything:true}});
    if(!response.ok)return new Response("Florida Lottery respondió HTTP "+response.status,{status:502});
    return new Response(response.body,{status:200,headers:{
      "Content-Type":"application/pdf",
      "Cache-Control":"public, max-age=1800, s-maxage=1800",
      "X-Content-Type-Options":"nosniff"
    }});
  }catch(error){
    return new Response("No se pudo consultar Florida Lottery: "+(error.message||"error de conexión"),{status:502});
  }
}
