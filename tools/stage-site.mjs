import {mkdirSync,cpSync,writeFileSync} from 'node:fs';
mkdirSync('site',{recursive:true});for(const path of ['index.html','style.css','src','vendor','assets'])cpSync(path,`site/${path}`,{recursive:true});writeFileSync('site/.nojekyll','');
