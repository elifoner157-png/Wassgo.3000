const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../www/modules/mic-diagnostic.js'),'utf8'),context);
const calc=vm.runInContext('calculateMicCalibration',context);
test('Calibration needs enough samples and separates weak speech from ambient',()=>{
 assert.equal(calc([-80],[-45]),null);
 assert.equal(calc(Array(12).fill(-60),Array(20).fill(-57)),null);
 assert.equal(calc(Array(12).fill(-20),Array(20).fill(-5)),null);
 const r=calc(Array(12).fill(-75),Array(20).fill(-52));
 assert.equal(r.ambientDb,-75);assert.equal(r.speechDb,-52);assert.equal(r.recommendedProfile,'whisper');
 assert.equal(calc(Array(12).fill(-65),Array(20).fill(-38)).recommendedProfile,'quiet');
 assert.equal(calc(Array(12).fill(-60),Array(20).fill(-27)).recommendedProfile,'normal');
});
