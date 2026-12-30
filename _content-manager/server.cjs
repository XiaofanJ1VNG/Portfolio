'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {FILES,MAX_MEDIA,safePath,readState,Staging,plan,save}=require('./lib.cjs');
const PORT=8766,HOST='127.0.0.1';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.gif':'image/gif','.webp':'image/webp','.avif':'image/avif','.mp4':'video/mp4','.m4v':'video/mp4','.mov':'video/quicktime','.webm':'video/webm','.mp3':'audio/mpeg','.m4a':'audio/mp4','.wav':'audio/wav','.ogg':'audio/ogg'};
const CSP="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: data:; media-src 'self' https: http:; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'";
function reply(res,status,value){const bytes=Buffer.from(JSON.stringify(value));res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Length':bytes.length});res.end(bytes);}
function file(req,res,filename,type,admin=false){
 const stat=fs.statSync(filename);if(!stat.isFile())throw Error('Not found');
 const headers={'Content-Type':mime[type]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
 if(admin)headers['Content-Security-Policy']=CSP;
 let start=0,end=stat.size-1,status=200;
 if(req.headers.range){
   const match=String(req.headers.range).match(/^bytes=(\d*)-(\d*)$/);if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}
   if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(Number(match[2]),end);}else start=Math.max(0,stat.size-Number(match[2]));
   if(start>end||start>=stat.size){res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;
 }
 headers['Content-Length']=Math.max(0,end-start+1);res.writeHead(status,headers);if(req.method==='HEAD'||stat.size===0)return res.end();fs.createReadStream(filename,{start,end}).on('error',()=>res.destroy()).pipe(res);
}
async function body(req,limit){let length=0,chunks=[];for await(const part of req){length+=part.length;if(length>limit)throw Error('Request too large');chunks.push(part);}return Buffer.concat(chunks);}
function safeDecode(raw){if(!raw.startsWith('/')||/%(?:2e|2f|5c|00)/i.test(raw)||raw.includes('\\'))throw Error('Unsafe path');const decoded=decodeURIComponent(raw);if(decoded.split('/').some(x=>x==='.'||x==='..'||x.startsWith('.')))throw Error('Unsafe path');return decoded;}
function createServer(root,{port=PORT}={}){
 const token=crypto.randomBytes(32).toString('hex'),stage=new Staging(root);let preview=null;
 const server=http.createServer(async(req,res)=>{
  try{
   const origin='http://'+HOST+':'+server.address().port;
   if(req.headers.host!==HOST+':'+server.address().port){return reply(res,403,{error:'Invalid host'});}
   const raw=req.url.split('?')[0],route=safeDecode(raw),url=new URL(req.url,origin);
   if(req.method==='POST'){
     if(req.headers.origin!==origin||req.headers['x-portfolio-csrf']!==token||(req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site'])))return reply(res,403,{error:'Invalid origin or session'});
     if(route==='/api/upload'){
       if(req.headers['content-type']!=='application/octet-stream')return reply(res,400,{error:'Expected binary upload'});
       const bytes=await body(req,MAX_MEDIA+1),p=url.searchParams;return reply(res,200,stage.add({key:p.get('key'),slug:p.get('slug'),slot:p.get('slot'),name:p.get('name'),bytes}));
     }
     if(!['/api/save','/api/preview','/api/reset'].includes(route))return reply(res,404,{error:'Unknown operation'});
     if(req.headers['content-type']!=='application/json')return reply(res,400,{error:'Expected JSON'});
     const request=JSON.parse((await body(req,20*1024*1024)).toString('utf8'));
     if(route==='/api/reset'){preview=null;return reply(res,200,{ok:true});}
     if(route==='/api/preview'){preview=plan(root,request,stage).data;return reply(res,200,{ok:true});}
     const result=save(root,request,stage);preview=null;return reply(res,200,result);
   }
   if(!['GET','HEAD'].includes(req.method))return reply(res,405,{error:'Method not allowed'});
   if(route==='/api/bootstrap')return reply(res,200,{...readState(root),token,maxMediaBytes:MAX_MEDIA});
   if(route==='/role-data.js')return file(req,res,safePath(root,'content/role-data.js'),'.js',true);
   if(route==='/now-data.js')return file(req,res,safePath(root,'content/now-data.js'),'.js',true);
   if(route==='/rich-content.js')return file(req,res,safePath(root,'content/rich-content.js'),'.js',true);
   const admin={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css'};
   if(admin[route])return file(req,res,safePath(root,'_content-manager/'+admin[route]),path.extname(admin[route]),true);
   if(!route.startsWith('/preview/'))return reply(res,404,{error:'Not found'});
   const relative=route.slice('/preview/'.length)||'index.html';
   const key=Object.keys(FILES).find(k=>FILES[k]===relative);
   if(key&&preview)return reply(res,200,preview[key]);
   if(!key&&!['index.html','music.html','content/now-data.js','content/role-data.js','content/rich-content.js','amy-music-preview.mp3','amy-portrait.png','amy-portrait-bw.png'].includes(relative)&&!relative.startsWith('images/'))return reply(res,404,{error:'Not a public portfolio file'});
   const staged=stage.files.get(relative);if(staged)return file(req,res,staged,path.extname(relative).toLowerCase());
   const filename=safePath(root,relative);if(!fs.existsSync(filename))return reply(res,404,{error:'Not found'});return file(req,res,filename,path.extname(relative).toLowerCase());
  }catch(error){if(!res.headersSent)reply(res,400,{error:error.message||'Request failed'});else res.destroy();}
 });
 server.on('close',()=>stage.cleanup());return {server,host:HOST,port,token,stage};
}
if(require.main===module){
 const root=path.resolve(__dirname,'..'),{server}=createServer(root);
 server.listen(PORT,HOST,()=>{const url='http://'+HOST+':'+PORT+'/';console.log('Portfolio Content Manager: '+url);if(process.argv.includes('--open')){const cmd=process.platform==='darwin'?'open':process.platform==='win32'?'explorer':'xdg-open';const child=spawn(cmd,[url],{detached:true,stdio:'ignore'});child.on('error',()=>{});child.unref();}});
 server.on('error',e=>{console.error(e.message);process.exitCode=1;});
}
module.exports={createServer};
