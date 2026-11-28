import test from 'node:test';
import assert from 'node:assert/strict';
import {retryAfterSeconds,nextCheckAt} from '../lib/verification-retry.mjs';
const now=1795881600000;
test('server returns remaining cooldown without extending it',()=>{
 assert.equal(retryAfterSeconds(new Date(now-5000).toISOString(),now),25);
 assert.equal(retryAfterSeconds(new Date(now-31000).toISOString(),now),1);
 assert.equal(retryAfterSeconds(null,now),30);
});
test('client waits beyond cooldown and respects server retry hint',()=>{
 assert.equal(nextCheckAt({now}),now+35000);
 assert.equal(nextCheckAt({status:202,retryAfter:8,now}),now+10000);
 assert.equal(nextCheckAt({status:429,retryAfter:null,now}),now+35000);
 assert.equal(nextCheckAt({status:503,now}),now+60000);
});
