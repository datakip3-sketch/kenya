// The MMDB reader returns raw DB-IP fields. Keep only coarse geography.
const name=o=>typeof o?.names?.en==='string'?o.names.en:'';
export function recordToGeo(record){
 const country=record?.country?.iso_code;
 if(typeof country!=='string'||!/^[A-Z]{2}$/.test(country))return null;
 const subdivisions=Array.isArray(record.subdivisions)?record.subdivisions:[];
 return {country,region:name(subdivisions.at(-1))||name(subdivisions[0]),city:name(record.city)};
}
