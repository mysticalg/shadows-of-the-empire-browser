import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stepFlight,wrapAngle} from '../src/flight.js';
import {samplePad} from '../src/input.js';
const cases=JSON.parse(readFileSync(new URL('fixtures/flight-reference.json',import.meta.url)));
test('native control formulas agree with retail MIPS oracle',()=>{for(const c of cases){const s={position:[0,0,84],yaw:c.yaw,pitch:c.pitch,bank:c.bank};stepFlight(s,{x:c.stickX/80,y:-c.stickY/80},c.dt,84);for(const k of ['yaw','pitch','bank'])assert.ok(Math.abs(wrapAngle(s[k]-c.expected[k]))<.00008,`${k}: ${s[k]} vs ${c.expected[k]} for ${JSON.stringify(c)}`);}});
test('standard pad mapping and disconnect release input',()=>{const buttons=Array.from({length:17},()=>({pressed:false}));buttons[7].pressed=true;buttons[9].pressed=true;const p=samplePad({axes:[.1,-.75,0,0],buttons,id:'test pad'});assert.equal(p.x,0);assert.equal(p.y,-.75);assert.equal(p.fire,true);assert.equal(p.start,true);assert.deepEqual(samplePad(null),{x:0,y:0,fire:false,boost:false,brake:false,start:false,restart:false,camera:false,id:null});});
