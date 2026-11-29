import test from 'node:test';
import assert from 'node:assert/strict';
import {devicePlatform} from '../lib/device-platform.mjs';
test('classifies Android, iOS and Windows without retaining UA',()=>{
 assert.equal(devicePlatform('Mozilla Android 13 Mobile'),'Mobile · Android');
 assert.equal(devicePlatform('Mozilla iPhone Mac OS X'),'Mobile · iOS');
 assert.equal(devicePlatform('Mozilla iPad Mac OS X'),'Tablet · iOS');
 assert.equal(devicePlatform('Mozilla Windows NT 10.0'),'Desktop / other · Windows');
 assert.equal(devicePlatform('Mozilla Android 12'),'Tablet · Android');
 assert.equal(devicePlatform('Mozilla Macintosh Intel Mac OS X'),'Desktop / other · macOS');
 assert.equal(devicePlatform('Mozilla X11 Linux x86_64'),'Desktop / other · Linux');
 assert.equal(devicePlatform('Mozilla X11 CrOS x86_64'),'Desktop / other · ChromeOS');
 assert.equal(devicePlatform(''),'Desktop / other · Unknown');
});
