// Session reports contain only coarse, public-looking paths.
const sensitive=/^(?:account|my-account|profile|auth|login|logout|sign-in|signin|signup|register|reset-password|password-reset|verify-email|checkout|cart|orders?|users?|customers?|invoices?|private|invite|invitation|token|session|wp-admin|wp-login|wp-json|order-pay|order-received|lost-password|edit-account|view-order|search|admin|dashboard|messages?|health|medical|patient|patients|payment|payments|booking|bookings)$/i;
export function journeyPath(path){
 if(typeof path!=='string'||!path.startsWith('/')||path.length>240||path.includes(':redacted'))return '/redacted-page';
 const segments=path.split('/').filter(Boolean);
 if(segments.some(s=>sensitive.test(s)))return '/private-page';
 if(segments.length>5||segments.some(s=>!(/^[a-z0-9][a-z0-9_-]{0,119}$/i.test(s))||/\d{5,}/.test(s)||/^[a-f0-9-]{20,}$/i.test(s)))return '/redacted-page';
 return path.toLowerCase();
}
