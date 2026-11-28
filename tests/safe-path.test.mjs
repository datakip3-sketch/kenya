import test from 'node:test';
import assert from 'node:assert/strict';
import {safePath} from '../lib/safe-path.mjs';
test('public slugs are retained and sensitive paths remain redacted',()=>{
 for(const p of ['/trending-fall-outfits-for-women-over-50/','/modern-three-bedroom-house-plans-in-kenya/'])assert.equal(safePath(p+'?email=a@b.com'),p);
 for(const p of ['/user@example.com','/user%40example.com','/254712345678','/12345678-1234-1234-1234-123456789012','/reset-password/secret-token','/orders/order-123'])assert.match(safePath(p),/:redacted/);
});
