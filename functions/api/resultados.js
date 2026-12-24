import { sendBingosanPush } from "../_lib/onesignal.js";

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function authorized(request,env){return !!env.ADMIN_PASSWORD&&request.headers.get("Authorization")==="Bearer "+env.ADMIN_PASSWORD}
async function ensureTable(env){
  if(!env.DB)throw new Error("Falta la vinculación D1 llamada DB.");
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS resultados (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, estado TEXT NOT NULL, sorteo TEXT NOT NULL DEFAULT 'Resultado', resultado TEXT NOT NULL, creado_en TEXT DEFAULT CURRENT_TIMESTAMP)`).run();
}
function valid(d){
  return d&&["Florida","Georgia","New York"].includes(d.estado)&&typeof d.fecha==="string"&&/^\\d{4}-\\d{2}-\\d{2}$/.test(d.fecha)&&typeof d.sorteo==="string"&&d.sorteo.trim().length>0&&d.sorteo.trim().length<=40&&typeof d.resultado==="string"&&d.resultado.trim().length>0&&d.resultado.trim().length<=300;
}
export async function onRequestGet({request,env}){
  try{
    await ensureTable(env);
    const u=new URL(request.url);
    const all=u.searchParams.get("todos")==="1";
    if(all&&!authorized(request,env))return json({error:"No autorizado"},401);
    const {results}=await env.DB.prepare("SELECT id,fecha,estado,sorteo,resultado,creado_en FROM resultados ORDER BY fecha DESC,id DESC").all();
    return json(results||[]);
  }catch(e){return json({error:e.message},500)}
}
export async function onRequestPost({request,env}){
  try{
    if(!authorized(request,env))return json({error:"No autorizado"},401);
    await ensureTable(env);
    const d=await request.json();
    if(!valid(d))return json({error:"Revisa la fecha, lotería, sorteo y resultado."},400);
    const estado=d.estado;
    const sorteo=d.sorteo.trim();
    const resultado=d.resultado.trim();
    const r=await env.DB.prepare("INSERT INTO resultados (fecha,estado,sorteo,resultado) VALUES (?,?,?,?)").bind(d.fecha,estado,sorteo,resultado).run();
    let push={sent:false};
    try{
      push=await sendBingosanPush(env,{
        category:"results",
        title:"🏆 Nuevo resultado · "+estado,
        message:sorteo+": "+resultado
      });
    }catch(error){
      console.error("No se pudo enviar el aviso de resultado:",error);
      push={sent:false,reason:"Error al contactar OneSignal."};
    }
    return json({ok:true,id:r.meta?.last_row_id,push},201);
  }catch(e){return json({error:e.message},500)}
}
