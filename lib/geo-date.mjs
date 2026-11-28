export function databaseDate(value){
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0)return null;
 const ms=n<1e11?n*1000:n;
 if(ms<Date.UTC(2000,0,1)||ms>Date.now()+86400000)return null;
 return new Date(ms).toISOString();
}
export function freshGeoLite(builtAt,now=Date.now()){
 const t=Date.parse(builtAt||'');
 return Number.isFinite(t)&&t<=now+86400000&&now-t<=28*86400000;
}
