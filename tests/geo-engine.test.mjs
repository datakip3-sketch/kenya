import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAddress,lookupAddress,isPublicAddress,createCompiler,createRangeReader,parseCsvLine} from '../lib/geo-engine.mjs';
const concat=xs=>Buffer.concat(xs.map(x=>Buffer.from(x)));
test('CSV compiler merges neighboring identical ranges; gaps and IPv6 work',()=>{
 const out={4:[],6:[]},c=createCompiler({onRange:(f,b)=>out[f].push(b)});
 for(const row of ['8.8.8.0,8.8.8.10,AF,KE,Laikipia,Nanyuki,0,0','8.8.8.11,8.8.8.20,AF,KE,Laikipia,Nanyuki,0,0','8.8.8.30,8.8.8.40,NA,US,California,"Mountain View",0,0','2001:4860::,2001:4860::ff,AF,KE,Laikipia,Nanyuki,0,0'])c.add(row);
 const m=c.finish(),reader=createRangeReader({ipv4:concat(out[4]),ipv6:concat(out[6]),places:m.places});
 assert.equal(m.counts[4],2);assert.equal(reader.lookup('8.8.8.20').city,'Nanyuki');assert.equal(reader.lookup('8.8.8.21'),null);assert.equal(reader.lookup('8.8.8.30').country,'US');assert.equal(reader.lookup('8.8.8.30').city,'');assert.equal(reader.lookup('2001:4860::ab').city,'Nanyuki');assert.equal(reader.lookup('::ffff:8.8.8.1').city,'Nanyuki');
});
test('parsing, private IP and overlaps',()=>{
 assert.deepEqual(parseCsvLine('a,"b,c","d""e"'),['a','b,c','d"e']);
 assert.equal(lookupAddress('::ffff:808:808').family,4);
 for(const ip of ['192.168.1.1','127.0.0.1','::1','fc00::1','2001:db8::1','::ffff:10.0.0.1'])assert.equal(isPublicAddress(ip),false);
 const c=createCompiler({onRange:()=>{}});c.add('8.8.8.0,8.8.8.10,AF,KE,Laikipia,Nanyuki,0,0');assert.throws(()=>c.add('8.8.8.9,8.8.8.20,AF,KE,Laikipia,Nanyuki,0,0'),/overlapping/);
});
