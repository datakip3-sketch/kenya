import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './supabase-public';
const authOptions={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
export class ServerConfigError extends Error { constructor(message){super(message);this.name='ServerConfigError';} }
export function privateKey(){
 const key=(process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
 if(!key)throw new ServerConfigError('The private Supabase server key is missing from HCode.');
 if(/^sb_secret_[A-Za-z0-9_-]+$/.test(key))return key;
 const parts=key.split('.');
 if(parts.length===3&&parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p))){
  try{
   const claims=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
   if(claims.role==='service_role'&&claims.ref===new URL(SUPABASE_URL).hostname.split('.')[0])return key;
  }catch{}
 }
 throw new ServerConfigError('The private Supabase server key in HCode is invalid. Copy the service_role key (or sb_secret_ key) from this DataKip Supabase project.');
}
export function serverClient(){return createClient(SUPABASE_URL,privateKey(),authOptions);}
export async function authenticated(req){
 const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return null;
 // Validate the user with the public project key, not the privileged key.
 const client=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,authOptions);
 const {data,error}=await client.auth.getUser(token);
 return error?null:data.user;
}
