import {readFile,mkdir,writeFile,rm,stat} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const base=resolve(dirname(fileURLToPath(import.meta.url)),'..');
if(process.argv.length!==3)throw new Error('Gebruik: node make-preview-bundle.mjs NIEUWE_DOELMAP');
const dest=resolve(process.argv[2]);
const core='browser-lab/node_modules/tesseract.js-core';
const allowed=[
 'capture-session.mjs','front-label.mjs','product-route.mjs',
 ...['index.html','app.mjs','scan.css','approved.json','catalogue.mjs'].map(x=>'camera-preview/'+x),
 'browser-lab/barcode-local.mjs',
 'browser-lab/models/nld.traineddata.gz',
 ...['tesseract.min.js','worker.min.js'].map(x=>'browser-lab/node_modules/tesseract.js/dist/'+x),
 ...['tesseract-core-lstm','tesseract-core-simd-lstm']
  .flatMap(x=>[core+'/'+x+'.wasm.js',core+'/'+x+'.wasm'])
];
const sum=b=>createHash('sha256').update(b).digest('hex');
const sizes=[];
for(const rel of allowed){
 const file=join(base,rel);
 const s=await stat(file);
 if(!s.isFile()||!s.size||s.size>15_000_000)throw Error('Ongeldig proefbestand: '+rel);
 const data=await readFile(file);
 sizes.push({path:rel,bytes:data.length,sha256:sum(data)});
}
const ocr=sizes.find(x=>x.path.endsWith('nld.traineddata.gz'));
if(ocr.sha256!=='a2d904b6ddc4feb0d31ecfcd7361a554102e7aa2e278c54f4fc029e0d0815571')
 throw Error('Niet de vastgelegde Nederlandse OCR-versie');
const catalogue=await import(new URL('./catalogue.mjs',import.meta.url));
const approved=JSON.parse(await readFile(join(base,'camera-preview/approved.json'),'utf8'));
if(!Array.isArray(catalogue.catalogue)||catalogue.catalogue.length!==0||
   !Array.isArray(approved.active)||approved.active.length!==0)
 throw Error('De technische proefbundel mag geen productantwoorden bevatten');
const packageSet=[
 ['tesseract.js','6.0.1'],['tesseract.js-core','6.0.0'],['@zxing/library','0.21.3']
];
const licences=[];
for(const [name,version] of packageSet){
 const root=join(base,'browser-lab/node_modules',name);
 const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
 if(pkg.name!==name||pkg.version!==version)throw Error('Onverwachte runtimeversie: '+name);
 let lic;
 for(const f of ['LICENSE','LICENSE.md','LICENSE.txt']){
   try{lic=await readFile(join(root,f));break;}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 if(!lic?.length)throw Error('Licentie ontbreekt: '+name);
 licences.push({name,version,path:'licenses/'+name.replace(/[^\w.-]/g,'-')+'.txt',lic});
}
await mkdir(dest,{recursive:false});
try{
 for(const entry of sizes){
   const output=join(dest,entry.path);
   await mkdir(dirname(output),{recursive:true});
   const data=await readFile(join(base,entry.path));
   if(sum(data)!==entry.sha256)throw Error('Proefbestand gewijzigd tijdens build: '+entry.path);
   await writeFile(output,data,{flag:'wx'});
 }
 for(const x of licences) {
   const output=join(dest,x.path);
   await mkdir(dirname(output),{recursive:true});
   await writeFile(output,x.lic,{flag:'wx'});
   sizes.push({path:x.path,bytes:x.lic.length,sha256:sum(x.lic)});
 }
 await writeFile(join(dest,'preview-files.json'),JSON.stringify({
  purpose:'Besloten technische proef zonder productantwoorden',
  entry:'camera-preview/index.html',
  files:sizes
 },null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({files:sizes.length,bytes:sizes.reduce((a,x)=>a+x.bytes,0),entry:'camera-preview/index.html'}));
}catch(e){
 await rm(dest,{recursive:true,force:true});
 throw e;
}
