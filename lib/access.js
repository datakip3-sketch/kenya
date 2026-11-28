import {authenticated,serverClient} from './supabase';
import {validSite} from './integrations';
export async function access(req,site,ownerOnly=false){const user=await authenticated(req);if(!user||!validSite(site))return null;const db=serverClient();const {data:s,error}=await db.from('datakip_sites').select('id,owner_id,domain,verified_at').eq('id',site).maybeSingle();if(error||!s)return null;if(s.owner_id===user.id)return {user,db,site:s,role:'owner'};if(ownerOnly)return null;const {data:m}=await db.from('datakip_members').select('role').eq('site_id',site).eq('user_id',user.id).maybeSingle();return m?{user,db,site:s,role:m.role}:null;}
export const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
