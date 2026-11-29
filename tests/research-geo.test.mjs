import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveResearchGeo,validateResearchGeo} from '../lib/research-geo.mjs';
const polygon=(county,x)=>({type:'Feature',properties:{county},geometry:{type:'Polygon',coordinates:[[[x,-1],[x+1,-1],[x+1,1],[x,1],[x,-1]]]}});
const data={boundaries:{type:'FeatureCollection',features:[polygon('A',34),polygon('B',35)]},towns:[{county:'A',name:'Town A',lon:34.75,lat:0},{county:'B',name:'Town B',lon:35.01,lat:0}]};
const pos=(longitude,latitude=0,accuracy=30)=>({coords:{longitude,latitude,accuracy}});
test('nearest town must belong to the containing county',()=>assert.deepEqual(resolveResearchGeo(pos(34.97),data),{county:'A',town:'Town A'}));
test('uncertain border or inaccurate location is rejected',()=>{assert.equal(resolveResearchGeo(pos(34.999),data),null);assert.equal(resolveResearchGeo(pos(34.8,0,6000),data),null);assert.equal(resolveResearchGeo(pos(36.5),data),null);});
test('unknown or distant towns and forged county-town pairs',()=>{assert.deepEqual(resolveResearchGeo(pos(34.1),data),{county:'A',town:'Unknown'});assert.equal(validateResearchGeo({county:'A',town:'Town B'},data),null);assert.deepEqual(validateResearchGeo({county:'A',town:'Town A'},data),{country:'KE',region:'A',town:'Town A'});});
