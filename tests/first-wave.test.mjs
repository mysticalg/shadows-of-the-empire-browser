import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THREE,Renderer,buildModelTemplates} from '../src/render.js';
import {HothGame} from '../src/game.js';
import {samplePad} from '../src/input.js';
test('original first-wave assets support a complete native combat loop',()=>{
 const root=new URL('../assets/hoth/',import.meta.url),data=JSON.parse(readFileSync(new URL('scene.json',root))),bytes=readFileSync(new URL('geometry.mesh',root));
 const renderer=Object.create(Renderer.prototype);renderer.scene=new THREE.Scene();renderer.raycaster=new THREE.Raycaster();renderer.templates=buildModelTemplates(data,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));renderer.world=renderer.templates.world;renderer.scene.add(renderer.world);renderer.colliders=renderer.world.children;renderer.world.updateMatrixWorld(true);renderer.render=()=>{};
 const game=new HothGame(renderer,data);game.start();
 for(let frame=0;frame<60*60&&game.state==='running';frame++){
  const s=game.flight,p=s.position,target=game.actors.filter(a=>a.alive).sort((a,b)=>Math.hypot(...a.position.map((v,i)=>v-p[i]))-Math.hypot(...b.position.map((v,i)=>v-p[i])))[0];
  const d=target.position.map((v,i)=>v-p[i]),distance=Math.hypot(d[0],d[1]),yaw=Math.atan2(-d[0],d[1])*180/Math.PI,pitch=Math.atan2(d[2],distance)*180/Math.PI,error=((yaw-s.yaw+540)%360)-180;
  let x=Math.max(-1,Math.min(1,(-error*2-s.bank*.8)/78.4)),y=Math.max(-1,Math.min(1,(pitch-s.pitch)*.16+.04));if(Math.abs(x)<.32&&Math.abs(error)>1)x=-Math.sign(error)*.32;if(Math.abs(y)<.32&&Math.abs(pitch-s.pitch)>1)y=Math.sign(pitch-s.pitch)*.32;
  const buttons=Array.from({length:17},()=>({pressed:false}));buttons[7].pressed=true;buttons[0].pressed=distance>700;buttons[1].pressed=distance<450;
  game.update(1/60,samplePad({axes:[x,y,0,0],buttons}));
 }
 assert.equal(game.state,'cleared');assert.equal(game.kills,4);assert.equal(game.hits,12);assert.ok(game.health>0&&game.health<100);
 const before=[...game.flight.position];game.pause();game.update(1/60,samplePad(null));assert.deepEqual(game.flight.position,before);
 game.reset();assert.equal(game.kills,0);assert.equal(game.health,100);assert.equal(game.actors.length,4);assert.equal(game.projectiles.length,0);
});
