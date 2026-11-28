export const kenyaCounties=["Mombasa","Kwale","Kilifi","Tana River","Lamu","Taita Taveta","Garissa","Wajir","Mandera","Marsabit","Isiolo","Meru","Tharaka Nithi","Embu","Kitui","Machakos","Makueni","Nyandarua","Nyeri","Kirinyaga","Murang’a","Kiambu","Turkana","West Pokot","Samburu","Trans Nzoia","Uasin Gishu","Elgeyo Marakwet","Nandi","Baringo","Laikipia","Nakuru","Narok","Kajiado","Kericho","Bomet","Kakamega","Vihiga","Bungoma","Busia","Siaya","Kisumu","Homa Bay","Migori","Kisii","Nyamira","Nairobi"];
export function countyKey(value){
 let s=String(value||'').normalize('NFKD').toLowerCase().replace(/\s+county\s*$/,'').replace(/[^a-z0-9]/g,'');
 if(s==='nairobicity')s='nairobi';
 return s;
}
export const countyNames=Object.fromEntries(kenyaCounties.map(n=>[countyKey(n),n]));
export function kenyaCounty(value){const k=countyKey(value);return Object.hasOwn(countyNames,k)?countyNames[k]:null;}
export function countyAsset(manifest,value){
 const key=countyKey(value),asset=manifest?.[key];
 if(!kenyaCounty(value)||!asset||typeof asset.path!=='string'||!new RegExp('^/county-flags/'+key+'\\.(?:png|webp|jpg|jpeg)$').test(asset.path)||typeof asset.source!=='string'||!asset.source.startsWith('https://commons.wikimedia.org/wiki/File:')||!asset.license||!asset.author)return null;
 return asset;
}
