export function samplePad(pad){
 const button=i=>Boolean(pad?.buttons?.[i]?.pressed),axis=i=>{const v=pad?.axes?.[i]??0;return Math.abs(v)<.15?0:v;};
 return {x:axis(0),y:axis(1),fire:button(7),boost:button(0),brake:button(1),start:button(9),restart:button(8),camera:Math.abs(axis(2))+Math.abs(axis(3))>.5||button(5),id:pad?.id??null};
}
export class Input {
 constructor(){this.keys=new Set();this.previous={};this.focused=true;
  window.addEventListener('keydown',e=>{if(e.target.tagName==='BUTTON')return;const key=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' ','enter'].includes(key))e.preventDefault();this.keys.add(key);});
  window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>{this.keys.clear();this.focused=false;});window.addEventListener('focus',()=>this.focused=true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.keys.clear();});
 }
 poll(){const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==='standard'),state=samplePad(pad),k=this.keys;
  if(this.focused){state.x=Math.max(-1,Math.min(1,state.x+Number(k.has('arrowright')||k.has('d'))-Number(k.has('arrowleft')||k.has('a'))));state.y=Math.max(-1,Math.min(1,state.y+Number(k.has('arrowdown')||k.has('s'))-Number(k.has('arrowup')||k.has('w'))));state.fire||=k.has(' ');state.boost||=k.has('shift');state.brake||=k.has('control');state.start||=k.has('enter');state.restart||=k.has('r');state.camera||=k.has('c');}
  else Object.assign(state,{x:0,y:0,fire:false,boost:false,brake:false,start:false,restart:false,camera:false});
  for(const key of ['start','restart','camera'])state[key+'Pressed']=state[key]&&!this.previous[key];this.previous={...state};return state;
 }
}
