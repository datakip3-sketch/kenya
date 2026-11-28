import test from 'node:test';
import assert from 'node:assert/strict';
import {hasTracker,publicIPv4} from '../lib/check-installation.mjs';
const id='12345678-1234-1234-1234-123456789012';
const tag='<script defer data-website-id="'+id+'" src="https://datakip.co.ke/js/script.js"></script>';
test('verifies only the installed site ID and expected active tracker script',()=>{
 assert.ok(hasTracker(tag,id));
 assert.ok(hasTracker("<SCRIPT src='https://datakip.co.ke/js/script.js' data-website-id='"+id+"'></SCRIPT>",id));
 for(const html of [tag.replace(id,'other'),tag.replace('datakip.co.ke','example.com'),'<!-- '+tag+' -->','<template>'+tag+'</template>',tag.replace('defer','type="application/json"'),tag.replace('defer','type="module"')])assert.equal(hasTracker(html,id),false);
});
test('blocks internal and reserved IP addresses',()=>{
 for(const ip of ['127.0.0.1','10.1.1.1','169.254.169.254','192.168.1.1','172.16.0.2','100.64.0.1','0.0.0.0','192.0.2.1','198.51.100.1','203.0.113.1','224.0.0.1','::1'])assert.equal(publicIPv4(ip),false);
 assert.ok(publicIPv4('8.8.8.8'));
});
