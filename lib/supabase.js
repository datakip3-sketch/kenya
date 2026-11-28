import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {SUPABASE_URL} from './supabase-public';
export function serverClient(){
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
 if(!secret)throw new Error('Server configuration missing: SUPABASE_SERVICE_ROLE_KEY');
 return createClient(SUPABASE_URL,secret,{auth:{persistSession:false,autoRefreshToken:false}});
}
export async function authenticated(req){
 const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return null;
 const db=serverClient();const {data,error}=await db.auth.getUser(token);return error?null:data.user;
}
