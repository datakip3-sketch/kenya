import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceBrand,deviceIcon,menuIcons} from '../lib/icon-mapping.mjs';
import {countyKey,kenyaCounty,kenyaCounties,countyAsset} from '../lib/county-flags.mjs';
test('source icons only match exact approved domains or subdomains',()=>{
 assert.equal(sourceBrand('m.facebook.com'),'facebook');assert.equal(sourceBrand('google.co.ke'),'google');assert.equal(sourceBrand('google.com.evil.test'),null);assert.equal(sourceBrand('fakefacebook.com'),null);assert.equal(sourceBrand('wa.me'),'whatsapp');assert.equal(sourceBrand('Direct'),null);assert.equal(deviceIcon('Mobile'),'mobile');assert.equal(deviceIcon('Desktop / other'),'desktop');assert.ok(menuIcons['Platform admin']);
});
test('all counties and common aliases normalize; unknown locations never receive a flag',()=>{
 assert.equal(kenyaCounties.length,47);assert.equal(new Set(kenyaCounties.map(countyKey)).size,47);assert.equal(kenyaCounty('Nairobi City County'),'Nairobi');assert.equal(kenyaCounty("Murang'a"),'Murang’a');assert.equal(kenyaCounty('Homa Bay County'),'Homa Bay');assert.equal(kenyaCounty('Unknown'),null);assert.equal(countyAsset({},'Nairobi'),null);assert.equal(countyAsset({nairobi:{path:'https://example.com/x.png'}},'Nairobi'),null);
 const valid={nairobi:{path:'/county-flags/nairobi.png',source:'https://commons.wikimedia.org/wiki/File:Example.png',author:'Example',license:'CC BY 4.0'}};
 assert.equal(countyAsset(valid,'Nairobi City County').path,'/county-flags/nairobi.png');
});
