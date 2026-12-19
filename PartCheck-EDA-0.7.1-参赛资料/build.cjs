const fs=require('node:fs'),zip=new (require('jszip'))();
process.chdir(__dirname);
const {outputFiles}=require('esbuild').buildSync({entryPoints:['src/index.js'],bundle:true,write:false,platform:'browser',format:'iife',globalName:'edaEsbuildExportName'});
zip.file('dist/index.js',outputFiles[0].contents);
zip.file('extension.json',fs.readFileSync('extension.json'));
zip.file('iframe/index.html',fs.readFileSync('iframe/index.html','utf8').replace('/*REVIEW_CORE*/',()=>fs.readFileSync('src/review.js','utf8')));
zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}).then(bytes=>fs.writeFileSync('PartCheck.eext',bytes));
