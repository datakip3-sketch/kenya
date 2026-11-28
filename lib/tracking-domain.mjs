const domainPattern=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export function canonicalDomain(value){if(typeof value!=='string'||value.length>253)return null;const d=value.trim().toLowerCase().replace(/\.$/,'').replace(/^www\./,'');return domainPattern.test(d)?d:null;}
export function domainMatches(declared,actual){if(declared===undefined||declared===null)return true;const a=canonicalDomain(declared),b=canonicalDomain(actual);return !!a&&!!b&&a===b;}
