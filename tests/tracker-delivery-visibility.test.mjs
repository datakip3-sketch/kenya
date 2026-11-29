import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const code=readFileSync(new URL('../public/js/script.js',import.meta.url),'utf8');
function setup({manual=false,fail=false}={}){
 const requests=[],beacons=[],events={},docEvents={},timers=new Map();let next=0,first=true;
 const doc={currentScript:{src:'https://kenya.hcode.site/js/script.js',getAttribute:k=>({'data-website-id':'12345678-1234-1234-1234-123456789012','data-domain':'example.com','data-vitals':'off','data-consent':manual?'manual':'automatic'}[k]??null)},referrer:'',visibilityState:'visible',addEventListener(k,fn){docEvents[k]=fn}};
 const win={crypto:{randomUUID},addEventListener(k,fn){events[k]=fn}};
 const nav={sendBeacon(url,b){beacons.push({url,b});return true;}};
 vm.runInNewContext(code,{window:win,document:doc,navigator:nav,location:new URL('https://example.com/'),history:{pushState(){},replaceState(){}},URL,URLSearchParams,Blob,crypto:{randomUUID},fetch:(url,o)=>{requests.push(JSON.parse(o.body));if(fail&&first){first=false;throw Error('network');}return new Promise(()=>{});},setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id),localStorage:{removeItem(){}},sessionStorage:{removeItem(){}}});
 return {win,doc,docEvents,events,requests,beacons,timers};
}
test('visibility-hidden beacon uses same retry-safe event ID and is queued only once',async()=>{
 const s=setup();s.doc.visibilityState='hidden';s.docEvents.visibilitychange();s.events.pagehide();assert.equal(s.beacons.length,1);const b=JSON.parse(await s.beacons[0].b.text());assert.equal(b.event_id,s.requests[0].event_id);assert.equal(s.win.datakip('status').beaconQueued,1);
});
test('synchronous fetch failures are retried without losing original event ID',()=>{
 const s=setup({fail:true});assert.equal(s.timers.size,1);[...s.timers.values()][0]();assert.equal(s.requests.length,2);assert.equal(s.requests[0].event_id,s.requests[1].event_id);
});
test('manual consent and withdrawal are respected',()=>{
 const s=setup({manual:true});assert.equal(s.requests.length,0);s.win.datakip('consent',true);assert.equal(s.requests.length,1);s.win.datakip('consent',false);s.doc.visibilityState='hidden';s.docEvents.visibilitychange();assert.equal(s.beacons.length,0);
});
