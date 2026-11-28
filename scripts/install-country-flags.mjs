import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {countryCodes} from '../lib/country-flags.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const catalog=JSON.parse(readFileSync(resolve(root,'scripts/country-flag-data.json'),'utf8'));
const target=resolve(root,'public/country-flags/generated');
if(Object.keys(catalog).length!==countryCodes.length)throw Error('Country flag catalog count mismatch');
mkdirSync(target,{recursive:true});
for(const code of countryCodes){
 if(!/^[A-Z]{2}$/.test(code)||typeof catalog[code]!=='string')throw Error('Invalid country flag code '+code);
 const bytes=Buffer.from(catalog[code],'base64');
 if(bytes.length<32||bytes.length>20000||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.toString('base64')!==catalog[code])throw Error('Invalid PNG '+code);
 writeFileSync(resolve(target,code+'.png'),bytes);
}
console.log('Installed '+countryCodes.length+' local country flags.');
