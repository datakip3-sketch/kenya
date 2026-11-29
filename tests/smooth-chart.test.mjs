import test from 'node:test';
import assert from 'node:assert/strict';
import {chartSegments,chartPath} from '../lib/smooth-chart.mjs';
test('preserves observations and bounded control points',()=>{
 const pts=[[0,200],[1,200],[2,200],[3,30],[4,80],[5,0]];
 const seg=chartSegments(pts);
 assert.equal(seg.length,pts.length);
 seg.forEach((s,i)=>{assert.deepEqual([s.x,s.y],pts[i]);if(i){const lo=Math.min(pts[i-1][1],pts[i][1]),hi=Math.max(pts[i-1][1],pts[i][1]);assert.ok(s.y1>=lo&&s.y1<=hi&&s.y2>=lo&&s.y2<=hi);}});
 assert.equal(chartPath([]),'');assert.equal(chartPath([[0,1]]),'M0 1');assert.equal(chartPath([[0,1],[2,3]],false),'M0 1 L2 3');
});
