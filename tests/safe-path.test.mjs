import test from 'node:test';
import assert from 'node:assert/strict';
import {safePath} from '../lib/safe-path.mjs';
test('public slugs are retained and sensitive paths remain redacted',()=>{
 for(const p of ['/trending-fall-outfits-for-women-over-50/','/modern-three-bedroom-house-plans-in-kenya/'])assert.equal(safePath(p+'?email=a@b.com'),p);
 for(const p of ['/user@example.com','/user%40example.com','/254712345678','/12345678-1234-1234-1234-123456789012','/reset-password/secret-token','/orders/order-123'])assert.match(safePath(p),/:redacted/);
});

test('public catalogue IDs and slugs remain readable while private paths stay protected',()=>{
 for(const p of ['/product/three-bedroom-house-plan-123456/','/product/123456/','/product/modern-four-bedroom-house-plan-with-garage/'])assert.equal(safePath(p+'?access_token=secret'),p);
 for(const p of ['/product/254712345678/','/product/12345678-1234-1234-1234-123456789012/','/my-account/orders/123456/','/product/user%40example.com/','/checkout/order-received/123456/'])assert.match(safePath(p),/:redacted/);
});
