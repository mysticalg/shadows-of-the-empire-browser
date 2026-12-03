import {THREE,nativeVector} from './render.js';
import {stepFlight} from './flight.js';
const DEG=Math.PI/180;
// Combat orchestration is provisional. Actor models, terrain and wave-0 placements
// are extracted originals; PRBT state-machine and damage parity remain open.
export class HothGame {
 constructor(renderer,data){this.renderer=renderer;this.data=data;this.state='ready';this.projectiles=[];this.effects=[];this.actors=[];this.cameraMode=0;this.time=0;this.kills=0;this.shots=0;this.hits=0;this.damageFlash=0;this.notice='';this.player=renderer.model('Spdr',[1250,1750,84],[137,0,0]);this.reset();this.state='ready';}
 reset(){for(const a of this.actors)this.renderer.scene.remove(a.model);for(const b of this.projectiles)this.removeProjectile(b);for(const e of this.effects){this.renderer.scene.remove(e.model);e.model.geometry.dispose();e.model.material.dispose();}this.effects=[];this.projectiles=[];this.actors=[];this.kills=0;this.shots=0;this.hits=0;this.time=0;this.fireCooldown=0;this.health=100;this.invulnerable=0;this.notice='';this.noticeTime=0;this.flight={position:[1250,1750,84],yaw:137,pitch:0,bank:0,speed:120,motionYaw:137,motionPitch:0};
  this.data.waves[0].forEach((o,i)=>{const model=this.renderer.model(o.tag,o.position,o.angles);this.actors.push({tag:o.tag,model,position:[...o.position],angles:[...o.angles],health:30,alive:true,nextFire:3+i*.8});});
  this.sync();this.renderer.render(this.flight,this.cameraMode,true);
 }
 start(){this.state='running';}
 pause(){if(this.state==='running')this.state='paused';else if(this.state==='paused')this.state='running';}
 sync(){this.player.position.copy(nativeVector(this.flight.position));this.renderer.setAngles(this.player,this.flight.yaw,this.flight.pitch,this.flight.bank);this.player.visible=this.cameraMode===0;}
 forward(){const y=this.flight.yaw*DEG,p=this.flight.pitch*DEG;return[-Math.sin(y)*Math.cos(p),Math.cos(y)*Math.cos(p),Math.sin(p)];}
 shoot(){const forward=this.forward(),yaw=this.flight.yaw*DEG,right=[Math.cos(yaw),Math.sin(yaw),0];for(const side of [-1,1]){const p=this.flight.position.map((v,i)=>v+forward[i]*10+right[i]*3.5*side);this.spawnProjectile(p,forward,1000,'player');}this.shots++;}
 spawnProjectile(position,direction,speed,owner){const geometry=new THREE.CylinderGeometry(.18,.18,8,4),material=new THREE.MeshBasicMaterial({color:owner==='player'?0xff3838:0x55ff55}),model=new THREE.Mesh(geometry,material),v=nativeVector(direction).normalize();model.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v);model.position.copy(nativeVector(position));this.renderer.scene.add(model);this.projectiles.push({position:[...position],velocity:direction.map(x=>x*speed),owner,life:1.3,model});}
 removeProjectile(b){this.renderer.scene.remove(b.model);b.model.geometry.dispose();b.model.material.dispose();}
 explode(position,size=6){const geometry=new THREE.SphereGeometry(size,10,6),material=new THREE.MeshBasicMaterial({color:0xffa324,transparent:true,opacity:.9}),model=new THREE.Mesh(geometry,material);model.position.copy(nativeVector(position));this.renderer.scene.add(model);this.effects.push({model,life:.6});}
 damage(amount){if(this.invulnerable>0)return;this.health=Math.max(0,this.health-amount);this.invulnerable=1;this.damageFlash=.3;if(this.health===0){this.state='dead';this.explode(this.flight.position,13);this.player.visible=false;}}
 update(dt,input){if(this.state!=='running')return;this.time+=dt;this.invulnerable=Math.max(0,this.invulnerable-dt);this.damageFlash=Math.max(0,this.damageFlash-dt);this.noticeTime=Math.max(0,this.noticeTime-dt);this.fireCooldown-=dt;
  if(input.cameraPressed)this.cameraMode=1-this.cameraMode;
  const old=[...this.flight.position],ground=this.renderer.groundAt(old);stepFlight(this.flight,input,dt,old[2]-ground);
  const collision=this.renderer.sweep(old,this.flight.position,undefined,2);
  if(collision||this.flight.position[2]<ground+2){this.flight.position=[...old];this.flight.position[2]=Math.max(old[2],ground+6);this.flight.pitch=20;this.damage(25);this.explode(this.flight.position,3);}
  if(Math.hypot(this.flight.position[0],this.flight.position[1])>3100){this.notice='Return to the battle area';this.noticeTime=2;if(Math.hypot(this.flight.position[0],this.flight.position[1])>3400){this.flight.yaw=Math.atan2(this.flight.position[0],-this.flight.position[1])/DEG;this.flight.motionYaw=this.flight.yaw;}}
  if(input.fire&&this.fireCooldown<=0){this.shoot();this.fireCooldown=.3;}
  this.sync();
  for(const actor of this.actors){if(!actor.alive)continue;actor.model.position.y=actor.position[2]+Math.sin(this.time*2)*.6;actor.nextFire-=dt;
   const delta=this.flight.position.map((v,i)=>v-actor.position[i]),distance=Math.hypot(...delta);
   if(actor.nextFire<=0&&distance<650&&distance>10){actor.nextFire=2.5;const origin=[...actor.position];origin[2]+=3;const dir=this.flight.position.map((v,i)=>(v-origin[i])/Math.hypot(...this.flight.position.map((v,i)=>v-origin[i])));this.spawnProjectile(origin,dir,280,'enemy');}
   if(distance<12){this.damage(30);actor.model.position.x+=1;}
  }
  const survivors=[];
  this.renderer.scene.updateMatrixWorld(true);
  for(const b of this.projectiles){const old=[...b.position];b.position=b.position.map((v,i)=>v+b.velocity[i]*dt);b.life-=dt;
   if(b.owner==='player'){let closest=null;for(const actor of this.actors){if(!actor.alive)continue;const hit=this.renderer.sweep(old,b.position,[actor.model]);if(hit&&(!closest||hit.distance<closest.hit.distance))closest={actor,hit};}
    const wall=this.renderer.sweep(old,b.position);
    if(closest&&(!wall||closest.hit.distance<wall.distance)){b.life=0;this.hits++;closest.actor.health-=10;this.explode([closest.hit.point.x,-closest.hit.point.z,closest.hit.point.y],2);if(closest.actor.health<=0){closest.actor.alive=false;closest.actor.model.visible=false;this.kills++;this.explode(closest.actor.position,10);}}
    else if(wall)b.life=0;
   }else{const p=nativeVector(this.flight.position),start=nativeVector(old),end=nativeVector(b.position),segment=new THREE.Line3(start,end),near=segment.closestPointToPoint(p,true,new THREE.Vector3());if(near.distanceTo(p)<6){b.life=0;this.damage(10);}else if(this.renderer.sweep(old,b.position))b.life=0;}
   if(b.life<=0)this.removeProjectile(b);else{b.model.position.copy(nativeVector(b.position));survivors.push(b);}
  }this.projectiles=survivors;
  this.effects=this.effects.filter(e=>{e.life-=dt;e.model.scale.multiplyScalar(1+dt*2);e.model.material.opacity=Math.max(0,e.life/.6);if(e.life<=0){this.renderer.scene.remove(e.model);e.model.geometry.dispose();e.model.material.dispose();return false;}return true;});
  if(this.kills===this.actors.length)this.state='cleared';
 }
}
