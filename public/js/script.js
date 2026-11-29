/* DataKip aggregate analytics. No phone numbers or form values; optional audience IDs only after explicit consent. */
(function(){'use strict';var s=document.currentScript;if(!s||navigator.webdriver||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||window.__datakipInstalled)return;var id=s.getAttribute('data-website-id');if(!id||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return;var debug=s.getAttribute('data-debug')==='true';function log(message){if(debug&&typeof console!=='undefined')console.info('[DataKip] '+message);}function canonical(v){return String(v||'').trim().toLowerCase().replace(/\.$/,'').replace(/^www\./,'');}var declared=s.getAttribute('data-domain');var actual=canonical(location.hostname);if(declared!==null&&canonical(declared)!==actual){log('Tracking paused: data-domain does not match this website.');return;}var domain=declared===null?undefined:actual;window.__datakipInstalled=true;log('Tracker loaded. Waiting for consent if required.');var endpoint=new URL('/api/event/v2',s.src).href;var initial='';try{initial=document.referrer?new URL(document.referrer).origin:'';}catch(e){}var campaign=new URLSearchParams(location.search).get('utm_campaign')||'';var last='';var pageGeneration=0;var lastResult=null;var lastError=null;var lastClickResult=null;var lastClickKind=null;var lastClickDelivery=null;var audience=s.getAttribute('data-audience')==='consent';var audienceAllowed=false;var vitalsStarted=false;function ids(){if(!audience||!audienceAllowed||!window.crypto?.randomUUID)return {};try{var k='dk_'+id;var now=Date.now();var v=JSON.parse(localStorage.getItem(k)||'null');if(!v||now-v.created>=30*86400000)v={visitor:crypto.randomUUID(),created:now};if(!v.session||now-v.last>=1800000)v.session=crypto.randomUUID();v.last=now;localStorage.setItem(k,JSON.stringify(v));return {visitor:v.visitor,session:v.session};}catch{return {};}}function startVitals(){if(vitalsStarted||s.getAttribute('data-vitals')==='off'||!enabled)return;vitalsStarted=true;var el=document.createElement('script');el.src=new URL('/js/web-vitals.iife.js',s.src).href;el.onload=function(){if(!window.webVitals)return;['LCP','INP','CLS'].forEach(function(metric){var fn=window.webVitals['on'+metric];if(fn)fn(function(m){if(!enabled)return;var b=JSON.stringify({site:id,domain:domain,metric:metric,value:m.value});try{navigator.sendBeacon(new URL('/api/vitals',s.src).href,new Blob([b],{type:'text/plain'}));}catch{}});});};document.head.appendChild(el);}var custom=['goal','form_submit','quote_request','signup','checkout_start','add_to_cart','booking','not_found'];var enabled=s.getAttribute('data-consent')!=='manual';var contact=['phone_click','whatsapp_click'];var pending=new Map(),sent=0,failed=0,retries=0,ignored=0,beaconAttempts=0,beaconQueued=0,lastReason=null,lastAcceptedAt=null,serial=0,latestPage=0,latestClick=0;
function permitted(){return enabled&&!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1'&&!navigator.webdriver;}
function eventId(){try{if(window.crypto?.randomUUID)return crypto.randomUUID();if(window.crypto?.getRandomValues){var a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;var hex=Array.from(a,function(v){return v.toString(16).padStart(2,'0');}).join('');return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);}}catch{}return null;}
// Per-tab session only after explicit audience consent.
function journeyFields(){
 if(!audience||!audienceAllowed||!permitted())return {};
 try{var k='dk_journey_'+id,now=Date.now(),v=JSON.parse(sessionStorage.getItem(k)||'null');
 if(!v||typeof v.id!=='string'||now-v.last>=1800000||now-v.created>=86400000||now<v.last){var uuid=eventId();if(!uuid)return {};v={id:uuid,created:now};}
 v.last=now;sessionStorage.setItem(k,JSON.stringify(v));return {journey_consent:true,journey_session:v.id};
 }catch{return {};}
}
function clearJob(j){clearTimeout(j.timer);pending.delete(j.id);}
function update(j,status,reason){
 if(j.kind==='pageview'&&j.seq===latestPage){lastResult=status;lastError=reason==='network'?'Network or browser restriction':null;}
 if(j.kind!=='pageview'&&j.seq===latestClick){lastClickResult=status;lastClickDelivery=status===204?'accepted':j.attempt>1?'retry':'fetch';}
 lastReason=reason;
}
function finish(j,status,reason){if(!pending.has(j.id))return;update(j,status,reason);clearJob(j);if(status===204){sent++;lastAcceptedAt=new Date().toISOString();}else if(status===202)ignored++;else failed++;}
function scheduleRetry(j,status,reason){
 if(!pending.has(j.id))return;update(j,status,reason);
 if(!permitted()){clearJob(j);return;}
 if(j.attempt>=5||Date.now()-j.created>120000){finish(j,status,reason);return;}
 clearTimeout(j.timer);j.timer=setTimeout(function(){deliver(j);},[1000,3000,8000,15000][Math.min(j.attempt-1,3)]);
}
function deliver(j){
 if(!pending.has(j.id)||j.running)return;
 if(!permitted()){clearJob(j);return;}if(Date.now()-j.created>120000){finish(j,null,'expired');return;}
 clearTimeout(j.timer);j.running=true;j.attempt++;if(j.attempt>1)retries++;
 var request;try{request=fetch(endpoint,{method:'POST',body:j.body,headers:{'Content-Type':'text/plain'},credentials:'omit',keepalive:true,cache:'no-store'});}catch{j.running=false;scheduleRetry(j,null,'network');return;}Promise.resolve(request).then(function(r){
 j.running=false;if(!pending.has(j.id))return;var reason=r.headers?.get?.('X-DataKip-Result')||'http-'+r.status;log(j.kind+' HTTP '+r.status+' '+reason);
 if(r.status===204||r.status===202){finish(j,r.status,reason);return;}
 if(r.status===429||r.status>=500){scheduleRetry(j,r.status,reason);return;}
 finish(j,r.status,reason);
 }).catch(function(){j.running=false;if(!pending.has(j.id))return;scheduleRetry(j,null,'network');});
}
function send(kind){
 if(!permitted())return;
 var eid=eventId();if(!eid||typeof fetch!=='function'){lastReason='secure-random-or-fetch-unavailable';failed++;return false;}
 if(pending.size>=40){failed++;lastReason='queue-full';return false;}
 var seq=++serial;if(kind==='pageview'){latestPage=seq;lastResult=null;}else{latestClick=seq;lastClickKind=kind;lastClickResult=null;lastClickDelivery='fetch';}
 var body=JSON.stringify({site:id,event_id:eid,domain:domain,kind:kind,path:location.pathname,referrer:initial,campaign:campaign,...journeyFields(),...(kind==='pageview'?ids():{})});
 var j={id:eid,seq:seq,kind:kind,body:body,created:Date.now(),attempt:0,running:false,timer:null};
 pending.set(eid,j);deliver(j);return true;
}
window.addEventListener('online',function(){pending.forEach(function(j){if(!j.running)deliver(j);});});
function flushBeacons(){if(!permitted()||typeof navigator.sendBeacon!=='function')return;pending.forEach(function(j){if(j.beaconQueued||Date.now()-j.created>120000)return;try{beaconAttempts++;if(navigator.sendBeacon(endpoint,new Blob([j.body],{type:'text/plain'}))){j.beaconQueued=true;beaconQueued++;}}catch{}});}window.addEventListener('pagehide',flushBeacons);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')flushBeacons();else if(document.visibilityState==='visible'){pending.forEach(function(j){if(!j.running)deliver(j);});}});
function page(){if(!permitted()||last===location.pathname)return;var path=location.pathname;if(send('pageview'))last=path;}['pushState','replaceState'].forEach(function(k){var original=history[k];history[k]=function(){var r=original.apply(this,arguments);setTimeout(page,0);return r;};});window.addEventListener('popstate',page);window.addEventListener('pageshow',function(e){if(e.persisted){last='';page();}});function classify(h,a){h=String(h||'').trim();if(/^tel:/i.test(h)&&/\d/.test(h.slice(4)))return 'phone_click';if(/^whatsapp:\/\/(?:send|chat|call)(?:[/?#]|$)/i.test(h))return 'whatsapp_click';if(/^mailto:/i.test(h))return 'email_click';try{var u=new URL(h,location.href);if(/^https?:$/.test(u.protocol)&&/(^|\.)(wa\.me|whatsapp\.com)$/.test(u.hostname))return 'whatsapp_click';if((/(^|\.)google\.[a-z.]+$/.test(u.hostname)&&u.pathname.indexOf('/maps')===0)||u.hostname==='maps.app.goo.gl')return 'directions_click';if(a&&a.hasAttribute&&a.hasAttribute('download')||/\.(pdf|zip|docx|xlsx)$/i.test(u.pathname))return 'download';if(/^https?:$/.test(u.protocol)&&canonical(u.hostname)!==actual)return 'outbound_click';}catch(e){}return null;}
function capture(e){if(!e.isTrusted||e.type==='auxclick'&&e.button!==1)return;var nodes=typeof e.composedPath==='function'?e.composedPath():[e.target];for(var k=0;k<nodes.length;k++){var target=nodes[k];if(!target||typeof target.closest!=='function')continue;
 var g=target.closest('[data-datakip-event]');if(g){var marked=g.getAttribute('data-datakip-event');if(contact.indexOf(marked)>=0||custom.indexOf(marked)>=0){send(marked);return;}}
 var a=target.closest('a[href]');if(a){var kind=classify(a.getAttribute('href'),a);if(kind){send(kind);return;}}
 }}
document.addEventListener('click',capture,true);document.addEventListener('auxclick',capture,true);
window.datakip=function(cmd,event){if(cmd==='status')return {loaded:true,consentMode:s.getAttribute('data-consent')==='manual'?'manual':'automatic',trackingEnabled:enabled,lastPageviewHttpStatus:lastResult,lastClickHttpStatus:lastClickResult,lastClickKind:lastClickKind,lastClickDelivery:lastClickDelivery,lastError:lastError,trackerVersion:'2.2',pendingEvents:pending.size,acceptedEvents:sent,failedEvents:failed,ignoredEvents:ignored,beaconAttempts:beaconAttempts,beaconQueued:beaconQueued,retryAttempts:retries,lastDeliveryReason:lastReason,lastAcceptedAt:lastAcceptedAt};if(cmd==='consent'){enabled=event===true;audienceAllowed=event===true;if(enabled){page();startVitals();}else{pageGeneration++;pending.forEach(clearJob);last='';try{localStorage.removeItem('dk_'+id);sessionStorage.removeItem('dk_journey_'+id);}catch{}}}else if(cmd==='track'&&(custom.indexOf(event)>=0||contact.indexOf(event)>=0))send(event);else if(cmd==='goal')send('goal');};page();startVitals();})();