'use strict';
function filterChats(){const query=($('searchChats')?.value||'').toLocaleLowerCase('tr-TR');let shown=0;document.querySelectorAll('.chatrow').forEach(b=>{const show=b.textContent.toLocaleLowerCase('tr-TR').includes(query);b.style.display=show?'':'none';if(show)shown++});const msg=$('noMatches');if(msg)msg.hidden=!query||shown>0;document.querySelectorAll('.demo-label').forEach(label=>{label.style.display=query?'none':''})}
function risk(v){return /https?:\/\/|www\.|iban|şifre|parola|doğrulama kodu|acil para/i.test(v)}
