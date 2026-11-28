import test from 'node:test';
import assert from 'node:assert/strict';
import {trustedClientIp,normalizeGeo} from '../lib/geo-normalize.mjs';
const headers=new Headers({'x-forwarded-for':'8.8.4.4, 1.1.1.1','x-real-ip':'8.8.8.8'});
test('IP lookup uses explicitly configured trusted proxy only',()=>{
 assert.equal(trustedClientIp(headers,{}),null);
 assert.equal(trustedClientIp(headers,{DATAKIP_TRUSTED_IP_HEADER:'x-real-ip'}),'8.8.8.8');
 assert.equal(trustedClientIp(headers,{DATAKIP_TRUSTED_IP_HEADER:'x-forwarded-for',DATAKIP_TRUSTED_PROXY_HOPS:'1'}),'1.1.1.1');
 assert.equal(trustedClientIp(headers,{DATAKIP_TRUSTED_IP_HEADER:'x-forwarded-for',DATAKIP_TRUSTED_PROXY_HOPS:'2'}),'8.8.4.4');
 assert.equal(trustedClientIp(headers,{DATAKIP_TRUSTED_IP_HEADER:'x-forwarded-for'}),null);
 assert.equal(trustedClientIp(new Headers({'x-real-ip':'192.168.1.1'}),{DATAKIP_TRUSTED_IP_HEADER:'x-real-ip'}),null);
});
test('Kenya names are mapped to county and unknown country stays unknown',()=>{
 assert.deepEqual(normalizeGeo({country:'KE',city:'Nanyuki',region:'Laikipia'},(town,region)=>({town,region})),{country:'KE',town:'Nanyuki',region:'Laikipia'});
 assert.deepEqual(normalizeGeo({city:'Nanyuki'},()=>{throw Error('must not guess');}),{country:'Unknown',region:'Unknown',town:'Unknown'});
});
