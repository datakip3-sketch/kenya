const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const domainPattern=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export function verificationFilename(id){if(!uuid.test(id||''))throw Error('Invalid website ID');return 'datakip-'+id.toLowerCase()+'.html';}
export function verificationHtml({id,domain,token}){
 if(!uuid.test(id||'')||!uuid.test(token||'')||!domainPattern.test(domain||''))throw Error('Invalid website verification details.');
 return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>DataKip website verification</title><meta name="datakip-verification" content="'+token+'"><script defer data-consent="manual" data-vitals="off" data-domain="'+domain+'" data-website-id="'+id+'" src="https://kenya.hcode.site/js/script.js"></script></head><body>DataKip website verification file. Keep this file available until the verification succeeds.</body></html>\n';
}
