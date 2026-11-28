import test from 'node:test';
import assert from 'node:assert/strict';
import {recordToGeo} from '../lib/geo-mmdb-record.mjs';
test('DB-IP fields map to coarse country, region and city only',()=>{
 assert.deepEqual(recordToGeo({country:{iso_code:'KE'},subdivisions:[{names:{en:'Laikipia'}}],city:{names:{en:'Nanyuki'}},location:{latitude:0.01,longitude:37.1}}),{country:'KE',region:'Laikipia',city:'Nanyuki'});
 assert.deepEqual(recordToGeo({country:{iso_code:'KE'}}),{country:'KE',region:'',city:''});
 assert.equal(recordToGeo({registered_country:{iso_code:'KE'}}),null);
 assert.equal(recordToGeo(null),null);
});
