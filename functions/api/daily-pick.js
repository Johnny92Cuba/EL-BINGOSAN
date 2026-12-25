const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function authorized(request,env){const h=request.headers.get("Authorization")||"";return !!env.ADMIN_PASSWORD&&h==="Bearer "+env.ADMIN_PASSWORD}
async function ensureTable(env){
  if(!env.DB)throw new Error("Falta la vinculación D1 llamada DB.");
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS daily_pick (id INTEGER PRIMARY KEY CHECK (id=1), fecha TEXT NOT NULL, decena TEXT NOT NULL, terminal TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
  await env.DB.prepare("INSERT OR IGNORE INTO daily_pick (id,fecha,decena,terminal) VALUES (1,'2026-12-24','0','3')").run();
}
export async function onRequestGet({env}){
  try{
    await ensureTable(env);
    const row=await env.DB.prepare("SELECT fecha,decena,terminal FROM daily_pick WHERE id=1").first();
    return json(row||{fecha:"2026-12-24",decena:"0",terminal:"3"});
  }catch(error){return json({error:error.message},500)}
}
export async function onRequestPut({request,env}){
  try{
    if(!authorized(request,env))return json({error:"No autorizado"},401);
    await ensureTable(env);
    const data=await request.json();
    if(!data||typeof data.fecha!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(data.fecha)||!/^\d$/.test(String(data.decena??""))||!/^\d$/.test(String(data.terminal??"")))return json({error:"Introduce una fecha válida y un solo dígito para decena y terminal."},400);
    await env.DB.prepare("INSERT INTO daily_pick (id,fecha,decena,terminal,updated_at) VALUES (1,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET fecha=excluded.fecha,decena=excluded.decena,terminal=excluded.terminal,updated_at=CURRENT_TIMESTAMP").bind(data.fecha,String(data.decena),String(data.terminal)).run();
    return json({ok:true,fecha:data.fecha,decena:String(data.decena),terminal:String(data.terminal)});
  }catch(error){return json({error:error.message},500)}
}
