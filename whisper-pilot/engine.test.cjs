const test=require('node:test'),assert=require('node:assert/strict'),E=require('./assets/engine.js');
let seed=2;function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296*2-1}
function frame(f,amp=100,noise=4){return E.spectrum(Int16Array.from({length:E.SIZE},(_,i)=>amp*(.55*Math.sin(2*Math.PI*f*i/E.RATE)+.35*Math.sin(2*Math.PI*f*1.7*i/E.RATE)+.1*rnd())+noise*rnd()));}
function room(){return frame(0,0,4)}
const floor=E.noiseProfile(Array.from({length:40},room));
function pattern(seq,amp=100,offset=0){return [room(),room(),...seq.flatMap((f,i)=>Array.from({length:4+(i%2)},()=>frame(f*(1+offset),amp))),...Array.from({length:8},room)]}
const m=new E.Model(),patterns={ac:[500,2000,1000],kapat:[2400,600,400,2500],tamam:[800,1600,800,500],other:[3300,5000,3200]};
test('training and attenuated distinct temporal sequences',()=>{for(const l of E.LABELS)for(let i=0;i<E.REQUIRED;i++)assert.ok(m.add(l,pattern(patterns[l],130,i*.005),floor));for(let i=0;i<E.NEG;i++)assert.ok(m.add('other',pattern(patterns.other,130,i*.01),floor));assert.ok(m.ready());for(const l of E.LABELS){const result=m.predict(pattern(patterns[l],32,.008),floor);console.log(l,result);assert.equal(result.label,l);}assert.equal(m.predict(pattern(patterns.other,35),floor).label,null);});
test('silence never trains or predicts',()=>{const s=Array.from({length:50},room);assert.equal(m.predict(s,floor).label,null);assert.equal(new E.Model().add('ac',s,floor),false)});
test('continuous utterance and silence',()=>{const seg=new E.Segmenter(floor);let results=[];for(const f of [...Array.from({length:30},room),...pattern(patterns.ac,40),...Array.from({length:20},room)]){let r=seg.push(f);if(r)results.push(r)}assert.equal(results.length,1);assert.equal(m.predict(results[0].frames,floor).label,'ac');});
test('sustained sound blocked rather than repeated',()=>{const seg=new E.Segmenter(floor),results=[];for(let i=0;i<170;i++){const r=seg.push(frame(2000,80));if(r)results.push(r)}assert.equal(results.length,1);assert.equal(results[0].frames,null);});
test('matching negative vetoes command',()=>{const n=new E.Model();for(const l of E.LABELS)for(let i=0;i<E.REQUIRED;i++)n.add(l,pattern(patterns[l],130),floor);for(let i=0;i<E.NEG;i++)n.add('other',pattern(patterns.ac,130),floor);assert.equal(n.predict(pattern(patterns.ac,130),floor).label,null);});
