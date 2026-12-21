const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
async function ensureTables(env){
  if(!env.DB)throw new Error("Falta la vinculación D1 llamada DB.");
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, nickname TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS chat_rate_limits (ip_hash TEXT PRIMARY KEY, last_sent INTEGER NOT NULL)").run();
}
async function hashIp(ip){
  const bytes=new TextEncoder().encode(ip);
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function onRequestGet({request,env}){
  try{
    await ensureTables(env);
    const url=new URL(request.url);
    const afterRaw=url.searchParams.get("after");
    let results;
    if(afterRaw!==null){
      const after=Number(afterRaw);
      if(!Number.isSafeInteger(after)||after<0)return json({error:"Cursor inválido."},400);
      const q=await env.DB.prepare("SELECT id,nickname,message,created_at FROM chat_messages WHERE id>? ORDER BY id ASC LIMIT 100").bind(after).all();
      results=q.results||[];
    }else{
      const q=await env.DB.prepare("SELECT id,nickname,message,created_at FROM chat_messages ORDER BY id DESC LIMIT 50").all();
      results=(q.results||[]).reverse();
    }
    return json({messages:results});
  }catch(e){return json({error:"No se pudo cargar el chat."},500)}
}
export async function onRequestPost({request,env}){
  try{
    await ensureTables(env);
    const ip=request.headers.get("CF-Connecting-IP");
    if(!ip)return json({error:"No se pudo validar la conexión. Inténtalo de nuevo."},400);
    let data;
    try{data=await request.json()}catch{return json({error:"Solicitud inválida."},400)}
    const nickname=String(data?.nickname||"").trim().replace(/\s+/g," ");
    const message=String(data?.message||"").trim();
    if(nickname.length<2||nickname.length>20)return json({error:"El apodo debe tener entre 2 y 20 caracteres."},400);
    if(message.length<1||message.length>280)return json({error:"El mensaje debe tener entre 1 y 280 caracteres."},400);
    if(/[\u0000-\u001F\u007F]/.test(nickname+message))return json({error:"El texto contiene caracteres no permitidos."},400);
    const ipHash=await hashIp(ip);
    const now=Date.now();
    const previous=await env.DB.prepare("SELECT last_sent FROM chat_rate_limits WHERE ip_hash=?").bind(ipHash).first();
    if(previous&&now-Number(previous.last_sent)<4000)return json({error:"Espera unos segundos antes de enviar otro mensaje."},429);
    await env.DB.prepare("INSERT INTO chat_rate_limits (ip_hash,last_sent) VALUES (?,?) ON CONFLICT(ip_hash) DO UPDATE SET last_sent=excluded.last_sent").bind(ipHash,now).run();
    const result=await env.DB.prepare("INSERT INTO chat_messages (nickname,message,created_at) VALUES (?,?,?)").bind(nickname,message,new Date(now).toISOString()).run();
    return json({ok:true,id:result.meta?.last_row_id},201);
  }catch(e){return json({error:"No se pudo enviar el mensaje."},500)}
}
