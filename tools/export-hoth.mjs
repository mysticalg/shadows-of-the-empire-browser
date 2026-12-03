// Usage: node tools/export-hoth.mjs path/to/source.z64
// Publishes only decoded geometry, texture pixels and selected object records.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {inspectRom,decodeSegment,EXPECTED_SHA256} from '../src/rom.js';
import {LevelData,collectScene} from '../src/level.js';
import {TextureBank} from '../src/textures.js';
const rom=new Uint8Array(readFileSync(process.argv[2]));
if(createHash('sha256').update(rom).digest('hex')!==EXPECTED_SHA256)throw Error('Unsupported source revision');
const level=new LevelData(decodeSegment(rom,inspectRom(rom).segments[3])),bank=new TextureBank(rom),types=level.objectTypes();
mkdirSync('assets/hoth/textures',{recursive:true});
const skipRoots=new Set();
for(const t of types)for(let i=0;i<t.count;i++)skipRoots.add(level.u32(level.offset(t.pointer)+i*t.stride+(['ATST','PRBT'].includes(t.tag)?0xf0:0xb0)));
const models={world:collectScene(level,level.root(),{skipRoots})},objects={};
for(const t of types){const o=level.offset(t.pointer),root=level.u32(o+(['ATST','PRBT'].includes(t.tag)?0xf0:0xb0));models[t.tag]=collectScene(level,root,{localRoot:true});objects[t.tag]=Array.from({length:t.count},(_,i)=>{const p=o+i*t.stride;return {position:[8,12,16].map(k=>level.f32(p+k)),angles:[20,24,28].map(k=>level.f32(p+k)),flags:level.u32(p+4)};});}
const shipOffset=level.offset(types.find(t=>t.tag==='Spdr').pointer),waveTable=level.offset(level.u32(shipOffset+0x218)),waves=[];
for(let i=0;i<4;i++){const wave=[];let p=level.offset(level.u32(waveTable+i*4));while(level.u32(p)){const tag=String.fromCharCode(...level.bytes.subarray(p,p+4)),count=level.u32(p+4),data=level.offset(level.u32(p+8));if(tag!=='Spdr')for(let j=0;j<count;j++)wave.push({tag,position:[0,4,8].map(k=>level.f32(data+j*24+k)),angles:[12,16,20].map(k=>level.f32(data+j*24+k))});p+=12;}waves.push(wave);}
let cursor=0;const arrays=[],metadata={version:1,sourceSha256:EXPECTED_SHA256,models:{},objects,waves,textures:{}};
const ids=new Set();
for(const [name,model]of Object.entries(models)){
 const groups=new Map();for(const b of model.batches){const key=b.texture+':'+b.flags;if(!groups.has(key))groups.set(key,{texture:b.texture,flags:b.flags,vertices:[]});groups.get(key).vertices.push(...b.vertices);}
 metadata.models[name]=[];
 for(const batch of groups.values()){ids.add(batch.texture);const a=new Float32Array(batch.vertices.length*9);let p=0;for(const v of batch.vertices){a.set([...v.position,...v.uv,...v.color],p);p+=9;}
  metadata.models[name].push({texture:batch.texture,flags:batch.flags,offset:cursor,count:batch.vertices.length});arrays.push(Buffer.from(a.buffer));cursor+=a.byteLength;
 }
}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const tag=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([tag,data])));return Buffer.concat([length,tag,data,crc]);}
function png(t){const header=Buffer.alloc(13);header.writeUInt32BE(t.width);header.writeUInt32BE(t.height,4);header[8]=8;header[9]=6;const rows=Buffer.alloc((t.width*4+1)*t.height);for(let y=0;y<t.height;y++)rows.set(t.pixels.subarray(y*t.width*4,(y+1)*t.width*4),y*(t.width*4+1)+1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
for(const id of ids){if(id<0)continue;const t=bank.decode(id);if(!t)throw Error(`Texture ${id} missing`);metadata.textures[id]={width:t.width,height:t.height,sx:t.sx,sy:t.sy,wrapS:t.wrapS,wrapT:t.wrapT,file:`textures/${id}.png`};writeFileSync(`assets/hoth/textures/${id}.png`,png(t));}
writeFileSync('assets/hoth/geometry.mesh',Buffer.concat(arrays));writeFileSync('assets/hoth/scene.json',JSON.stringify(metadata));
console.log('Exported triangles',Object.fromEntries(Object.entries(metadata.models).map(([k,b])=>[k,b.reduce((n,x)=>n+x.count/3,0)])),'textures',Object.keys(metadata.textures).length,'geometry bytes',cursor,'waves',waves.map(w=>w.map(o=>o.tag)));
