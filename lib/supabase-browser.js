'use client';
import {createClient} from '@supabase/supabase-js';
import {SUPABASE_URL,SUPABASE_ANON_KEY,AUTH_RELEASE} from './supabase-public';
export {AUTH_RELEASE};
let client;
export function browserClient(){
 if(client)return client;
 if(typeof window==='undefined')throw new Error('Browser authentication must initialize on the client');
 // No process.env references, runtime configuration fetch, or server secrets.
 client=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 return client;
}
export function safeAuthError(error){
 const value=typeof error?.message==='string'?error.message:'Unknown initialization error';
 return value.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,'[redacted]').replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g,'[redacted]').slice(0,240);
}
