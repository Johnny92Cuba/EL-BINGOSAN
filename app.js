const feed=document.getElementById("feed");let selected="todos";document.getElementById("year").textContent=new Date().getFullYear();
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");selected=b.dataset.state;load()}));
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function load(){feed.innerHTML='<div class="empty">Cargando pronósticos...</div>';try{const r=await fetch("/api/pronosticos");if(!r.ok)throw Error("HTTP "+r.status);const data=await r.json();const items=(Array.isArray(data)?data:data.pronosticos||[]).filter(x=>x.tipo!=="vip"&&(selected==="todos"||x.estado===selected||x.categoria_estado===selected));document.getElementById("updated").textContent=items.length+" publicaciones";feed.innerHTML=items.length?items.map(x=>`<article class="forecast"><span class="tag">${esc(x.estado||x.loteria||"Lotería")}</span><h3>${esc(x.categoria)}</h3><div class="numbers">${esc(x.numeros)}</div><p class="meta">${esc(x.fecha||"")}</p></article>`).join(""):'<div class="empty">Todavía no hay pronósticos públicos publicados.</div>'}catch(e){feed.innerHTML='<div class="empty">No se pudieron cargar los pronósticos. Revisa la conexión con la API.</div>'}}
load();

// CONTADOR DE VISITAS EN VIVO (páginas vistas)
const liveVisits=document.getElementById("liveVisits");
async function refreshLiveVisits(){
  if(!liveVisits)return;
  try{
    const response=await fetch("/api/visitas",{cache:"no-store"});
    if(!response.ok)throw new Error("No se pudo consultar el contador");
    const data=await response.json();
    liveVisits.textContent=Number(data.total||0).toLocaleString("es-ES");
  }catch(error){liveVisits.textContent="—";}
}
async function registerPageView(){
  try{await fetch("/api/visitas",{method:"POST",cache:"no-store"});}catch(error){}
  refreshLiveVisits();
}
registerPageView();
window.setInterval(refreshLiveVisits,10000);


