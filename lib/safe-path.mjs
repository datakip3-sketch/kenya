// Public article slugs are useful analytics dimensions; remove sensitive identifiers.
export function safePath(input){
 if(typeof input!=='string'||!input.startsWith('/'))return '/';
 const parts=input.split(/[?#]/,1)[0].split('/');let sensitive=false;
 return parts.map(part=>{
  if(!part)return '';
  let decoded;try{decoded=decodeURIComponent(part);}catch{return ':redacted';}
  // Never retain tokens or personal identifiers from private account routes.
  if(sensitive)return ':redacted';
  if(/^(?:account|profile|reset-password|password-reset|verify-email|auth|checkout|orders?|users?|customers?|invoices?|private|invite|invitation|token|session)$/i.test(decoded)){sensitive=true;return part;}
  if(/[@/\\\u0000-\u001f\u007f]/.test(decoded)||/\d{5,}/.test(decoded)||/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(decoded)||/^[a-f0-9]{20,}$/i.test(decoded)||decoded.length>120)return ':redacted';
  // Preserve ordinary multi-word article and product slugs, not opaque long tokens.
  if(/^[A-Za-z0-9_-]{32,}$/.test(decoded)&&!/^[a-z]{2,}(?:-[a-z0-9]{1,}){2,}$/i.test(decoded))return ':redacted';
  if(/^[A-Za-z0-9_-]{20,}$/.test(decoded)&&/[A-Z]/.test(decoded)&&/[a-z]/.test(decoded)&&/\d/.test(decoded))return ':redacted';
  return part;
 }).join('/').slice(0,240)||'/';
}
