import * as THREE from '../vendor/three/three.module.js';
export {THREE};
export const nativeVector=p=>new THREE.Vector3(p[0],p[2],-p[1]);
export function buildModelTemplates(data,buffer,textures=new Map()){
 const templates={};
 for(const[name,batches]of Object.entries(data.models)){const group=new THREE.Group();for(const b of batches){const raw=new Float32Array(buffer,b.offset,b.count*9),pos=new Float32Array(b.count*3),uv=new Float32Array(b.count*2),t=data.textures[b.texture];for(let i=0;i<b.count;i++){pos.set([raw[i*9],raw[i*9+2],-raw[i*9+1]],i*3);uv.set([raw[i*9+3]*(t?.sx??1)/(t?.width??1),raw[i*9+4]*(t?.sy??1)/(t?.height??1)],i*2);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(pos,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));geometry.computeVertexNormals();
  const material=new THREE.MeshLambertMaterial({map:textures.get(b.texture)??null,color:0xffffff,side:THREE.DoubleSide,alphaTest:.4});const mesh=new THREE.Mesh(geometry,material);mesh.userData.texture=b.texture;group.add(mesh);
 }templates[name]=group;}
 return templates;
}
export class Renderer {
 constructor(canvas){this.canvas=canvas;this.renderer=new THREE.WebGLRenderer({canvas,antialias:false});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0xa6b8cd);this.scene.fog=new THREE.Fog(0xa6b8cd,1600,5000);this.camera=new THREE.PerspectiveCamera(60,1,.5,10000);this.scene.add(new THREE.HemisphereLight(0xe8f2ff,0x7e8790,2));const sun=new THREE.DirectionalLight(0xffffff,1.5);sun.position.set(-500,1000,300);this.scene.add(sun);this.raycaster=new THREE.Raycaster();this.templates={};this.materials=new Map();this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();}
 resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 async load(){const response=await fetch('assets/hoth/scene.json');if(!response.ok)throw Error('Hoth metadata could not load');this.data=await response.json();const geometryResponse=await fetch('assets/hoth/geometry.mesh');if(!geometryResponse.ok)throw Error('Hoth geometry could not load');const buffer=await geometryResponse.arrayBuffer(),textures=new Map(),loader=new THREE.TextureLoader();
  const pending=Object.entries(this.data.textures);
  await Promise.all(Array.from({length:4},async()=>{while(pending.length){const[id,t]=pending.shift();let image;try{image=await loader.loadAsync('assets/hoth/'+t.file);}catch{try{image=await loader.loadAsync('assets/hoth/'+t.file);}catch{throw Error(`Texture ${id} could not load. Reload to retry.`);}}image.colorSpace=THREE.SRGBColorSpace;image.magFilter=THREE.LinearFilter;image.minFilter=THREE.LinearFilter;image.wrapS=t.wrapS&2?THREE.ClampToEdgeWrapping:t.wrapS&1?THREE.MirroredRepeatWrapping:THREE.RepeatWrapping;image.wrapT=t.wrapT&2?THREE.ClampToEdgeWrapping:t.wrapT&1?THREE.MirroredRepeatWrapping:THREE.RepeatWrapping;image.flipY=false;textures.set(Number(id),image);}}));
  this.templates=buildModelTemplates(this.data,buffer,textures);
  this.world=this.templates.world;this.scene.add(this.world);this.colliders=this.world.children;this.world.updateMatrixWorld(true);return this.data;
 }
 model(tag,position,angles){const group=this.templates[tag].clone();group.position.copy(nativeVector(position));this.setAngles(group,angles[0],angles[1],angles[2]);this.scene.add(group);return group;}
 setAngles(model,yaw,pitch,bank){model.rotation.order='YXZ';model.rotation.set(pitch*Math.PI/180,yaw*Math.PI/180,-bank*Math.PI/180);}
 groundAt(position){this.raycaster.set(nativeVector([position[0],position[1],Math.min(position[2]+10,500)]),new THREE.Vector3(0,-1,0));this.raycaster.far=1000;return this.raycaster.intersectObjects(this.colliders,false).find(h=>h.point.y<=position[2]+3)?.point.y??0;}
 sweep(from,to,objects=this.colliders,margin=0){const start=nativeVector(from),end=nativeVector(to),delta=end.sub(start),distance=delta.length();if(distance<1e-8)return null;this.raycaster.set(start,delta.normalize());this.raycaster.far=distance+margin;return this.raycaster.intersectObjects(objects,true)[0]??null;}
 render(flight,cameraMode=0,snap=false){const yaw=flight.yaw*Math.PI/180,pitch=flight.pitch*Math.PI/180,forward=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)),target=nativeVector(flight.position);const desired=cameraMode===1?target.clone().addScaledVector(forward,6).add(new THREE.Vector3(0,2,0)):target.clone().addScaledVector(forward,-36).add(new THREE.Vector3(0,10,0));if(snap)this.camera.position.copy(desired);else this.camera.position.lerp(desired,.18);this.camera.up.set(0,1,0);this.camera.lookAt(target.addScaledVector(forward,150));this.renderer.render(this.scene,this.camera);}
}