// GUÍA PÚBLICA: SIGNIFICADOS SIMBÓLICOS DEL 00 AL 99
(function initNumberMeanings(){
  const meanings=["Inodoro, excusado, Dios, escoba, automóvil, carro.","Caballo, sol, tintero, camello, pescado chiquito.","Mariposa, hombre, cafetera, caracol.","Marinero, luna, taza, ciempiés.","Gato, soldado, llave, vela, militar, pavo real, Santa Bárbara, diente.","Monja, mar, periódico, fruta, lombriz, mujer buena.","Jicotea, carta, reverbero, botella, luna.","Caracol, sueño, medias, caballero, cochino.","Muerto, león, calabaza, mesa, tigre.","Elefante, entierro, lira, cubo, esqueleto, buey.","Pescado grande, paseo, malla, cazuela, dinero, lancha.","Gallo, lluvia, fósforo, taller, fábrica, caballo.","Mujer mala, viaje, toallas, cometa, dama, perro grande.","Pavo real, niño, anafe, elefante, Santa Lucía.","Gato tigre, matrimonio, arresto, sartén, cementerio.","Perro, visita, cuchara, gallo, ratón.","Toro, plancha, vestido, incendio, funerales, avispa.","Luna, San Lázaro, mujer buena, hule, camisón, armas.","Pescado chiquito, iglesia, sirena, palma, gato amarillo.","Lombriz, campesino, tropa, mesa grande, armadura, jutía.","Gato fino, cañón, camiseta, orinal, tibor, libro, mujer.","Majá, reloj de bolsillo, chaleco, cotorra, cigarro, gallo.","Sapo, estrella, lirio, chimenea, sol, jicotea.","Vapor, submarino, escalera, barco, águila.","Paloma, música, carpintero, cocina.","Piedra fina, casa, sol, rana.","Anguila, calle, médico, brillante, nube de oro.","Avispa, campana, cuchara grande, canario, baúl, mono.","Chivo, bandera, político, uvas, perro chico.","Ratón, nube, venado.","Camarón, arcoíris, almanaque, buey, cangrejo.","Venado, escuela, zapatos, pato.","Cochino, enemigo, mulo, demonio.","Tiñosa, baraja, santa, Jesucristo, bofetón.","Mono, familia, capataz.","Araña, novia, bombillos, mosquito, mariposa.","Cachimba, teatro, bodega, opio, coloso.","Gallina prieta, gitana, hormiga, carretera.","Dinero, carro, goleta, guantes, barril.","Conejo, culebra, rayo, baile, tintorero.","Cura, sangre, bombero, cantina, estatua.","Lagartija, prisión, pato chico, jubo, capuchino.","Pato, país lejano, carnero, abismo, liga.","Alacrán, amigo, vaca, puerta, presidiario, jorobado.","Año del cuero, infierno, año malo, temporal, tormenta.","Tiburón, presidente, traje, tranvía, escuela, estrella.","Guagua, humo, hambre, hurón, baile, chino.","Pájaro, mala noticia, mucha sangre, escolta, gallo, rosa.","Cucaracha, abanico, barbería, cubo.","Borracho, riqueza, figurín, percha, tesoro, fantasma.","Policía, alegría, florero, alcalde, pícaro, árbol.","Soldado, sed, oro, sereno, anteojos, presillas.","Bicicleta, coche, borracho, abogado, riña, libreta.","Luz eléctrica, prenda, tragedia, diamante, beso, alguacil.","Flores, gallina blanca, sueño, timbre, cañón, rosas.","Cangrejo, baile, iglesia grande, isleños, caída, sellos.","Reina, escorpión, pato grande, merengue, piedra, cara.","Cama, ángeles, telegrama, puerta.","Adulterio, retrato, cuchillo, cangrejo, ferretero, batea.","Loco, fonógrafo, langosta, anillo, araña grande.","Sol oscuro, payaso, cómico, tempestad, aves pequeñas.","Cañonazo, piedra grande, revólver, boticario, pintor, saco.","Matrimonio, nieve, lámpara, visión, academia, carretilla.","Asesino, cuernos, espada, bandidos, caracol, escalera.","Muerto grande, tiro de rifle, maromero, relajo, fiera.","Cárcel, comida, bruja, ventana, trueno.","Divorcio, tarros, máscara, estrella, mudanza, carnaval.","Puñalada, reloj, autoridad, fonda, aborto, zapato.","Cementerio grande, globo, cuchillo grande, templo, bolos, dinero.","Pozo, fiera, loma, vagos, polvorín.","Teléfono, coco, tiro, barril, arcoíris, bala.","Río, sombrero, perro mediano, pantera, fusil.","Ferrocarril, buey viejo, serrucho, collar, cetro, relámpago.","Parque, navaja, manzanas, maleta, ajedrez, cigarrillo.","Papalote, coronel, serpiente, cólera, tarima.","Cine, corbata, viento, guitarra, flores, quiosco.","Bailarina, humo abundante, caja de hierro, violín.","Banderas, guerra, colegio, billetes de banco, ánfora.","Obispo, tigre, sarcófago, rey, apetito, lunares.","Coche, lagarto, abogado, tren, dulces.","Médico, buena noticia, luna llena, paraguas, barba, trompo.","Teatro, barco, navaja grande, ingeniero, cuerda, actriz.","Madre, león, batea, pleito, estrella, muelle.","Tragedia, procesión, limosnero, bastón, madera.","Ciego, sastre, bohío, banquero, cofre, marcha atrás.","Reloj, Madrid, águila, espejo, guano.","Convento, marino, ardilla, tijera, desnudez, palma.","Nueva York, baúl, paloma, fuego, plátanos.","Espejuelos, gusano, vaso, hojas, aduanero.","Lotería, agua, mona vieja, cometa, melón, tesorero.","Viejo, espejo grande, caramelo, temporal, asesino.","Tranvía, pájaro negro, limosnero, alpargatas, bolsas.","Globo muy alto, suicidio, Cuba, anarquista, gato, león grande.","Revolución, sortija de valor, general, andarín, joyas, libertad.","Machete, mariposa grande, perfume, La Habana, flores.","Guerra, perro grande, alacrán grande, espada, Matanzas, revolución.","Desafío, periódico, pícaro, zapatos nuevos, roca, mujer santa.","Mosquito grande, mono grande, sinsonte, grillo grande, limosnero.","Piano, entierro grande, traición, visita regia, fonógrafo.","Serrucho, gallo grande, gran temporal, carbonero, lluvia."];
  const input=document.getElementById("numberMeaningInput");
  const searchButton=document.getElementById("searchNumberMeaning");
  const result=document.getElementById("numberMeaningResult");
  const grid=document.getElementById("numberMeaningGrid");
  if(!input||!searchButton||!result||!grid)return;
  function showMeaning(value){
    const raw=String(value).trim();
    if(!/^\\d{1,2}$/.test(raw)){result.innerHTML='<span class="number-result-placeholder">Escribe un número válido del 00 al 99.</span>';return;}
    const number=Number(raw);
    if(number<0||number>99){result.innerHTML='<span class="number-result-placeholder">El número debe estar entre 00 y 99.</span>';return;}
    const key=String(number).padStart(2,"0");
    result.innerHTML='<span class="number-meaning-number">'+key+'</span><span class="number-meaning-text">'+meanings[number]+'</span>';
    input.value=key;
    grid.querySelectorAll("button").forEach(button=>button.classList.toggle("active",button.dataset.number===key));
  }
  for(let number=0;number<100;number++){
    const key=String(number).padStart(2,"0");
    const button=document.createElement("button");
    button.type="button";button.textContent=key;button.dataset.number=key;
    button.setAttribute("aria-label","Consultar significado del "+key);
    button.addEventListener("click",()=>showMeaning(key));
    grid.appendChild(button);
  }
  searchButton.addEventListener("click",()=>showMeaning(input.value));
  input.addEventListener("keydown",event=>{if(event.key==="Enter")showMeaning(input.value);});
})();
