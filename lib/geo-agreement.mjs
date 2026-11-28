// Conservative policies, not statistically calibrated probabilities.
// Only retain coarse areas, never coordinates, individual identity or household.
const unknown='Unknown';
const known=v=>typeof v==='string'&&v!==''&&v!==unknown;
const key=v=>String(v||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const same=(a,b)=>known(a)&&known(b)&&key(a)===key(b);
export function combineGeo({edge,primary,secondary,radiusKm},normalize){
 const sources=[edge,primary,secondary].filter(Boolean).map(raw=>normalize(raw)).filter(g=>known(g.country));
 const e=edge?normalize(edge):null,p=primary?normalize(primary):null,s=secondary?normalize(secondary):null;
 const country=known(e?.country)?e.country:known(p?.country)?p.country:known(s?.country)?s.country:unknown;
 const blank={country,region:unknown,town:unknown};
 if(!known(country))return {geo:blank,reason:'No country match'};
 if(sources.some(g=>g.country!==country))return {geo:known(e?.country)?blank:{...blank,country:unknown},reason:'Country sources disagree'};
 if(country!=='KE'){
  if(p&&s&&same(p.region,s.region)&&!same(p.town,s.town))return {geo:{...blank,region:p.region},reason:'Town estimates differ'};
  if(p&&s&&known(p.region)&&known(s.region)&&!same(p.region,s.region))return {geo:blank,reason:'Region estimates differ'};
  const g=p||s||e||blank;
  return {geo:g,reason:'Estimated location'};
 }
 const matching=[p,s,e].filter(g=>g?.country===country&&known(g.region));
 if(matching.some(g=>!same(g.region,matching[0]?.region)))return {geo:blank,reason:'County estimates disagree'};
 if(typeof radiusKm==='number'&&Number.isFinite(radiusKm)&&radiusKm>75)return {geo:blank,reason:'Accuracy radius too broad for county'};
 if(matching.length<2)return {geo:blank,reason:'County not independently supported'};
 const region=matching[0].region;
 const towns=matching.filter(g=>known(g.town));
 if(towns.some(g=>!same(g.town,towns[0]?.town)))return {geo:{...blank,region},reason:'Town estimates disagree'};
 if(towns.length<2||!Number.isFinite(radiusKm)||radiusKm<0||radiusKm>25)return {geo:{...blank,region},reason:'County supported; town uncertain'};
 return {geo:{country,region,town:towns[0].town},reason:'Sources agree; approximate town'};
}
