'use strict';
const demoChats=[
 ['Zeynep','Akşamki buluşma saat kaçta? 🌙','20:47',2,'Z'],
 ['Baba','Yarın geldiğinde uğra, konuşalım.','19:30',0,'B'],
 ['Aile Grubu','Annem: Yemek hazır, geliyorsanız…','18:12',3,'A'],
 ['İş – Proje Ekibi','Yeni tasarım dosyası paylaşıldı.','16:25',0,'İ'],
 ['Mert','Mars seyahati planı netleşti! 🚀','14:03',0,'M']
];
function node(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e}
function chatRow({name,preview='',time='',avatar='',unread=0,pinned=false,notes=false,demoIndex=-1,click}){
 const button=node('button','chatrow');button.type='button';
 const a=node('span','avatar'+(notes?' note-icon':'')+(demoIndex>=0?' demo-'+demoIndex:''),notes?'':avatar||name.slice(0,1).toLocaleUpperCase('tr-TR'));
 if(notes)a.innerHTML='<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>';
 const c=node('span','chat-copy');c.append(node('span','chat-name',name),node('span','chat-preview',preview));
 const meta=node('span','chat-meta');if(time)meta.append(node('span','',time));
 if(unread)meta.append(node('span','unread',String(unread)));
 else if(pinned)meta.append(node('span','pin','⌑'));
 button.append(a,c,meta);button.onclick=click;return button;
}
const constellationPeople=[["Zeynep", 24.75, 12.12, 15.92, 0], ["Aile Grubu", 78.44, 10.4, 15.63, 1], ["Baba", 58.03, 21.72, 14.47, 2], ["Ahmet", 33.43, 34.04, 13.31, 3], ["Burak", 85.96, 34.24, 13.31, 4], ["İş - Proje Ekibi", 14.47, 43.03, 13.6, 5], ["Elif", 50.65, 42.32, 11.0, 6], ["Selin", 69.46, 46.06, 13.02, 7], ["Can", 38.21, 55.35, 11.14, 8], ["Melis", 82.2, 61.41, 13.02, 9], ["Deniz", 21.27, 65.45, 12.45, 10], ["Mert", 61.94, 67.68, 12.74, 11], ["Ayşe", 38.06, 75.45, 11.58, 12], ["Kerem", 53.4, 86.67, 12.3, 13]];
function openHomeNotes(){
 const s=$('noteSection');if(!s)return;s.classList.add('notes-open');const details=s.querySelector('details');if(details)details.open=true;s.scrollIntoView?.({block:'nearest'});$('note')?.focus();
}




