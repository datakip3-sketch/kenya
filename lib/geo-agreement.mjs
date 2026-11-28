// Estimated locations are not verified visitor positions.
const unknown='Unknown';
const known=v=>typeof v==='string'&&v!==''&&v!==unknown;
const key=v=>String(v||'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const same=(a,b)=>known(a)&&known(b)&&key(a)===key(b);
export function combineGeo({edge,primary,secondary,radiusKm},normalize){
 const sources=[edge,primary,secondary].filter(Boolean).map(normalize).filter(g=>known(g.country));
 const e=edge?normalize(edge):null,p=primary?normalize(primary):null,s=secondary?normalize(secondary):null;
 const country=known(e?.country)?e.country:known(p?.country)?p.country:known(s?.country)?s.country:unknown;
 const blank={country,region:unknown,town:unknown};
 const result=(geo,reason,quality)=>({geo:{country:geo.country,region:geo.region,town:geo.town},reason,quality});
 if(!known(country))return result(blank,'No country match','unavailable');
 if(sources.some(g=>g.country!==country))return result(known(e?.country)?blank:{...blank,country:unknown},'Country sources disagree','uncertain');
 const areas=[p,s,e].filter(g=>g?.country===country&&known(g.region));
 if(areas.some(g=>!same(g.region,areas[0]?.region)))return result(blank,'County/region estimates disagree','uncertain');
 if(!areas.length){
  if(country!=='KE'){const g=p||s||e;return result(g||blank,'Estimated location','estimated');}
  return result(blank,'No usable county estimate','uncertain');
 }
 const region=areas[0].region,towns=areas.filter(g=>known(g.town));
 if(towns.some(g=>!same(g.town,towns[0]?.town)))return result({...blank,region},'Town estimates disagree','uncertain');
 const broad=country==='KE'&&typeof radiusKm==='number'&&Number.isFinite(radiusKm)&&radiusKm>75;
 if(broad)return result({...blank,region},'Approximate county; broad accuracy radius, town omitted','estimated');
 const supported=areas.length>=2&&(country!=='KE'||areas.some(g=>g.boundaryContained));
 return result({...blank,region,town:towns[0]?.town||unknown},supported?'Sources agree; estimated area supported by comparison':areas.length>=2?'Sources agree; area remains approximate':'Single-source estimate; location not verified',supported?'supported':'estimated');
}
