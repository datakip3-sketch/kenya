import {point,featureCollection,booleanPointInPolygon,nearestPoint,distance} from '@turf/turf';
export function countyForPoint(coordinates,boundaries){
 if(!Array.isArray(coordinates)||coordinates.length!==2||!coordinates.every(Number.isFinite)||Math.abs(coordinates[0])>180||Math.abs(coordinates[1])>90)return null;
 const p=point(coordinates),hits=(boundaries?.features||[]).filter(f=>booleanPointInPolygon(p,f,{ignoreBoundary:true}));
 return hits.length===1?hits[0].properties.county:null;
}
export function resolveResearchGeo(position,dataset){
 const c=position?.coords;
 if(!c||!Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>5000)return null;
 const coordinates=[c.longitude,c.latitude],county=countyForPoint(coordinates,dataset?.boundaries);
 if(!county)return null;
 // Sample the uncertainty area conservatively; do not label ambiguous border locations.
 const radiusKm=Math.max(c.accuracy/1000,2),lat=c.latitude*Math.PI/180;
 for(let i=0;i<16;i++){const a=i*Math.PI/8;
  if(countyForPoint([c.longitude+radiusKm*Math.cos(a)/(111.195*Math.cos(lat)),c.latitude+radiusKm*Math.sin(a)/111.195],dataset.boundaries)!==county)return null;
 }
 const towns=(dataset?.towns||[]).filter(t=>t.county===county);
 if(!towns.length)return {county,town:'Unknown'};
 const p=point(coordinates),nearest=nearestPoint(p,featureCollection(towns.map(t=>point([t.lon,t.lat],{town:t.name}))));
 return {county,town:distance(p,nearest,{units:'kilometers'})<=30?nearest.properties.town:'Unknown'};
}
export function validateResearchGeo(value,dataset){
 if(!value||typeof value.county!=='string'||typeof value.town!=='string'||value.county.length>80||value.town.length>80)return null;
 if(!dataset?.boundaries?.features?.some(f=>f.properties.county===value.county))return null;
 if(value.town!=='Unknown'&&!dataset.towns?.some(t=>t.county===value.county&&t.name===value.town))return null;
 return {country:'KE',region:value.county,town:value.town};
}
