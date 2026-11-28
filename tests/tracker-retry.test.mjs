import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../public/js/script.js',import.meta.url),'utf8');
function setup(statuses,attrs={}){const requests=[],timers=[],window={addEventListener(){}},script={src:'https://kenya.hcode.site/js/script.js',getAttribute:k=>({'data-website-id':'12345678-1234-1234-1234-123456789012','data-domain':'example.com','data-vitals':'off',...attrs}[k]??null)};vm.runInNewContext(code,{window,document:{currentScript:script,referrer:'',addEventListener(){}},navigator:{},location:new URL('https://example.com/'),history:{pushState(){},replaceState(){}},URL,URLSearchParams,fetch:async(url,o)=>{requests.push(JSON.parse(o.body));return {status:statuses.shift()??204}},setTimeout:fn=>{timers.push(fn)},localStorage:{removeItem(){}}});return {requests,timers,window};}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('403 pageview retries once accepted; consent withdrawal cancels retry',async()=>{const a=setup([403,204]);await flush();assert.equal(a.requests.length,1);assert.equal(a.timers.length,1);a.timers.shift()();await flush();assert.equal(a.requests.length,2);assert.equal(a.timers.length,0);const b=setup([403,204]);await flush();b.window.datakip('consent',false);b.timers.shift()();await flush();assert.equal(b.requests.length,1);const c=setup([204],{'data-consent':'manual'});await flush();assert.equal(c.requests.length,0);c.window.datakip('consent',true);await flush();assert.equal(c.requests.length,1);});
