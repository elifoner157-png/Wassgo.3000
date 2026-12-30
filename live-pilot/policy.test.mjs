import test from 'node:test';
import assert from 'node:assert/strict';
import {config,authorize,acceptAudio,startEvent,MAX_BYTES,LIMIT_MS,FRAME_BYTES} from './policy.mjs';
const token='x'.repeat(32),good={NOVA_LIVE_ENABLED:'true',NOVA_LIVE_ORIGIN:'https://pilot.example',NOVA_LIVE_TOKEN:token,NOVA_LIVE_PILOT_ID:'pilot_001',OPENAI_API_KEY:'test-not-real-'+token};
test('default and incomplete config fail closed',()=>{assert.equal(config({}).enabled,false);for(const key of Object.keys(good))assert.equal(config({...good,[key]:''}).enabled,false);assert.equal(config(good).enabled,true);assert.equal(config({...good,NOVA_LIVE_ORIGIN:'http://pilot.example'}).enabled,false);});
test('token match only',()=>{assert.ok(authorize(token,token));assert.ok(!authorize(token,'x'.repeat(31)));assert.ok(!authorize(token,{}));});
test('audio pace, exact format and cap',()=>{assert.ok(acceptAudio(0,FRAME_BYTES,0));assert.ok(!acceptAudio(0,1919,0));assert.ok(!acceptAudio(48000,FRAME_BYTES,0));assert.ok(!acceptAudio(MAX_BYTES,FRAME_BYTES,119999));assert.ok(!acceptAudio(0,FRAME_BYTES,LIMIT_MS));});
test('model and audio contract pinned, no tools',()=>{const e=startEvent();assert.equal(e.session.model,'gpt-live-1.2');assert.equal(e.session.audio.format.rate,24000);assert.equal(e.session.delegation.type,'client');assert.equal(e.session.tools,undefined);});
