import {Renderer} from './render.js';
import {Input} from './input.js';
import {HothGame} from './game.js';
const $=s=>document.querySelector(s),overlay=$('#overlay'),message=$('#message'),start=$('#start'),input=new Input();
let game,renderer;
function begin(){if(!game)return;if(['dead','cleared'].includes(game.state))game.reset();game.start();$('#screen').focus();}
start.onclick=begin;$('#pause').onclick=()=>{game?.pause();$('#screen').focus();};$('#restart').onclick=()=>{game?.reset();game?.start();$('#screen').focus();};$('#fullscreen').onclick=()=>$('#game').requestFullscreen().catch(e=>$('#notice').textContent=e.message);
window.addEventListener('blur',()=>{if(game?.state==='running')game.pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&game?.state==='running')game.pause();});
try{renderer=new Renderer($('#screen'));const data=await renderer.load();game=new HothGame(renderer,data);start.disabled=false;message.textContent='Four Imperial probe droids are approaching Echo Base.';$('#pause').disabled=false;$('#restart').disabled=false;
 // Small, read-only status hook for regression tests; no research UI.
 window.hothStatus=()=>({state:game.state,position:[...game.flight.position],yaw:game.flight.yaw,pitch:game.flight.pitch,bank:game.flight.bank,health:game.health,kills:game.kills,shots:game.shots,hits:game.hits,projectiles:game.projectiles.length,targets:game.actors.filter(a=>a.alive).map(a=>({tag:a.tag,position:[...a.position]})),calls:renderer.renderer.info.render.calls,triangles:renderer.renderer.info.render.triangles});
 let last=performance.now(),accumulator=0,prior='';
 function frame(now){const state=input.poll();$('#pad').textContent=state.id?`Controller: ${state.id}`:'Press a controller button to connect';if(state.startPressed){if(game.state==='ready'||game.state==='dead'||game.state==='cleared')begin();else game.pause();}if(state.restartPressed){game.reset();game.start();}
  const elapsed=Math.min((now-last)/1000,.1);last=now;if(game.state==='running'){accumulator+=elapsed;while(accumulator>=1/60){game.update(1/60,state);accumulator-=1/60;}}else accumulator=0;
  renderer.render(game.flight,game.cameraMode);if(game.state==='dead')game.player.visible=false;
  if(prior!==game.state){prior=game.state;overlay.hidden=game.state==='running';$('#hud').hidden=game.state==='ready';$('#crosshair').hidden=game.state!=='running';if(game.state==='paused'){message.textContent='Paused';start.textContent='Resume flight';}if(game.state==='dead'){message.textContent='Snowspeeder lost. Try again.';start.textContent='Restart flight';}if(game.state==='cleared'){message.textContent='First wave cleared. Later waves are still in development.';start.textContent='Fly again';}}
  $('#health').textContent=`SHIELDS ${Math.round(game.health)}%`;$('#targets').textContent=`PROBES ${game.kills} / ${game.actors.length}`;$('#speed').textContent=`SPEED ${Math.round(game.flight.speed)}`;$('#notice').textContent=game.noticeTime>0?game.notice:'';$('#pause').textContent=game.state==='paused'?'Resume':'Pause';$('#screen').style.filter=game.damageFlash>0?'sepia(1) saturate(4) hue-rotate(320deg)':'none';requestAnimationFrame(frame);
 }requestAnimationFrame(frame);
}catch(e){message.textContent='Unable to load the game: '+e.message;console.error(e);}
