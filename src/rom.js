export const EXPECTED_SHA256='e7085e013123537f34e0edec8801318016da4dbac424172d6dc5f3b67d98642c';
export function inspectRom(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), text=(a,n)=>new TextDecoder().decode(bytes.subarray(a,a+n)).split('\0')[0];
 if(bytes.length!==0xc00000||v.getUint32(0)!==0x80371240||text(0x1f30,4)!=='Ogre')throw Error('Expected the USA Rev 2 big-endian .z64 ROM (12 MiB).');
 const segments=Array.from({length:32},(_,index)=>{
  const offset=v.getUint32(0x1f70+index*4), packed=v.getUint32(0x1ff0+index*4), length=packed&0xffffff;
  if(offset+length>bytes.length)throw Error('Segment range exceeds ROM');
  return {index,name:text(0x2070+index*64,64),offset,length,codec:index?'huffman':'lz'};
 });
 return {title:text(0x20,20),revision:bytes[0x3f],entry:v.getUint32(8),segments,executable:{offset:v.getUint32(0x1f38),end:v.getUint32(0x1f3c)}};
}
// Retail boot routine 0x8000051C: low-bit-first flags and absolute 4 KiB dictionary.
export function decodeLz(input,maxSize=8*1024*1024){
 const ring=new Uint8Array(4096),out=new Uint8Array(maxSize);let p=0,n=0,r=1;
 const read=()=>{if(p>=input.length)throw Error('Truncated LZ stream');return input[p++];};
 while(true){const flags=read();for(let bit=0;bit<8;bit++){
  if(flags&(1<<bit)){const c=read();if(n>=maxSize)throw Error('LZ output limit');out[n++]=ring[r]=c;r=(r+1)&4095;}
  else{const a=read(),b=read();let pos=((a&15)<<8)|b;if(!pos)return out.slice(0,n);const count=(a>>>4)+2;
   for(let j=0;j<count;j++){if(n>=maxSize)throw Error('LZ output limit');const c=ring[(pos+j)&4095];out[n++]=ring[r]=c;r=(r+1)&4095;}
  }
 }}
}
// Adaptive Huffman tree dimensions recovered from retail boot code, not guessed.
export function decodeHuffman(input,rom){
 const size=new DataView(input.buffer,input.byteOffset,input.byteLength).getUint32(0);
 if(size>8*1024*1024)throw Error('Huffman output limit');
 const N=314,T=627,R=626,freq=new Uint32Array(T+1),parent=new Uint32Array(T+N),child=new Uint32Array(T);
 for(let i=0;i<N;i++){freq[i]=1;child[i]=i+T;parent[i+T]=i;}
 for(let i=0,j=N;j<=R;i+=2,j++){freq[j]=freq[i]+freq[i+1];child[j]=i;parent[i]=parent[i+1]=j;}
 freq[T]=65535;parent[R]=0;
 let p=4,buffer=0,bits=0,n=0;const out=new Uint8Array(size);
 function get(k){while(bits<k){if(p>=input.length)throw Error('Truncated Huffman stream');buffer=(buffer<<8)|input[p++];bits+=8;}bits-=k;return(buffer>>>bits)&((1<<k)-1);}
 function rebuild(){
  let j=0;for(let i=0;i<T;i++)if(child[i]>=T){freq[j]=(freq[i]+1)>>>1;child[j++]=child[i];}
  for(let i=0;j<T;i+=2,j++){let f=freq[i]+freq[i+1],k=j-1;while(k>=0&&f<freq[k])k--;k++;freq.copyWithin(k+1,k,j);child.copyWithin(k+1,k,j);freq[k]=f;child[k]=i;}
  for(let i=0;i<T;i++){const k=child[i];parent[k]=i;if(k<T)parent[k+1]=i;}
 }
 function update(symbol){
  if(freq[R]===32768)rebuild();let c=parent[symbol+T];
  do{const f=++freq[c];let l=c+1;if(f>freq[l]){while(f>freq[++l]);l--;freq[c]=freq[l];freq[l]=f;
   let i=child[c];parent[i]=l;if(i<T)parent[i+1]=l;const j=child[l];child[l]=i;parent[j]=c;if(j<T)parent[j+1]=c;child[c]=j;c=l;
  }c=parent[c];}while(c!==0);
 }
 while(n<size){let c=child[R];while(c<T)c=child[c+get(1)];c-=T;update(c);
  if(c<256)out[n++]=c;
  else{const i=get(8),upper=rom[0x28bc+i],extra=rom[0x29bc+i]-2;const position=(upper<<6)|(((i<<extra)|get(extra))&63);const distance=4036-((4035-position)&4095),length=c-253;
   if(n+length>size||distance>n)throw Error(`Invalid Huffman match at ${n}: ${distance}/${length}`);
   for(let j=0;j<length;j++){out[n]=out[n-distance];n++;}
  }
 }
 return out;
}
export function decodeSegment(rom,entry){const b=rom.subarray(entry.offset,entry.offset+entry.length);return entry.codec==='lz'?decodeLz(b):decodeHuffman(b,rom);}

