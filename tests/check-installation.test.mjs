import test from 'node:test';
import assert from 'node:assert/strict';
import {hasTracker,inspectTracker,publicIPv4,redirectTarget,checkInstallation,installationMessage,inspectVerificationFile,checkVerificationFile,checkWordPressInstallation,inspectWordPressConnection} from '../lib/check-installation.mjs';
const id='12345678-1234-1234-1234-123456789012';
const tag='<script defer data-website-id="'+id+'" src="https://kenya.hcode.site/js/script.js"></script>';
test('real tracker markup, wrong IDs and inert markup',()=>{
 assert.ok(hasTracker(tag,id));
 assert.ok(hasTracker("<SCRIPT src='https://kenya.hcode.site/js/script.js' data-website-id='"+id+"'></SCRIPT>",id));
 assert.equal(inspectTracker(tag.replace(id,'other'),id).code,'wrong_website_id');
 for(const html of [tag.replace('kenya.hcode.site','example.com'),'<!-- '+tag+' -->','<template>'+tag+'</template>','<noscript>'+tag+'</noscript>','<textarea>'+tag+'</textarea>','<div title=\''+tag+'\'></div>',tag.replace('defer','type="module"')])assert.equal(hasTracker(html,id),false);
 assert.equal(inspectTracker(tag.replace('defer','type="rocketlazyloadscript"').replace('src=','data-rocket-src='),id).code,'script_delayed');
 assert.equal(inspectTracker(tag.replace('defer','type="text/plain"'),id).code,'script_delayed');
});
test('private addresses and external redirects are rejected',()=>{
 for(const ip of ['127.0.0.1','10.1.1.1','169.254.169.254','192.168.1.1','172.16.0.2','100.64.0.1','0.0.0.0','192.0.2.1','198.51.100.1','203.0.113.1','224.0.0.1','::1'])assert.equal(publicIPv4(ip),false);
 assert.ok(publicIPv4('8.8.8.8'));
 const hosts=['example.com','www.example.com'];
 assert.equal(redirectTarget('https://example.com/','https://www.example.com/home',hosts),'https://www.example.com/home');
 for(const loc of ['http://example.com/','https://example.com:444/','https://127.0.0.1/','https://example.com.evil.test/','https://user@example.com/'])assert.equal(redirectTarget('https://example.com/',loc,hosts),null);
});
test('checker follows only allowed redirects and produces actionable diagnostics',async()=>{
 const r=await checkInstallation('example.com',id,{fetcher:async url=>url==='https://example.com/'?{code:'redirect',status:301,location:'https://www.example.com/home'}:url==='https://www.example.com/home'?{code:'html',status:200,html:tag}:{code:'blocked_or_unavailable',status:403}});
 assert.equal(r.found,true);assert.equal(r.diagnostics[0].code,'script_found');
 const blocked=await checkInstallation('example.com',id,{fetcher:async()=>({code:'blocked_or_unavailable',status:403})});
 assert.equal(blocked.found,false);assert.match(installationMessage(blocked),/blocked/);
 const redirect=await checkInstallation('example.com',id,{fetcher:async()=>({code:'redirect',status:302,location:'https://other.test/'})});
 assert.equal(redirect.found,false);assert.equal(redirect.diagnostics[0].code,'redirect_outside_domain');
});

test('declared domain must match when present',()=>{assert.equal(inspectTracker(tag,id,'example.com').found,true);assert.equal(inspectTracker(tag.replace('defer','data-domain="www.example.com"'),id,'example.com').found,true);assert.equal(inspectTracker(tag.replace('defer','data-domain="other.test"'),id,'example.com').code,'wrong_domain');});

test('stale homepage gets one bounded fresh retry without reflecting the website ID',async()=>{
 const requests=[];
 const r=await checkInstallation('example.com',id,{fetcher:async url=>{
  requests.push(url);
  return {code:'html',status:200,html:new URL(url).searchParams.has('datakip_check')?tag:'<html></html>'};
 }});
 assert.equal(r.found,true);
 assert.ok(r.diagnostics.some(x=>x.found&&x.fresh));
 assert.equal(requests.length,4);
 assert.ok(requests.every(x=>!x.includes(id)));
});

test('dedicated verification file requires matching challenge and script, and does not follow redirects',async()=>{
 const {verificationHtml,verificationFilename}=await import('../lib/verification-file.mjs');
 const token='aa123456-1234-1234-1234-123456789012',html=verificationHtml({id,domain:'example.com',token});
 assert.equal(inspectVerificationFile(html,id,'example.com',token),true);
 assert.equal(inspectVerificationFile(html,id,'example.com','wrong'),false);
 assert.equal(inspectVerificationFile(tag,id,'example.com',token),false);
 assert.equal(inspectVerificationFile(html.replace(id,'wrong'),id,'example.com',token),false);
 const urls=[];const result=await checkVerificationFile('example.com',id,token,{fetcher:async url=>{urls.push(url);return url==='https://example.com/'+verificationFilename(id)?{code:'html',status:200,html}:{code:'redirect',status:302,location:'https://example.com/'};}});
 assert.ok(result.found);assert.equal(urls.length,2);assert.ok(urls.every(url=>!url.includes(token)));
});

test('WordPress verifies saved ID without sending it in URL, rejects wrong domain or ID',async()=>{
 const body=JSON.stringify({protocol:'datakip-connection-v1',website_id:id,domain:'example.com'});
 assert.ok(inspectWordPressConnection(body,id,'www.example.com'));
 assert.equal(inspectWordPressConnection(body,'wrong','example.com'),false);
 assert.equal(inspectWordPressConnection(body,id,'evil.example.com'),false);
 const calls=[];
 const result=await checkWordPressInstallation('example.com',id,{fetcher:async (url,deadline,opts)=>{calls.push(url);assert.ok(opts.json);return url.includes('/wp-json/')?{code:'json',status:200,html:body}:{code:'http_error',status:404};}});
 assert.ok(result.found);assert.ok(calls.every(u=>!u.includes(id)));
});
