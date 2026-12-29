'use strict';
function respond(v){const lower=v.toLocaleLowerCase('tr-TR');let reply='Şu an yerel asistanım, her konuda yanıt veremiyorum. İstersen bir not alabilir, bir bilgiyi hatırlayabilir veya gününün nasıl geçtiğini dinleyebilirim.';let end=false,page=null;
if(/rahat bırak|dinlenmek istiyorum|sessiz mod|sus artık/.test(lower)){data.quiet=true;end=true;reply='Tabii, seni rahat bırakıyorum. İstediğin zaman yine konuşabiliriz.'}
else if(/^(hatırla|kaydet)\s/.test(lower)){data.memory.push(v.replace(/^\S+\s/,''));reply='Bunu hafızama kaydettim.'}
else if(/hafızam|neler hatırlıyorsun/.test(lower)){reply=data.memory.length?'Kaydettiğin bilgiler: '+data.memory.join('; '):'Henüz hafızana bilgi kaydetmedin.'}
else if(/^(not al|not yaz)\s/.test(lower)){data.notes.push(v.replace(/^not (al|yaz)\s/i,''));reply='Kişisel notunu kaydettim.'}
else if(/sohbetleri aç/.test(lower)){page='chat';end=true;reply='Sohbetleri açıyorum.'}
else if(/profili aç/.test(lower)){page='profile';end=true;reply='Profilini açıyorum.'}
else if(/görüşürüz|hoşça kal|konuşmayı bitir/.test(lower)){end=true;reply='Görüşürüz! Kendine iyi bak.'}
else if(/saat kaç/.test(lower)){reply='Saat '+new Date().toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+'.'}
else if(/bugün günlerden|tarih ne/.test(lower)){reply='Bugün '+new Date().toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long'})+'.'}
else if(/merhaba|selam|günaydın|nasılsın/.test(lower)){reply='Merhaba! Ben buradayım. Sen nasılsın?'}
else if(/yorgun|yoruldum/.test(lower)){reply='Yoğun bir gün olmuş gibi. İstersen biraz dinlenebilirsin. Bugün seni en çok ne yordu?'}
else if(/üzgün|moralim bozuk|kötü hissediyorum/.test(lower)){reply='Bunu duyduğuma üzüldüm. İstersen bugün seni neyin üzdüğünü anlatabilirsin.'}
else if(/iyiyim|mutluyum|çok güzel/.test(lower)){reply='Buna sevindim! Bugünün en güzel yanı neydi?'}
else if(/teşekkür/.test(lower)){reply='Rica ederim!'}
save();return {reply,end,page}}
