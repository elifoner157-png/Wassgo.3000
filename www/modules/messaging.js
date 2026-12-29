'use strict';
function lastTime(value){const t=new Date(Number(value));return Number(value)>0&&!isNaN(t.getTime())?t.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'}):''}

function watchChats(){if(!db||!state.user){error('Firebase mesajlaşma bağlantısı bulunamadı.');return}
 const uid=state.user.uid;let listRevision=0;
 watch({reference:'chats',compositeFilter:{type:'and',queryConstraints:[{type:'where',fieldPath:'members',opStr:'array-contains',value:uid}]},queryConstraints:[{type:'limit',limit:100}]},docs=>{
  const el=$('chats');if(!el)return;el.replaceChildren();const activeEpoch=state.epoch,revision=++listRevision;
  const items=[];
  for(const d of docs){const id=docId(d),m=d.data?.members;const p=WassGoChatContract.conversation(uid,id,m);if(!p)continue;items.push({id,peer:p.peer,last:null})}
  const repaint=()=>{if(activeEpoch!==state.epoch||revision!==listRevision||!$('chats'))return;el.replaceChildren();
   items.sort((a,b)=>Number(data.pins.includes(b.id))-Number(data.pins.includes(a.id))||Number(b.last?.createdAt||0)-Number(a.last?.createdAt||0));
   const real=node('div','real-chat-map');if(items.length)el.append(real);else el.append(node('p','muted','Henüz bir sohbet yok. Yeni düğmesiyle sohbet başlatabilirsin.'));
   for(const item of items){let {id,peer,last}=item;real.append(chatRow({name:data.aliases[peer]||'Kullanıcı · '+String(peer).slice(0,10),preview:typeof last?.text==='string'?last.text:'Sohbeti aç',time:lastTime(last?.createdAt),pinned:data.pins.includes(id),click:()=>openChat(id,peer)}))}
   filterChats();
  };
  repaint();
  if(typeof db.getCollection==='function'){
   // Limit concurrent one-message queries. Real messages are never replaced by demo content.
   let next=0;async function worker(){while(next<items.length&&activeEpoch===state.epoch&&revision===listRevision){const item=items[next++];try{item.last=await WassGoFirestore.lastMessage(item.id)}catch{}}}
   Promise.all(Array.from({length:Math.min(4,items.length)},worker)).then(repaint);
  }
 })
}
async function newChat(){if(!state.user||!db)return;const uid=state.user.uid,peer=$('peer').value.trim(),alias=$('alias').value.trim();if(!/^[A-Za-z0-9_-]{8,128}$/.test(peer))throw Error('Karşı tarafın geçerli kullanıcı kodunu yaz.');if(peer===uid)throw Error('Kendi kodunla sohbet açamazsın. Diğer hesabın kodunu kullan.');const members=[uid,peer].sort(),id=members.join(':');const btn=$('newChat');btn.disabled=true;
 try{await WassGoFirestore.createChat(peer);if(state.user?.uid!==uid)return;
 if(alias){data.aliases[peer]=alias;save()}if((state.page==='chat'||state.page==='inbox')&&state.user?.uid===uid)openChat(id,peer);
 }finally{if(btn.isConnected)btn.disabled=false}
}
function openChat(id,peer,options={}){if(!state.user)return;if(WassGoChatContract.pair(state.user.uid,peer)?.id!==id){error('Geçersiz sohbet.');return}begin('thread');state.active=id;state.peer=peer;
 $('main').innerHTML='<button id="back">← Sohbetler</button><h1>'+esc(data.aliases[peer]||'Kullanıcı · '+peer.slice(0,10))+'</h1><p class="muted">Test sürümü · Uçtan uca şifreleme henüz yok.</p><div class="tools-row"><button id="renameChat">Adlandır</button><button id="pinChat">'+(data.pins.includes(id)?'Sabitlemeyi kaldır':'Sabitle')+'</button></div><section id="messages">Mesajlar yükleniyor…</section><section><div class="row"><input id="msg" maxlength="2000" placeholder="Mesaj yaz" autocomplete="off"><button id="send" class="gold">Gönder</button></div></section>';
 action('back',()=>render('inbox'));action('renameChat',()=>{const v=prompt('Kişinin adı',data.aliases[peer]||'');if(v!==null){if(v.trim())data.aliases[peer]=v.trim().slice(0,60);else delete data.aliases[peer];save();openChat(id,peer)}});action('pinChat',()=>{data.pins=data.pins.includes(id)?data.pins.filter(x=>x!==id):[...data.pins,id];save();$('pinChat').textContent=data.pins.includes(id)?'Sabitlemeyi kaldır':'Sabitle'});action('send',sendMessage);$('msg').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('send')?.click()}});
 $('msg').value=options.draft||'';captureView();let restoredScroll=options.scroll;const uid=state.user.uid;watch({reference:'chats/'+id+'/messages',queryConstraints:[{type:'orderBy',fieldPath:'createdAt',directionStr:'desc'},{type:'limit',limit:100}]},docs=>{
 const el=$('messages');if(!el)return;el.replaceChildren();for(const d of docs.slice().reverse()){let m=WassGoChatContract.message(uid,id,d.data);if(!m)continue;const row=document.createElement('div');row.className='bubble '+(m.senderId===uid?'mine':'theirs');row.textContent=m.text;const time=document.createElement('time');const t=new Date(m.createdAt);if(!isNaN(t.getTime()))time.textContent=t.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});row.append(time);if(m.senderId!==uid&&risk(m.text)){const alert=document.createElement('div');alert.className='scam';alert.textContent='⚠ Dikkat: bağlantı veya hassas bilgi talebi olabilir. Göndereni doğrula; kod ve şifre paylaşma.';row.append(alert)}el.append(row)}if(!el.children.length)el.textContent='Henüz mesaj yok. İlk mesajı sen gönder.';if(restoredScroll!=null){el.scrollTop=restoredScroll;restoredScroll=null}else el.scrollTop=el.scrollHeight
 })
}
async function sendMessage(){if(!state.user||!state.active)return;const input=$('msg'),btn=$('send'),text=input.value.trim();if(!text||btn.disabled)return;const id=state.active;btn.disabled=true;try{await WassGoFirestore.sendText(id,text);if(input.isConnected&&input.value.trim()===text){input.value='';captureView()}}finally{if(btn.isConnected)btn.disabled=false}}
