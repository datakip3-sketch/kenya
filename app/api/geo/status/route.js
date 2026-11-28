import {authenticated} from '../../../../lib/supabase';
import {geoDiagnostic} from '../../../../lib/geo';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req){
 const user=await authenticated(req);
 if(!user||!user.email_confirmed_at||user.app_metadata?.datakip_role!=='admin')return Response.json({error:'Unauthorized'},{status:401,headers:{'Cache-Control':'no-store'}});
 return Response.json(geoDiagnostic(req.headers),{headers:{'Cache-Control':'no-store'}});
}
