import {Resolver,lookup} from 'node:dns/promises';
import {randomBytes} from 'node:crypto';
import {request} from 'node:https';
import {isIP} from 'node:net';
import {createGunzip,createInflate,createBrotliDecompress} from 'node:zlib';
import {parse} from 'parse5';
import {domainMatches} from './tracking-domain.mjs';
import {verificationFilename} from './verification-file.mjs';

const domainPattern=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const MAX_BYTES=2*1024*1024, MAX_REDIRECTS=3, BUDGET_MS=16000;
const realTypes=new Set(['','text/javascript','application/javascript','text/ecmascript','application/ecmascript']);
const delayedTypes=new Set(['rocketlazyloadscript','text/plain','text/litespeed/javascript','text/partytown']);
const delayedAttributes=['data-rocket-src','data-src','data-litespeed-src','data-cfsrc','data-wpmeteor-src'];
export function publicIPv4(address){
 if(isIP(address)!==4)return false;
 const [a,b,c]=address.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===0||b===168||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
function trackerUrl(value){
 if(typeof value!=='string'||!value)return false;
 try{const u=new URL(value.startsWith('//')?'https:'+value:value);
 return u.protocol==='https:'&&u.hostname==='kenya.hcode.site'&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname==='/js/script.js';
 }catch{return false;}
}
export function inspectTracker(html,id,domain){
 const document=parse(html,{scriptingEnabled:true});let wrongId=false,wrongDomain=false,delayed=false;
 const skip=new Set(['template','noscript','textarea','title','style','svg','math','iframe']);
 const stack=[document];
 while(stack.length){
  const node=stack.pop();const tag=node.tagName;
  if(skip.has(tag))continue;
  if(tag==='script'&&node.namespaceURI==='http://www.w3.org/1999/xhtml'){
   const a=Object.fromEntries((node.attrs||[]).map(x=>[x.name,x.value]));
   const standard=trackerUrl(a.src),alternative=delayedAttributes.some(k=>trackerUrl(a[k]));
   const type=(a.type||'').trim().toLowerCase().split(';')[0].trim();
   const cloudflare=/^[a-f0-9]{16,}-text\/javascript$/.test(type);
   if((standard||alternative)&&a['data-website-id']!==id)wrongId=true;
   if(a['data-website-id']===id){
    if((standard||alternative)&&domain&&!domainMatches(a['data-domain'],domain)){wrongDomain=true;continue;}
    if(standard&&realTypes.has(type))return {found:true,code:'script_found'};
    if((standard||alternative)&&(delayedTypes.has(type)||cloudflare||alternative&&realTypes.has(type)))delayed=true;
   }
  }
  for(const child of node.childNodes||[])stack.push(child);
 }
 return delayed?{found:true,code:'script_delayed'}:{found:false,code:wrongDomain?'wrong_domain':wrongId?'wrong_website_id':'script_missing'};
}
export function hasTracker(html,id,domain){return inspectTracker(html,id,domain).found;}
export function redirectTarget(current,location,allowedHosts){
 if(typeof location!=='string'||location.length>2048)return null;
 try{const u=new URL(location,current);if(u.protocol!=='https:'||u.port||u.username||u.password||!allowedHosts.includes(u.hostname))return null;u.hash='';return u.href;}catch{return null;}
}
function fail(code,status){return {code,...(Number.isInteger(status)?{status}:{}),found:false};}
async function fetchPage(url,deadline,{json=false}={}){
 const u=new URL(url),host=u.hostname;
 let remaining=deadline-Date.now();if(remaining<300)return fail('timeout');
 const dns=new Resolver({timeout:Math.min(2200,remaining),tries:1});
 let addresses;
 try{addresses=await dns.resolve4(host);}catch(e){
  // Some hosts expose DNS through the operating-system resolver rather than
  // direct UDP DNS. Use a bounded fallback; every answer is still public-IP checked.
  const ms=Math.min(1800,deadline-Date.now());if(ms<300)return fail('timeout');
  let timeout;
  try{const rows=await Promise.race([lookup(host,{family:4,all:true}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('timeout')),ms);})]);addresses=rows.map(row=>row.address);}
  catch{return fail(e?.code==='ETIMEOUT'?'timeout':'dns_unavailable');}
  finally{clearTimeout(timeout);}
 }
 if(!addresses.length||addresses.some(ip=>!publicIPv4(ip)))return fail('non_public_address');
 remaining=deadline-Date.now();if(remaining<300)return fail('timeout');
 const ip=addresses[0];
 // Each request is pinned to a public IPv4 address, including each redirect hop.
 return new Promise(resolve=>{
  let settled=false, timer, req, res, decoder;
  function done(value){if(settled)return;settled=true;clearTimeout(timer);resolve(value);}
  function stop(value){done(value);decoder?.destroy();res?.destroy();req?.destroy();}
  req=request({hostname:host,port:443,path:u.pathname+u.search,method:'GET',servername:host,family:4,agent:false,lookup:(_name,options,cb)=>options?.all?cb(null,[{address:ip,family:4}]):cb(null,ip,4),headers:{'User-Agent':'DataKip-Installation-Check/2.0','Accept':json?'application/json':'text/html,application/xhtml+xml','Accept-Encoding':'gzip, deflate, br','Cache-Control':'no-cache','Connection':'close'}},incoming=>{
   res=incoming;const status=res.statusCode||0;
   if(String(res.headers['cf-mitigated']||'').toLowerCase()==='challenge'){stop(fail('blocked_or_unavailable',status));return;}
   res.on('error',()=>stop(fail('connection_failed',status)));
   if([301,302,303,307,308].includes(status)){stop({code:'redirect',location:res.headers.location,status});return;}
   if(status!==200){stop(fail(status===401||status===403||status===429||status===503?'blocked_or_unavailable':'http_error',status));return;}
   const mime=String(res.headers['content-type']||'').toLowerCase();
   if(json?!/^application\/json(?:\s*;|$)/.test(mime):mime&&!/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/.test(mime)){stop(fail('not_html',status));return;}
   const encoding=String(res.headers['content-encoding']||'identity').toLowerCase().trim();
   const codecs={gzip:createGunzip,'x-gzip':createGunzip,deflate:createInflate,br:createBrotliDecompress};
   if(encoding!=='identity'&&!Object.hasOwn(codecs,encoding)){stop(fail('unsupported_encoding',status));return;}
   let inputSize=0,outputSize=0;const chunks=[];
   res.on('data',chunk=>{inputSize+=chunk.length;if(inputSize>MAX_BYTES)stop(fail('response_too_large',status));});
   const stream=encoding==='identity'?res:(decoder=codecs[encoding]());
   if(decoder){decoder.on('error',()=>stop(fail('decode_failed',status)));res.pipe(decoder);}
   stream.on('data',chunk=>{if(settled)return;outputSize+=chunk.length;if(outputSize>MAX_BYTES){stop(fail('response_too_large',status));return;}chunks.push(chunk);});
   stream.on('end',()=>{if(!settled)done({code:json?'json':'html',status,html:Buffer.concat(chunks).toString('utf8')});});
  });
  timer=setTimeout(()=>stop(fail('timeout')),remaining);
  req.on('error',e=>stop(fail(/CERT|TLS|SSL|SELF_SIGNED/i.test(String(e?.code))?'tls_failed':'connection_failed')));
  req.end();
 });
}
async function inspectHost(host,id,allowedHosts,deadline,fetcher,startUrl){
 let url=startUrl||'https://'+host+'/';const seen=new Set();
 for(let hop=0;hop<=MAX_REDIRECTS;hop++){
  if(seen.has(url))return fail('redirect_loop');
  seen.add(url);
  let result;try{result=await fetcher(url,deadline);}catch{return fail('connection_failed');}
  if(result.code==='redirect'){
   const target=redirectTarget(url,result.location,allowedHosts);
   if(!target)return fail('redirect_outside_domain',result.status);
   if(hop===MAX_REDIRECTS)return fail('too_many_redirects',result.status);
   url=target;continue;
  }
  if(result.code==='html'){
   try{return {...inspectTracker(result.html,id,host),status:result.status};}catch{return fail('html_parse_failed',result.status);}
  }
  return fail(result.code,result.status);
 }
 return fail('too_many_redirects');
}
export function installationMessage(result){
 if(result.found&&result.diagnostics.some(x=>x.found&&x.fresh))return 'Tracking script found in a fresh homepage response. Clear your WordPress and CDN caches so normal visitors get the updated page, then visit the site to record analytics.';
 if(result.found)return result.diagnostics.some(x=>x.code==='script_found')?'Tracking script found. Visit your website to confirm live analytics.':'Tracking script found in delayed/consent-managed markup. Ensure your optimization or consent plugin actually loads it.';
 const reasons=new Set(result.diagnostics.map(x=>x.code));
 if(reasons.has('wrong_domain'))return 'The data-domain attribute does not match this website. Copy the updated tracking code.';
 if(reasons.has('wrong_website_id'))return 'A DataKip script was found, but its website ID is missing or different. Copy the exact code for this website and remove older DataKip scripts.';
 if(reasons.has('script_missing'))return 'The public homepage was retrieved, but your DataKip script was not present in its HTML. Purge WordPress and CDN caches; check the active theme and public page source.';
 if(reasons.has('blocked_or_unavailable'))return 'The homepage returned a blocked or unavailable HTTP response. Check your CDN, firewall or maintenance mode and allow the DataKip installation checker.';
 if(reasons.has('redirect_outside_domain'))return 'The homepage redirects to a different domain or a non-HTTPS address. Register the final HTTPS domain or use optional DNS verification.';
 if(reasons.has('dns_unavailable')||reasons.has('non_public_address'))return 'The checker could not resolve a public IPv4 address for this website. Check DNS or use optional DNS verification.';
 if(reasons.has('timeout'))return 'The website did not respond before the installation-check timeout. Try again or check hosting/firewall restrictions.';
 if(reasons.has('tls_failed'))return 'The website HTTPS certificate could not be validated. Check its TLS certificate and try again.';
 return 'DataKip could not inspect the homepage. Review the diagnostic results, clear website caches and retry.';
}
export async function checkInstallation(domain,id,{fetcher=fetchPage}={}){
 if(typeof domain!=='string'||!domainPattern.test(domain)||domain.length>249)return {found:false,diagnostics:[{host:'registered domain',code:'invalid_domain'}]};
 const hosts=[domain,'www.'+domain],deadline=Date.now()+BUDGET_MS;
 const diagnostics=await Promise.all(hosts.map(async host=>{
  const primary=await inspectHost(host,id,hosts,deadline,fetcher);
  if(primary.code!=='script_missing'||deadline-Date.now()<900)return {host,...primary};
  // Retry a stale cached homepage once using an unrelated random query value.
  // Never send the website ID as a query parameter or follow another domain.
  const fresh=await inspectHost(host,id,hosts,deadline,fetcher,'https://'+host+'/?datakip_check='+randomBytes(8).toString('hex'));
  return {host,...(fresh.found?{...fresh,fresh:true}:{...primary,fresh_code:fresh.code})};
 }));
 return {found:diagnostics.some(r=>r.found),diagnostics};
}

