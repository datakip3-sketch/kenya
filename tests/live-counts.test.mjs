import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../lib/live-counts.mjs',import.meta.url),'utf8').replace('export function','function')+'\nwatchCounts;';
function fixture(){
 let now=0,sequence=0,calls=0,removed=0;const timers=new Map(),events={},listeners={},states=[],waiting=[];
 const document={visibilityState:'visible',addEventListener(k,f){listeners[k]=f},removeEventListener(k){delete listeners[k]}};
 const timer=(fn,ms,repeat)=>{const id=++sequence;timers.set(id,{fn,at:now+ms,ms,repeat});return id;};
 const clear=id=>timers.delete(id);
 const channel={on(_,opts,f){events[opts.event]=f;return this},subscribe(f){events.state=f;return this}};
 const db={channel:()=>channel,removeChannel(){removed++;return Promise.resolve();}};
 const watch=vm.runInNewContext(source,{document,Date:{now:()=>now},setTimeout:(f,m)=>timer(f,m,false),clearTimeout:clear,setInterval:(f,m)=>timer(f,m,true),clearInterval:clear});
 const stop=watch(db,'site',()=>{calls++;return new Promise(r=>waiting.push(r));},s=>states.push(s));
 async function settle(){waiting.shift()?.();await Promise.resolve();await Promise.resolve();}
 function tick(ms){const end=now+ms;while(true){const next=[...timers.entries()].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;const [id,t]=next;now=t.at;if(t.repeat)t.at+=t.ms;else timers.delete(id);t.fn();}now=end;}
 return {stop,settle,tick,events,states,document,listeners,calls:()=>calls,removed:()=>removed};
}
test('initial load, immediate isolated events, coalesced bursts and hidden-tab recovery',async()=>{
 const x=fixture();assert.equal(x.calls(),1);await x.settle();x.tick(200);x.events.INSERT();assert.equal(x.calls(),2);
 x.events.UPDATE();x.events.UPDATE();assert.equal(x.calls(),2);await x.settle();x.tick(149);assert.equal(x.calls(),2);x.tick(1);assert.equal(x.calls(),3);await x.settle();
 x.document.visibilityState='hidden';x.events.INSERT();x.tick(1200);assert.equal(x.calls(),3);
 x.document.visibilityState='visible';x.listeners.visibilitychange();assert.equal(x.calls(),4);await x.settle();
 x.stop();x.events.UPDATE();x.tick(3000);assert.equal(x.calls(),4);assert.equal(x.removed(),1);
});
test('polling recovers missed events even when subscribed',async()=>{
 const x=fixture();await x.settle();x.events.state('SUBSCRIBED');x.tick(150);assert.equal(x.calls(),2);await x.settle();x.tick(850);assert.equal(x.calls(),3);await x.settle();x.stop();
});
