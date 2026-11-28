import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCountyIndex} from '../lib/geo-boundaries.mjs';
import {recordToEstimate} from '../lib/geo-mmdb-record.mjs';
const index=createCountyIndex(JSON.parse(readFileSync(new URL('../public/kenya-county-boundaries.geojson',import.meta.url),'utf8')));
test('existing county geometry includes 47 counties and resolves public city/area reference points',()=>{
 assert.equal(index.count,47);
 assert.equal(index.lookup(36.82,-1.29,1).county,'Nairobi');
 assert.equal(index.lookup(36.75,0.25,5).county,'Laikipia');
 assert.equal(index.lookup(36.75,0.25,200).areaContained,false);
 assert.equal(index.lookup(0,0,5),null);
 assert.equal(index.lookup(null,null,5),null);
});
test('MMDB provider estimate centre stays internal and radius is validated',()=>{
 const result=recordToEstimate({country:{iso_code:'KE'},city:{names:{en:'Nanyuki'}},location:{latitude:0.016,longitude:37.07,accuracy_radius:10}});
 assert.equal(result.radiusKm,10);assert.equal(result.city,'Nanyuki');
 assert.equal(recordToEstimate({country:{iso_code:'KE'},location:{latitude:91,longitude:181,accuracy_radius:-1}}).radiusKm,null);
});
