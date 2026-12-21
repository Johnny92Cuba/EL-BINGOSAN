const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate"}});
async function ensureTable(env){
  if(!env.DB)throw new Error("Falta la vinculación D1 llamada DB.");
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS contador_visitas (id INTEGER PRIMARY KEY CHECK(id=1), total INTEGER NOT NULL DEFAULT 0, actualizado_en TEXT DEFAULT CURRENT_TIMESTAMP)").run();
  await env.DB.prepare("INSERT OR IGNORE INTO contador_visitas (id,total) VALUES (1,0)").run();
}
export async function onRequestGet({env}){
  try{
    await ensureTable(env);
    const row=await env.DB.prepare("SELECT total FROM contador_visitas WHERE id=1").first();
    return json({total:Number(row?.total||0)});
  }catch(error){return json({error:error.message},500);}
}
export async function onRequestPost({env}){
  try{
    await ensureTable(env);
    await env.DB.prepare("UPDATE contador_visitas SET total=total+1, actualizado_en=CURRENT_TIMESTAMP WHERE id=1").run();
    const row=await env.DB.prepare("SELECT total FROM contador_visitas WHERE id=1").first();
    return json({ok:true,total:Number(row?.total||0)},201);
  }catch(error){return json({error:error.message},500);}
}
