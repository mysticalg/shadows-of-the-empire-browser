import {decodeLz} from './rom.js';
export class TextureBank {
 constructor(rom){this.pool=decodeLz(rom.subarray(0x4e8c30,0x619280));this.rom=rom;this.cache=new Map();this.view=new DataView(this.pool.buffer);}
 read(address,length){const a=address&0xffffff;if(a>=0x400000&&a+length<=0x400000+this.pool.length)return this.pool.subarray(a-0x400000,a-0x400000+length);
  if(a>=0x700000&&a+length<=0x744e10)return this.rom.subarray(0x619280+a-0x700000,0x619280+a-0x700000+length);
  if(a>=0x900000&&a+length<=0x91fc20)return this.rom.subarray(0x65e090+a-0x900000,0x65e090+a-0x900000+length);
  throw Error(`Unknown texture address ${address.toString(16)}`);
 }
 decode(index){if(this.cache.has(index))return this.cache.get(index);if(index<0||index>=this.view.getUint32(0))return null;
  const ptr=this.view.getUint32(16+index*12);let commands=this.read(ptr,512),v=new DataView(commands.buffer,commands.byteOffset,commands.byteLength);let image=0,palette=null,texels=null,tile=null,sx=1,sy=1;
  for(let o=8;o+8<commands.length;o+=8){const a=v.getUint32(o),b=v.getUint32(o+4),op=a>>>24;if(op===0xb8)break;
   if(op===6){commands=this.read(b,512);v=new DataView(commands.buffer,commands.byteOffset,commands.byteLength);o=-8;continue;}
   if(op===0xbb){sx=(b>>>16)/65536;sy=(b&65535)/65536;}
   if(op===0xfd)image=b;
   if(op===0xf0){const count=(((b>>>12)&4095)>>>2)+1;palette=this.read(image,count*2);}
   if(op===0xf3)texels=this.read(image,4096);
   if(op===0xf5&&((b>>>24)&7)===0)tile={fmt:(a>>>21)&7,siz:(a>>>19)&3,line:((a>>>9)&511)*8,palette:(b>>>20)&15,cms:(b>>>8)&3,cmt:(b>>>18)&3};
   if(op===0xf2&&((b>>>24)&7)===0&&tile&&texels){const width=((((b>>>12)&4095)-((a>>>12)&4095))>>>2)+1,height=(((b&4095)-(a&4095))>>>2)+1;
    if(width>256||height>256)throw Error('Invalid texture extent');const pixels=new Uint8Array(width*height*4);
    const rgba16=(word)=>[((word>>>11)&31)*255/31,((word>>>6)&31)*255/31,((word>>>1)&31)*255/31,(word&1)*255];
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){const row=tile.line*y,offset=(x<<tile.siz)>>>1,at=row+(y&1?(offset^4):offset),a=texels[at],b=texels[at+1],n=(a>>((x&1)?0:4))&15;let color;
     if(tile.fmt===2){const i=tile.siz===0?tile.palette*16+n:a;color=rgba16((palette[i*2]<<8)|palette[i*2+1]);}
     else if(tile.fmt===0&&tile.siz===2)color=rgba16((a<<8)|b);
     else if(tile.fmt===3&&tile.siz===2)color=[a,a,a,b];
     else if(tile.fmt===3&&tile.siz===1)color=[(a>>>4)*17,(a>>>4)*17,(a>>>4)*17,(a&15)*17];
     else if(tile.fmt===3&&tile.siz===0){const i=(n>>>1)*255/7;color=[i,i,i,(n&1)*255];}
     else{const i=tile.siz===0?n*17:a;color=[i,i,i,i];}
     pixels.set(color.map(Math.round),(y*width+x)*4);
    }
    const result={width,height,pixels,sx,sy,wrapS:tile.cms,wrapT:tile.cmt};this.cache.set(index,result);return result;
   }
  }
  return null;
 }
}
