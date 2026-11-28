// The MMDB reader returns raw DB-IP fields. Keep only coarse geography.
const name=o=>typeof o?.names?.en==='string'?o.names.en:'';
export function recordToGeo(record){
 const country=record?.country?.iso_code;
 if(typeof country!=='string'||!/^[A-Z]{2}$/.test(country))return null;
 const subdivisions=Array.isArray(record.subdivisions)?record.subdivisions:[];
 return {country,region:name(subdivisions.at(-1))||name(subdivisions[0]),city:name(record.city)};
}

 // Internal-only estimate fields, not GPS and not written to analytics.
export function recordToEstimate(record){
 const geo=recordToGeo(record);if(!geo)return null;
 const {latitude,longitude,accuracy_radius:radius}=record.location||{};
 return {...geo,latitude:typeof latitude==='number'&&Math.abs(latitude)<=90?latitude:null,longitude:typeof longitude==='number'&&Math.abs(longitude)<=180?longitude:null,radiusKm:typeof radius==='number'&&Number.isFinite(radius)&&radius>0?radius:null};
}
