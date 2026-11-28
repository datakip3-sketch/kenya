import {createHmac,timingSafeEqual} from 'node:crypto';
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ttl=86400;
const sign=(payload,key)=>createHmac('sha256',key).update('datakip-wordpress-setup-v1\0'+payload).digest('base64url');
export function issuePairing(id,key,now=Math.floor(Date.now()/1000)){
 if(!idPattern.test(id)||!key)throw Error('Invalid pairing parameters');
 const payload='dk1.'+id+'.'+(now+ttl);
 return {code:payload+'.'+sign(payload,key),expires_at:new Date((now+ttl)*1000).toISOString()};
}
export function readPairing(code,key,now=Math.floor(Date.now()/1000)){
 if(typeof code!=='string'||code.length>180||!key)return null;
 const m=code.match(/^(dk1\.([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\.(\d{10}))\.([A-Za-z0-9_-]{43})$/);
 if(!m||Number(m[3])<=now||Number(m[3])>now+ttl)return null;
 const expected=Buffer.from(sign(m[1],key),'ascii'),received=Buffer.from(m[4],'ascii');
 if(received.length!==expected.length||!timingSafeEqual(received,expected))return null;
 return {id:m[2]};
}
