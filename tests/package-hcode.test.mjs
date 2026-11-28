import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {packageHCode} from '../scripts/package-hcode.mjs';
test('packages standalone, static and public assets and launches expected entry',()=>{
 const root=mkdtempSync(join(tmpdir(),'datakip-hcode-'));
 try{
 const put=(path,value)=>{const full=join(root,path);mkdirSync(dirname(full),{recursive:true});writeFileSync(full,value);};
 put('.next/standalone/server.js','console.log(JSON.stringify({host:process.env.HOSTNAME,port:process.env.PORT,mode:process.env.NODE_ENV}));');
 put('.next/standalone/package.json','{"type":"commonjs"}');
 put('.next/static/chunks/example.js','test');
 put('public/datakip-release.json','{}');
 put('public/kenya-geography.json','{}');
 put('public/js/script.js','test');
 const entry=packageHCode(root);
 assert.equal(entry,join(root,'.output/server/index.mjs'));
 assert.ok(existsSync(join(root,'.output/server/.next/static/chunks/example.js')));
 assert.equal(readFileSync(join(root,'.output/server/public/js/script.js'),'utf8'),'test');
 const r=spawnSync(process.execPath,[entry],{env:{...process.env,PORT:'8765',BIND_HOST:'0.0.0.0'},encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);
 assert.deepEqual(JSON.parse(r.stdout),{host:'0.0.0.0',port:'8765',mode:'production'});
 }finally{rmSync(root,{recursive:true,force:true});}
});
