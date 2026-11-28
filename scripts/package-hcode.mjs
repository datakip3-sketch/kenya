import {cpSync,existsSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

export const launcher = `// HCode-compatible entry point for Next.js standalone server.
process.env.NODE_ENV = 'production';
process.env.HOSTNAME = process.env.BIND_HOST || '0.0.0.0';
process.env.PORT ||= '3000';
await import('./server.js');
`;

export function packageHCode(root=process.cwd()){
 const standalone=resolve(root,'.next','standalone');
 const statics=resolve(root,'.next','static');
 const publicDir=resolve(root,'public');
 for(const path of [join(standalone,'server.js'),statics,publicDir]){
  if(!existsSync(path))throw new Error('Missing Next.js build artifact: '+path);
 }
 const output=resolve(root,'.output');
 const server=join(output,'server');
 // Only remove generated output, never source or configuration.
 rmSync(output,{recursive:true,force:true});
 mkdirSync(server,{recursive:true});
 cpSync(standalone,server,{recursive:true,dereference:true});
 mkdirSync(join(server,'.next'),{recursive:true});
 cpSync(statics,join(server,'.next','static'),{recursive:true});
 cpSync(publicDir,join(server,'public'),{recursive:true});
 const geo=resolve(root,'data','geo');if(existsSync(join(geo,'manifest.json'))){mkdirSync(join(server,'data'),{recursive:true});cpSync(geo,join(server,'data','geo'),{recursive:true});}
 const secondary=resolve(root,'data','geo-secondary');if(existsSync(join(secondary,'manifest.json'))){mkdirSync(join(server,'data'),{recursive:true});cpSync(secondary,join(server,'data','geo-secondary'),{recursive:true});}
 writeFileSync(join(server,'index.mjs'),launcher);
 for(const path of ['index.mjs','server.js','.next/static','public/datakip-release.json','public/kenya-geography.json','public/js/script.js']){
  if(!existsSync(join(server,path)))throw new Error('Missing packaged artifact: '+path);
 }
 return join(server,'index.mjs');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 console.log('HCode startup entry: '+packageHCode());
}
