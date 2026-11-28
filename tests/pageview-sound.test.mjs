import test from 'node:test';
import assert from 'node:assert/strict';
import {pageviewNotifier} from '../lib/pageview-sound.mjs';
test('only committed pageview increases for allowed sites notify',()=>{
 const n=pageviewNotifier(new Set(['a','b']));
 const r={site_id:'a',kind:'pageview',minute:'2026-11-28T20:00:00Z',path:'/',count:1};
 assert.equal(n({eventType:'INSERT',new:r}),true);
 assert.equal(n({eventType:'INSERT',new:r}),false);
 assert.equal(n({eventType:'UPDATE',new:{...r,count:2},old:{count:1}}),true);
 assert.equal(n({eventType:'UPDATE',new:{...r,count:1},old:{count:2}}),false);
 assert.equal(n({eventType:'INSERT',new:{...r,kind:'phone_click'}}),false);
 assert.equal(n({eventType:'INSERT',new:{...r,site_id:'unknown'}}),false);
 assert.equal(n({eventType:'INSERT',new:{...r,site_id:'b'}}),true);
 assert.equal(n({eventType:'DELETE',old:r}),false);
});
