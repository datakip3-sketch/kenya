import test from 'node:test';
import assert from 'node:assert/strict';
import {issuePairing,readPairing} from '../lib/wordpress-pairing.mjs';
const id='98272197-c9cf-4e36-8067-4b5bb1872b24',key='test-only-private-key-not-a-real-key',now=1795881600;
test('signed WordPress setup codes round-trip and expire',()=>{
 const a=issuePairing(id,key,now);
 assert.deepEqual(readPairing(a.code,key,now),{id});
 assert.deepEqual(readPairing(a.code,key,now+86399),{id});
 assert.equal(readPairing(a.code,key,now+86400),null);
 assert.equal(readPairing(a.code,key,now-1),null);
 assert.equal(readPairing(a.code,'different-key',now),null);
});
test('tampered code is rejected',()=>{
 const a=issuePairing(id,key,now).code;
 assert.equal(readPairing(a.replace(id,'12345678-1234-1234-1234-123456789012'),key,now),null);
 assert.equal(readPairing(a.replace(/.$/,x=>x==='A'?'B':'A'),key,now),null);
 assert.equal(readPairing('invalid',key,now),null);
});
