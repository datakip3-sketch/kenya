'use client';
import {useEffect,useRef,useState} from 'react';
import {pageviewNotifier} from '../lib/pageview-sound.mjs';
let channelSequence=0;
export default function PageviewSound({db,sites}){
 const [enabled,E]=useState(false),[state,S]=useState('off'),[error,Err]=useState('');
 const audio=useRef(null),active=useRef(false),generation=useRef(0);
 const key=sites.filter(s=>s.verified_at).map(s=>s.id).sort().join(',');
 function stop(){generation.current++;active.current=false;audio.current?.pause();E(false);S('off');Err('');}
 async function toggle(){
  if(active.current){stop();return;}
  if(!key){Err('Connect a website first.');return;}
  const gen=++generation.current;
  try{
   const a=audio.current||new Audio('/audio/pageview.mp3');audio.current=a;
   a.preload='auto';a.volume=.55;a.currentTime=0;
   // User gesture unlocks playback; this one preview confirms sound is on.
   active.current=true;E(true);S('connecting');Err('');
   await a.play();
  }catch{if(generation.current===gen){stop();Err('Sound could not play. Click to try again.');}}
 }
 useEffect(()=>{return()=>{generation.current++;active.current=false;audio.current?.pause();}},[]);
 useEffect(()=>{
  if(!db||!enabled||!key)return;
  let alive=true;
  const notify=pageviewNotifier(new Set(key.split(',')));
  S('connecting');
  function onChange(payload){
   if(!alive||!active.current||!notify(payload))return;
   const a=audio.current;
   // Coalesce rapid bursts while the one-second clip is already playing.
   if(!a||!a.paused&&!a.ended)return;
   try{a.currentTime=0;Promise.resolve(a.play()).catch(()=>{if(alive){stop();Err('Browser paused sound. Click to enable again.');}});}catch{if(alive){stop();Err('Sound unavailable. Click to enable again.');}}
  }
  let ch;
  try{ch=db.channel('dk-pageview-sound-'+(++channelSequence))
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'datakip_counts',filter:'kind=eq.pageview'},onChange)
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'datakip_counts',filter:'kind=eq.pageview'},onChange)
   .subscribe(status=>{if(alive)S(status==='SUBSCRIBED'?'live':status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED'?'disconnected':'connecting');});}
  catch{S('disconnected');}
  return()=>{alive=false;if(ch)Promise.resolve(db.removeChannel(ch)).catch(()=>{});};
 },[db,enabled,key]);
 const label=enabled?(state==='live'?'Pageview sounds on':state==='disconnected'?'Sound waiting for live connection':'Sound connecting'):'Enable pageview sounds';
 return <button type="button" className="dk-icon-button" onClick={toggle} aria-label={enabled?'Mute pageview sounds':'Enable pageview sounds'} aria-pressed={enabled} title={error||label} style={{color:enabled?'#2B7A78':undefined}}>
 <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>{enabled?<><path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></>:<path d="m16 9 6 6m0-6-6 6"/>}</svg><span className="tw-sr-only" aria-live="polite">{error||label}</span></button>;
}