// A separate static HTML document proves control of the registered domain.
// The secret challenge is never included in the outbound URL; no redirects
// are followed for this proof. Keep the same pinned, public HTTPS transport.
export function inspectVerificationFile(html,id,domain,token){
 if(typeof token!=='string'||!token)return false;
 if(!inspectTracker(html,id,domain).found)return false;
 const doc=parse(html,{scriptingEnabled:true});
 const root=(doc.childNodes||[]).find(n=>n.tagName==='html');
 const head=(root?.childNodes||[]).find(n=>n.tagName==='head');
 return (head?.childNodes||[]).some(n=>{
  if(n.tagName!=='meta'||n.namespaceURI!=='http://www.w3.org/1999/xhtml')return false;
  const attrs=Object.fromEntries((n.attrs||[]).map(x=>[x.name,x.value]));
  return attrs.name==='datakip-verification'&&attrs.content===token;
 });
}
export async function checkVerificationFile(domain,id,token,{fetcher=fetchPage}={}){
 if(typeof domain!=='string'||!domainPattern.test(domain)||domain.length>249)return {found:false,diagnostics:[{host:'registered domain',code:'invalid_domain'}]};
 const path='/'+verificationFilename(id),deadline=Date.now()+BUDGET_MS;
 const diagnostics=await Promise.all([domain,'www.'+domain].map(async host=>{
  let r;try{r=await fetcher('https://'+host+path,deadline);}catch{return {host,...fail('connection_failed')};}
  if(r.code==='html'){try{const found=inspectVerificationFile(r.html,id,host,token);return {host,found,status:r.status,code:found?'verification_file_found':'verification_file_missing_or_invalid'};}catch{return {host,...fail('html_parse_failed',r.status)};}}
  return {host,...fail(r.code==='redirect'?'verification_file_redirected':r.code,r.status)};
 }));
 return {found:diagnostics.some(r=>r.found),diagnostics};
}

