import {createClient} from '@supabase/supabase-js';

// DataKip's public, RLS-protected Supabase configuration.
// This anon key is intended for browsers. Never put a service-role key here.
const DEFAULT_URL="https://zlvzzbzslzhfttncgtbf.supabase.co";
const DEFAULT_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpsdnp6YnpzbHpoZnR0bmNndGJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NDg5OTksImV4cCI6MjExMTQyNDk5OX0.GYufmRRDfSERyko86lG_5_iPcLRLCQYZiJUsA99hKkk";
function publicConfig(){
 const url=(process.env.NEXT_PUBLIC_SUPABASE_URL||'').trim().replace(/\/$/,'');
 const key=(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||'').trim();
 // Fall back to the verified DataKip project when the hosting build omits
 // public variables or retains placeholders. Do not mix different projects.
 if(url!==DEFAULT_URL || !key || (key!==DEFAULT_ANON_KEY && !key.startsWith('sb_publishable_')))return {url:DEFAULT_URL,key:DEFAULT_ANON_KEY};
 return {url,key};
}
export function browserClient(){const {url,key}=publicConfig();return createClient(url,key);}
export function serverClient(){
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
 if(!secret)throw new Error('Server configuration missing: SUPABASE_SERVICE_ROLE_KEY');
 return createClient(DEFAULT_URL,secret,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function authenticated(req){
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return null;
 const db=serverClient();const {data,error}=await db.auth.getUser(token);return error?null:data.user;
}
