import {resolveResearchGeo} from './research-geo.mjs';
// Only enabled on expressly configured research pages, after analytics consent.
window.DataKipResearchGeo={start({base,canTrack,onClose,onLocation}){
 if(!canTrack()||!window.isSecureContext||!navigator.geolocation||!document.body)return;
 const dialog=document.createElement('dialog');
 if(typeof dialog.showModal!=='function')return;
 dialog.setAttribute('aria-label','Welcome and optional location research');
 const title=document.createElement('h2');title.textContent='Welcome to our website. Enjoy exploring!';
 const description=document.createElement('p');description.textContent='Optional research: share your device location to help us understand which towns and counties we serve. Only an estimated larger town and county are sent to DataKip. Your exact coordinates stay on this device.';
 const decline=document.createElement('button');decline.type='button';decline.textContent='Close without sharing';
 const accept=document.createElement('button');accept.type='button';accept.textContent='Share location & close';
 const attribution=document.createElement('small');
 for(const [label,url] of [['GeoNames','https://www.geonames.org/'],['geoBoundaries','https://www.geoboundaries.org/']]){
  const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';attribution.append(a,document.createTextNode(' · '));
 }
 dialog.append(title,description,accept,decline,attribution);
 let closed=false,cancelled=false;
 function close(){if(closed)return;closed=true;dialog.close();dialog.remove();if(canTrack())onClose();}
 function cancel(){cancelled=true;close();}
 decline.addEventListener('click',cancel);
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
 accept.addEventListener('click',()=>{
  if(closed||!canTrack())return;close();
  // Never ask for location on dismissal, escape, or analytics consent alone.
  navigator.geolocation.getCurrentPosition(async pos=>{
   if(cancelled||!canTrack())return;
   try{
    const r=await fetch(new URL('/datakip-research-geography.json',base),{credentials:'omit',signal:AbortSignal.timeout(15000)});
    if(!r.ok)return;const dataset=await r.json();
    const value=resolveResearchGeo(pos,dataset);
    if(value&&!cancelled&&canTrack())onLocation(value);
   }catch{}
  },()=>{}, {enableHighAccuracy:false,timeout:12000,maximumAge:0});
 });
 document.body.append(dialog);dialog.showModal();
 return cancel;
}};
