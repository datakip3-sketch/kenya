// Preserve public content paths; exclude private routes, query strings and identifiers.
const privateRoute=/^(?:account|my-account|profile|reset-password|password-reset|verify-email|auth|checkout|orders?|users?|customers?|invoices?|private|invite|invitation|token|session|wp-admin|wp-login(?:\.php)?|wp-json|order-pay|order-received|lost-password|edit-account|view-order)$/i;
function publicProductSlug(s){
 // Only the immediate slug of a public product/product-category route is eligible.
 // Short numeric catalogue IDs and descriptive SKU slugs are allowed.
 if(/^\d{1,7}$/.test(s))return true;
 if(!/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,119}$/u.test(s)||/\d{8,}/.test(s))return false;
 if(/^[a-f0-9-]{20,}$/i.test(s)||/^[A-Za-z0-9_]{32,}$/.test(s))return false;
 const descriptive=/^\p{L}{2,}[\p{L}\p{N}]*(?:[-_][\p{L}\p{N}]+)+$/u.test(s);
 if(!descriptive)return s.length<32&&!/\d{5,}/.test(s)&&!(/^[A-Za-z0-9_]{20,}$/.test(s)&&/[A-Z]/.test(s)&&/[a-z]/.test(s)&&/\d/.test(s));
 return !s.split(/[-_]/).some(x=>x.length>=20&&(/[A-Z]/.test(x)&&/[a-z]/.test(x)&&/\d/.test(x)||/^[a-f0-9]{20,}$/i.test(x)));
}
export function safePath(input){
 if(typeof input!=='string'||!input.startsWith('/'))return '/';
 const parts=input.split(/[?#]/,1)[0].split('/');let sensitive=false;
 return parts.map((part,index)=>{
  if(!part)return '';
  let decoded;try{decoded=decodeURIComponent(part);}catch{return ':redacted';}
  if(sensitive)return ':redacted';
  if(privateRoute.test(decoded)){sensitive=true;return part;}
  if(/[@/\\\u0000-\u001f\u007f]/.test(decoded)||decoded.length>120)return ':redacted';
  if(index===2&&/^(product|product-category|product-tag)$/i.test(parts[1])&&publicProductSlug(decoded))return part;
  if(/\d{5,}/.test(decoded)||/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(decoded)||/^[a-f0-9]{20,}$/i.test(decoded))return ':redacted';
  if(/^[A-Za-z0-9_-]{32,}$/.test(decoded)&&!/^[a-z]{2,}(?:-[a-z0-9]{1,}){2,}$/i.test(decoded))return ':redacted';
  if(/^[A-Za-z0-9_-]{20,}$/.test(decoded)&&/[A-Z]/.test(decoded)&&/[a-z]/.test(decoded)&&/\d/.test(decoded))return ':redacted';
  return part;
 }).join('/').slice(0,240)||'/';
}
