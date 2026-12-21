(() => {
  const form=document.getElementById("publicChatForm");
  const list=document.getElementById("publicChatMessages");
  if(!form||!list)return;
  const nicknameInput=document.getElementById("publicChatNickname");
  const messageInput=document.getElementById("publicChatMessage");
  const status=document.getElementById("publicChatStatus");
  const sendButton=document.getElementById("publicChatSend");
  let lastId=0;
  let busy=false;
  try{nicknameInput.value=localStorage.getItem("bingosan_chat_nickname")||"";}catch{}
  function addMessage(item){
    const row=document.createElement("article");
    row.className="chat-message";
    const head=document.createElement("div");
    head.className="chat-message-head";
    const name=document.createElement("strong");
    name.textContent=item.nickname;
    const time=document.createElement("time");
    const date=new Date(item.created_at);
    time.textContent=Number.isNaN(date.getTime())?"":date.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    head.append(name,time);
    const body=document.createElement("p");
    body.textContent=item.message;
    row.append(head,body);
    list.append(row);
    lastId=Math.max(lastId,Number(item.id)||0);
  }
  async function refresh(initial=false){
    try{
      const url=initial?"/api/chat":"/api/chat?after="+lastId;
      const response=await fetch(url,{cache:"no-store"});
      if(!response.ok)throw new Error("No se pudo conectar con el chat.");
      const data=await response.json();
      const nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<100;
      (data.messages||[]).forEach(addMessage);
      if(initial||nearBottom)list.scrollTop=list.scrollHeight;
      if(!list.children.length)list.innerHTML='<div class="chat-empty">Todavía no hay mensajes. ¡Sé el primero en saludar!</div>';
      else{const empty=list.querySelector(".chat-empty");if(empty)empty.remove();}
      status.textContent="Chat público activo";
    }catch(e){status.textContent="No se pudo actualizar el chat. Revisa tu conexión.";}
  }
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(busy)return;
    const nickname=nicknameInput.value.trim();
    const message=messageInput.value.trim();
    if(nickname.length<2||nickname.length>20){status.textContent="Escribe un apodo de 2 a 20 caracteres.";nicknameInput.focus();return;}
    if(!message){status.textContent="Escribe tu mensaje.";messageInput.focus();return;}
    busy=true;sendButton.disabled=true;status.textContent="Enviando...";
    try{
      const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nickname,message})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"No se pudo enviar.");
      try{localStorage.setItem("bingosan_chat_nickname",nickname);}catch{}
      messageInput.value="";
      await refresh(false);
      status.textContent="Mensaje enviado.";
    }catch(e){status.textContent=e.message||"Error al enviar el mensaje.";}
    finally{busy=false;sendButton.disabled=false;messageInput.focus();}
  });
  refresh(true);
  setInterval(()=>refresh(false),4000);
})();