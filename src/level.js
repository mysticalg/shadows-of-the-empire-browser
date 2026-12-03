// Native LStb relocation and scene decoding. No CPU execution or emulator runtime.
export class LevelData {
 constructor(bytes){this.bytes=bytes.slice();this.view=new DataView(this.bytes.buffer);this.base=this.u32(4);this.relocate();}
 u32(o){return this.view.getUint32(o);} i16(o){return this.view.getInt16(o);} f32(o){return this.view.getFloat32(o);}
 offset(p){const o=p-this.base;if(o<0||o>=this.bytes.length)throw Error(`Level pointer outside image: ${p.toString(16)}`);return o;}
 relocate(){const table=this.offset(this.u32(0x3c)),length=this.u32(table),start=table+4+((Math.ceil(length/32)+3)&~3);this.payload=start;
  const strides=[0,72,72,20,24,24,44,12,16];
  for(let i=0;i<length/4;i++){if(!(this.u32(table+4+(i>>>5)*4)&(0x80000000>>>(i&31))))continue;
   const o=start+i*4,value=this.u32(o),type=value>>>24,index=value&0xffffff;let p;
   if(type>=1&&type<=8)p=this.u32(0x10+type*4)+index*strides[type];
   else if(type===9)continue; // Streamed external models require the separate bank importer.
   else p=value?this.base+start+value:0;
   this.view.setUint32(o,p>>>0);
  }
 }
 root(){return this.u32(this.offset(this.u32(0x40)));}
 // Read the shipped first-wave object records directly from the linked level image.
 objectTypes(){const results=[];for(let o=this.payload;o+40<this.bytes.length;o+=4){const tag=String.fromCharCode(...this.bytes.subarray(o,o+4)),flags=this.u32(o+4),count=this.u32(o+8),stride=this.u32(o+12),p=this.u32(o+16);
  if(['ATAT','ATST','PRBT','Spdr','TieF','Stft'].includes(tag)&&flags>0&&flags<256&&count>0&&count<100&&stride>=0x100&&stride<0x1000&&p>=this.base&&p+count*stride<=this.base+this.bytes.length)results.push({tag,flags,count,stride,pointer:p,offset:o});
 }return results;}
}
export function readDisplayList(level,address){
 const cache=[],vertices=[];let o=level.offset(address),steps=0;
 while(o+8<=level.bytes.length&&steps++<10000){const a=level.u32(o),b=level.u32(o+4),op=a>>>24;o+=8;
  if(op===0xb8)break;
  if(op===4){const n=Math.floor(((a>>>4)&0xfff)/33)+1,p=level.offset(b);for(let i=0;i<n;i++){const v=p+i*16;cache[i]={position:[level.i16(v)/8,level.i16(v+2)/8,level.i16(v+4)/8],uv:[level.i16(v+8)/32,level.i16(v+10)/32],color:Array.from(level.bytes.subarray(v+12,v+16),x=>x/255)};}}
  if(op===0xbf){const ids=[(b>>>16)&255,(b>>>8)&255,b&255].map(x=>x/5);if(ids.some(i=>!cache[i]))throw Error('Invalid triangle vertex');vertices.push(...ids.map(i=>cache[i]));}
  if(op===0xb5){const ids=[(b>>>24)&255,(b>>>16)&255,(b>>>8)&255,b&255].map(x=>x/5);if(ids.every(i=>cache[i]))vertices.push(...[0,1,2,0,2,3].map(i=>cache[ids[i]]));}
 }
 return vertices;
}
export const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export function multiply(a,b){const r=Array(16).fill(0);for(let c=0;c<4;c++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[c*4+j]+=a[k*4+j]*b[c*4+k];return r;}
export function transform(m,p){return [0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);}
export function collectScene(level,root,options={}){
 const batches=[],seen=new Set();let nodeCount=0;
 function walk(pointer,matrix,depth){if(options.skipRoots?.has(pointer))return;if(!pointer||depth>80)throw Error('Invalid scene graph depth');const o=level.offset(pointer),tag=level.u32(o),type=tag>>>24,count=level.u32(o+12),table=count?level.offset(level.u32(o+16)):0;nodeCount++;
  if(count>10000)throw Error('Invalid scene child count');let m=matrix;
  if(type===0xd0&&!(options.localRoot&&depth===0)){const n=identity();for(let c=0;c<3;c++)for(let r=0;r<3;r++)n[c*4+r]=level.f32(o+20+c*12+r*4);for(let r=0;r<3;r++)n[12+r]=level.f32(o+56+r*4);m=multiply(matrix,n);}
  if(type===0x30){for(let i=0;i<count;i++){
   const sector=level.offset(level.u32(table+i*4)),dl=level.u32(sector+40);if(!dl)continue;
   const key=dl+':'+m.join(',');if(seen.has(key))continue;seen.add(key);
   const material=level.offset(level.u32(sector+36)),descriptor=level.u32(material+8)?level.offset(level.u32(material+8)):null;
   const texture=descriptor===null?-1:level.u32(descriptor+8),flags=descriptor===null?0:level.u32(descriptor);
   const verts=readDisplayList(level,dl).map(v=>({...v,position:transform(m,v.position)}));if(verts.length)batches.push({vertices:verts,texture,flags,dl,sector});
  }}else if(type===0x50||type===0xd0){const limit=(tag&0x20)&&!options.allLods?Math.min(count,1):count;for(let i=0;i<limit;i++)walk(level.u32(table+i*4),m,depth+1);}
  else throw Error(`Unknown scene node ${type.toString(16)} at ${pointer.toString(16)}`);
 }
 walk(root,identity(),0);return {batches,nodeCount};
}
