export const menuIcons={
 'Your websites':'globe-alt','Overview':'home','Traffic sources':'chart-line','Geography':'location-pin','Pages & content':'file','Devices':'devices','Audience & sessions':'people','Core Web Vitals':'speedometer','Call clicks':'phone','WhatsApp':'phone','Events':'bolt','Conversions':'filter','Campaign builder':'link','Lead management':'briefcase','Revenue':'money','Monitoring':'monitor','Reports':'chart','Team':'people','Email alerts':'envelope-closed','Billing':'credit-card','Settings & install':'code','Platform admin':'shield-alt',menu:'menu',close:'x',left:'chevron-left',right:'chevron-right',search:'search',plus:'plus',globe:'globe-alt',logout:'account-logout',clock:'clock',check:'check',copy:'copy',mobile:'mobile',tablet:'tablet',desktop:'screen-desktop',refresh:'reload',flag:'flag-alt',external:'external-link',link:'link',up:'arrow-top',down:'arrow-bottom'
};
const domains={
 'facebook.com':'facebook','fb.com':'facebook','fb.me':'facebook','instagram.com':'instagram','whatsapp.com':'whatsapp','wa.me':'whatsapp','pinterest.com':'pinterest','pin.it':'pinterest','youtube.com':'youtube','youtu.be':'youtube','linkedin.com':'linkedin','lnkd.in':'linkedin','tiktok.com':'tiktok','twitter.com':'x','x.com':'x','t.co':'x','reddit.com':'reddit','redd.it':'reddit','duckduckgo.com':'duckduckgo','yahoo.com':'yahoo','bing.com':'bing','telegram.org':'telegram','t.me':'telegram','github.com':'github','threads.net':'threads','threads.com':'threads'
};
export function sourceBrand(value){
 const host=String(value||'').toLowerCase().trim().replace(/\.$/,'');
 if(!/^[a-z0-9.-]+$/.test(host))return null;
 if(/(?:^|\.)google\.(?:com|co\.ke|co\.uk|co\.in|co\.za|com\.au|com\.ng|ca|de|fr|es|it|nl|ie|ch|be|at|se|no|dk|fi|co\.jp|com\.br|co\.nz|com\.sg|com\.mx|pl|pt|ae|com\.eg|co\.tz|co\.ug|rw)$/.test(host))return 'google';
 for(const [domain,brand] of Object.entries(domains))if(host===domain||host.endsWith('.'+domain))return brand;
 return null;
}
export function deviceIcon(value){const v=String(value||'').toLowerCase();return v.includes('tablet')?'tablet':v.includes('mobile')?'mobile':v.includes('desktop')?'desktop':'Devices';}
