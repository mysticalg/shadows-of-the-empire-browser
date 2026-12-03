import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inspectRom,decodeSegment,decodeHuffman,EXPECTED_SHA256} from '../src/rom.js';
const rom=new Uint8Array(readFileSync(process.argv[2]));
const hash=b=>createHash('sha256').update(b).digest('hex');
if(hash(rom)!==EXPECTED_SHA256)throw Error('Unexpected ROM hash');
const manifest=inspectRom(rom),reference=process.argv[3];mkdirSync('local',{recursive:true});
for(const s of manifest.segments){const start=performance.now();const data=decodeSegment(rom,s);s.expanded=data.length;s.sha256=hash(data);s.magic=new TextDecoder().decode(data.subarray(0,4));
 if(s.magic!=='LStb')throw Error('Missing LStb magic');
 if(reference){const expected=readFileSync(`${reference}/seg${String(s.index).padStart(2,'0')}.bin`);if(hash(expected)!==s.sha256)throw Error(`Reference mismatch ${s.index}`);}
 writeFileSync(`local/seg${String(s.index).padStart(2,'0')}.bin`,data);console.log(s.index,s.name,data.length,s.sha256,Math.round(performance.now()-start)+'ms');
}
const exe=decodeHuffman(rom.subarray(manifest.executable.offset,manifest.executable.end),rom);writeFileSync('local/main.bin',exe);manifest.executable.expanded=exe.length;manifest.executable.sha256=hash(exe);
writeFileSync('local/manifest.json',JSON.stringify(manifest,null,2));console.log('Executable',exe.length,hash(exe));
