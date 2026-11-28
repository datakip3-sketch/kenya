import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {countryFlagPath,countryCodes} from '../lib/country-flags.mjs';
import {countySprite,kenyaCounties,countyKey} from '../lib/county-flags.mjs';
const manifest=JSON.parse(readFileSync(new URL('../public/county-flags/manifest.json',import.meta.url)));
const country=JSON.parse(readFileSync(new URL('../scripts/country-flag-data.json',import.meta.url)));
test('246 source PNG flags and safe lookups',()=>{assert.equal(countryCodes.length,246);assert.equal(Object.keys(country).length,246);for(const code of countryCodes){assert.match(code,/^[A-Z]{2}$/);assert.equal(Buffer.from(country[code],'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(countryFlagPath(code),'/country-flags/generated/'+code+'.png');}assert.equal(countryFlagPath('ke'),'/country-flags/generated/KE.png');assert.equal(countryFlagPath('Unknown'),null);assert.equal(countryFlagPath('../KE'),null);});
test('45 county flags and two accurate fallbacks',()=>{assert.equal(Object.keys(manifest).length,45);assert.equal(new Set(Object.values(manifest).map(a=>a.column+':'+a.row)).size,45);assert.deepEqual(kenyaCounties.filter(n=>!countySprite(manifest,n)),['Meru','Tharaka Nithi']);assert.equal(countySprite(manifest,'Nairobi City County').original,'Flag_of_Nairobi_County.svg.webp');assert.equal(countySprite(manifest,"Murang'a").row,4);assert.equal(countySprite(manifest,'Unknown'),null);assert.equal(readFileSync(new URL('../public/county-flags/county-flags-sprite.webp',import.meta.url)).subarray(8,12).toString(),'WEBP');});