// A WordPress plugin can independently publish its configured, already-public
// site ID. Never supply the expected ID in the request or trust a browser claim.
export function inspectWordPressConnection(body,id,domain){
 if(typeof body!=='string'||body.length>8192)return false;
 try{
  const data=JSON.parse(body);
  return !!data&&data.protocol==='datakip-connection-v1'&&data.website_id===id&&typeof data.domain==='string'&&domainMatches(data.domain,domain);
 }catch{return false;}
}
export async function checkWordPressInstallation(domain,id,{fetcher=fetchPage}={}){
 if(typeof domain!=='string'||!domainPattern.test(domain)||domain.length>249)return {found:false,diagnostics:[]};
 const deadline=Date.now()+BUDGET_MS;
 const diagnostics=await Promise.all([domain,'www.'+domain].map(async host=>{
  let last={host,code:'wordpress_endpoint_unavailable',found:false};
  for(const path of ['/wp-json/datakip/v1/connection','/?rest_route=/datakip/v1/connection']){
   if(deadline-Date.now()<300)break;
   try{
    const response=await fetcher('https://'+host+path,deadline,{json:true});
    if(response.code==='json'&&response.status===200){
     const found=inspectWordPressConnection(response.html,id,host);
     if(found)return {host,code:'wordpress_connected',status:200,found:true};
     last={host,code:'wordpress_connection_not_matched',status:200,found:false};
    }else last={host,code:'wordpress_endpoint_'+response.code,status:response.status,found:false};
   }catch{last={host,code:'wordpress_endpoint_unavailable',found:false};}
  }
  return last;
 }));
 return {found:diagnostics.some(x=>x.found),diagnostics};
}
