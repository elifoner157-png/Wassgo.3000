'use strict';
function notesHtml(){return data.notes.map((n,i)=>'<div class="bubble note-item"><span>'+esc(n)+'</span><button data-note="'+i+'" aria-label="Notu sil">Sil</button></div>').join('')}
function bindNotes(){document.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>{if(confirm('Not silinsin mi?')){data.notes.splice(Number(b.dataset.note),1);save();render(state.page==='profile'?'profile':state.page==='inbox'?'inbox':'chat')}})}
