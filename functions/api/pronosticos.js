import { sendBingosanPush } from "../_lib/onesignal.js";

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function authorized(request,env){const h=request.headers.get("Authorization")||"";return !!env.ADMIN_PASSWORD&&h==="Bearer "+env.ADMIN_PASSWORD}
async function ensureTable(env){if(!env.DB)throw new Error("Falta la vinculación D1 llamada DB.");await env.DB.prepare(`CREATE TABLE IF NOT EXISTS pronosticos (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'Florida', categoria TEXT NOT NULL, numeros TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'publico', creado_en TEXT DEFAULT CURRENT_TIMESTAMP)`).run();try{await env.DB.prepare("SELECT estado FROM pronosticos LIMIT 1").run()}catch(e){await env.DB.prepare("ALTER TABLE pronosticos ADD COLUMN estado TEXT NOT NULL DEFAULT 'Florida'").run()}}
function valid(d){return d&&["Florida","Georgia","New York"].includes(d.estado)&&typeof d.fecha==="string"&&typeof d.categoria==="string"&&typeof d.numeros==="string"&&d.numeros.trim()&&["publico","vip"].includes(d.tipo)}
export async function onRequestGet({request,env}){try{await ensureTable(env);const u=new URL(request.url);const all=u.searchParams.get("todos")==="1"&&authorized(request,env);const q=all?"SELECT id,fecha,estado,categoria,numeros,tipo,creado_en FROM pronosticos ORDER BY fecha DESC,id DESC":"SELECT id,fecha,estado,categoria,numeros,tipo,creado_en FROM pronosticos WHERE tipo='publico' ORDER BY fecha DESC,id DESC";if(u.searchParams.get("todos")==="1"&&!all)return json({error:"No autorizado"},401);const {results}=await env.DB.prepare(q).all();return json(results||[])}catch(e){return json({error:e.message},500)}}
export async function onRequestPost({request,env}){
  try{
    if(!authorized(request,env))return json({error:"No autorizado"},401);
    await ensureTable(env);
    const d=await request.json();
    if(!valid(d))return json({error:"Revisa los campos del pronóstico."},400);
    const estado=d.estado;
    const categoria=d.categoria.trim();
    const tipo=d.tipo;
    const r=await env.DB.prepare("INSERT INTO pronosticos (fecha,estado,categoria,numeros,tipo) VALUES (?,?,?,?,?)").bind(d.fecha,estado,categoria,d.numeros.trim(),tipo).run();
    let push={sent:false};
    try{
      push=await sendBingosanPush(env,{
        category:"forecasts",
        title:"🔥 Nuevo pronóstico · "+estado,
        message:tipo==="vip"?"Se publicó un nuevo pronóstico VIP. Entra a EL BINGOSAN para consultarlo.":"Nuevo pronóstico público: "+categoria+". Entra a EL BINGOSAN para verlo."
      });
    }catch(error){
      console.error("No se pudo enviar el aviso de pronóstico:",error);
      push={sent:false,reason:"Error al contactar OneSignal."};
    }
    return json({ok:true,id:r.meta?.last_row_id,push},201);
  }catch(e){return json({error:e.message},500)}
}
export async function onRequestPut({request,env,params}){try{if(!authorized(request,env))return json({error:"No autorizado"},401);await ensureTable(env);const d=await request.json();if(!valid(d))return json({error:"Revisa los campos del pronóstico."},400);const id=Number(params.id);if(!Number.isInteger(id)||id<1)return json({error:"ID inválido"},400);await env.DB.prepare("UPDATE pronosticos SET fecha=?,estado=?,categoria=?,numeros=?,tipo=? WHERE id=?").bind(d.fecha,d.estado,d.categoria,d.numeros.trim(),d.tipo,id).run();return json({ok:true})}catch(e){return json({error:e.message},500)}}
export async function onRequestDelete({request,env,params}){try{if(!authorized(request,env))return json({error:"No autorizado"},401);await ensureTable(env);const id=Number(params.id);if(!Number.isInteger(id)||id<1)return json({error:"ID inválido"},400);await env.DB.prepare("DELETE FROM pronosticos WHERE id=?").bind(id).run();return json({ok:true})}catch(e){return json({error:e.message},500)}}
