'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process');
const lib=require('./lib.cjs'),{createServer}=require('./server.cjs'),now=require('../content/now-data.js');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT1sAAAAASUVORK5CYII=','base64');
const clone=v=>JSON.parse(JSON.stringify(v)),request=state=>({revision:state.revision,data:clone(state.data),deleted:[]});
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'portfolio-fixture-'));for(const p of [...Object.values(lib.FILES),'index.html','music.html','content/now-data.js','content/rich-content.js','_content-manager/index.html','_content-manager/app.js','_content-manager/styles.css']){const out=path.join(dir,p);fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(path.join(root,p),out);}t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
function stage(t,dir){const s=new lib.Staging(dir);t.after(()=>s.cleanup());return s;}
test('existing data and all referenced asset paths validate without rewriting authored content',t=>{
 const state=lib.readState(root);assert.doesNotThrow(()=>lib.validate(state.data));
 const git=cp.execFileSync('git',['ls-tree','-r','--name-only','HEAD'],{cwd:root,encoding:'utf8'});const paths=new Set(git.trim().split('\n'));
 for(const ref of lib.mediaRefs(state.data))assert.ok(paths.has(ref),ref);
 const dir=fixture(t),s=stage(t,dir),before=lib.readState(dir);const originals=Object.values(lib.FILES).map(p=>fs.readFileSync(path.join(dir,p),'utf8'));const result=lib.save(dir,request(before),s);
 assert.deepEqual(result.changed,[]);assert.deepEqual(Object.values(lib.FILES).map(p=>fs.readFileSync(path.join(dir,p),'utf8')),originals);
 assert.equal(state.data.curation.length,15);assert.equal(state.data.event.length,8);assert.equal(state.data.design.length,6);assert.equal(state.data.writing.length,5);
});
test('project edit, stable slug, ordered tags/gallery, unknown fields, and other source files preserved',t=>{
 const dir=fixture(t),s=stage(t,dir),before=lib.readState(dir),req=request(before),p=req.data.curation[0];p.description+=' revised';p.tags=[...p.tags].reverse();p.gallery.reverse();p.futureField={x:['retain']};const result=lib.save(dir,req,s);assert.deepEqual(result.changed,['curation']);assert.equal(result.state.data.curation[0].slug,before.data.curation[0].slug);assert.deepEqual(result.state.data.curation[0],p);
 for(const k of Object.keys(lib.FILES).filter(k=>k!=='curation'))assert.deepEqual(result.state.data[k],before.data[k]);
 const bad=request(result.state);bad.data.curation[0].slug='different';assert.throws(()=>lib.plan(dir,bad,s),/slug is locked/);
 assert.throws(()=>lib.save(dir,req,s),/changed on disk/);
});
test('unsafe markup, URL, media paths and unknown routes rejected; staged uploads and rollback',t=>{
 const dir=fixture(t),s=stage(t,dir),before=lib.readState(dir),req=request(before);let p=req.data.design[0];
 p.introduction='<img src=x onerror=alert(1)>';assert.throws(()=>lib.plan(dir,req,s),/unsafe/);
 p.introduction='<strong>Safe text</strong>';p.url='javascript:alert(1)';assert.throws(()=>lib.plan(dir,req,s),/invalid link/);
 p.url='https://example.com';p.image='images/../private.png';assert.throws(()=>lib.plan(dir,req,s),/Unsafe path/);
 p.image=before.data.design[0].image;
 assert.throws(()=>s.add({key:'design',slug:'safe',slot:'gallery',name:'../bad.png',bytes:png}),/filename/);
 assert.throws(()=>s.add({key:'design',slug:'safe',slot:'gallery',name:'bad.png',bytes:Buffer.from('<script>')}),/bytes/);
 const upload=s.add({key:'design',slug:p.slug,slot:'gallery',name:'photo.png',bytes:png});
 p.gallery.push({image:upload.path,imageAlt:'Artwork',photoCredit:''});
 assert.throws(()=>lib.save(dir,req,s,{beforeWrite:relative=>{if(relative===lib.FILES.design)throw Error('simulated failure');}}),/simulated/);
 assert.equal(lib.readState(dir).revision,before.revision);assert.equal(fs.existsSync(path.join(dir,upload.path)),false);assert.ok(s.files.has(upload.path));
 const saved=lib.save(dir,req,s);assert.deepEqual(saved.uploaded,[upload.path]);assert.ok(fs.existsSync(path.join(dir,upload.path)));
});
test('automatic homepage keeps initial recent entries, expires them and uses truthful fallback',()=>{
 const {data}=lib.readState(root),d=new Date('2026-12-28T00:00:00Z'),projects=[...data.curation,...data.event,...data.design];
 const selected=now.select(data.now,data.music.shows,projects,d).items;assert.deepEqual(selected.slice(0,data.now.nowItems.length),data.now.nowItems);assert.ok(selected.length<=3);
 const old=now.select(data.now,data.music.shows,projects,new Date('2027-06-01T00:00:00Z'));assert.equal(old.heading,'Recent work');assert.ok(old.items.length);assert.ok(old.items.every(i=>i.date));
 const pinned=clone(data.now);pinned.nowItems[0].pinned=true;assert.equal(now.select(pinned,[],projects,new Date('2030-01-01')).items[0].url,pinned.nowItems[0].url);
 const evergreen={...data.now,nowItems:[],evergreenItems:[{title:'Selected work',url:'#curation',date:'Explore',tag:'Curation'}]};assert.deepEqual(now.select(evergreen,[],projects,new Date('2030-01-01')).items,evergreen.evergreenItems);
 const manual={...data.now,nowMode:'manual'};assert.deepEqual(now.select(manual,[],projects,new Date('2030-01-01')).items,manual.nowItems);
 assert.equal(now.day('Feb 30, 2026'),null);assert.equal(now.day('October 23–24, 2026'),Date.UTC(2026,9,24));
});
test('local HTTP entry point, preview isolation, host/origin/CSRF, and media upload',async t=>{
 const dir=fixture(t),{server}=createServer(dir,{port:0});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 const port=server.address().port,base='http://127.0.0.1:'+port;
 const get=async(route,opts={})=>fetch(base+route,opts);
 assert.equal((await get('/')).status,200);assert.match(await (await get('/')).text(),/Portfolio Content Manager/);
 assert.equal((await get('/_content-manager/lib.cjs')).status,404);assert.equal((await get('/preview/_content-manager/lib.cjs')).status,404);
 assert.equal((await get('/preview/index.html')).status,200);assert.equal((await get('/preview/content/event%20production.json')).status,200);
 const boot=await (await get('/api/bootstrap')).json(),req=request(boot);
 const headers={'Origin':base,'X-Portfolio-CSRF':boot.token,'Content-Type':'application/json'};
 assert.equal((await get('/api/save',{method:'POST',headers:{...headers,Origin:'https://evil.example'},body:JSON.stringify(req)})).status,403);
 assert.equal((await get('/api/save',{method:'POST',headers:{...headers,'X-Portfolio-CSRF':'bad'},body:JSON.stringify(req)})).status,403);
 const spoof=await new Promise(resolve=>{const q=http.request({hostname:'127.0.0.1',port,path:'/',headers:{Host:'evil.example'}},r=>{r.resume();resolve(r.statusCode)});q.end();});assert.equal(spoof,403);
 const upload=await (await get('/api/upload?key=design&slug='+req.data.design[0].slug+'&slot=gallery&name=photo.png',{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:png})).json();
 req.data.design[0].gallery.push({image:upload.path,imageAlt:'Test',photoCredit:''});req.data.home.name='Preview test';
 assert.equal((await get('/api/preview',{method:'POST',headers,body:JSON.stringify(req)})).status,200);
 assert.equal((await (await get('/preview/content/home-bio.json')).json()).name,'Preview test');assert.equal(lib.readState(dir).data.home.name,boot.data.home.name);
 assert.equal((await get('/preview/'+upload.path)).status,200);
 assert.equal((await get('/api/save',{method:'POST',headers,body:JSON.stringify(req)})).status,200);assert.equal(lib.readState(dir).data.home.name,'Preview test');
});
test('public index remains the same hash-route entry with eight source JSON files',()=>{
 const html=read('index.html');assert.match(html,/function targetFromHash\(/);for(const relative of Object.values(lib.FILES))assert.ok(html.includes(path.basename(relative)),relative);
 assert.match(html,/PortfolioNow\.select\(upTo,shows,projects\)/);
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(!m[0].includes(' src='))assert.doesNotThrow(()=>new Function(m[1]));
 assert.doesNotThrow(()=>new Function(read('_content-manager/app.js')));
});

test('writing platforms are optional plain text and retain existing credits and URLs',t=>{
 const {data}=lib.readState(root);assert.deepEqual(data.writing.map(x=>x.platform),['UAAD','Metalabel','Metalabel','Metalabel','UAAD']);
 const dir=fixture(t),s=stage(t,dir),before=lib.readState(dir),req=request(before);
 delete req.data.writing[0].platform;req.data.writing[1].platform='Another Platform';
 const result=lib.save(dir,req,s);assert.equal(result.state.data.writing[0].platform,undefined);assert.equal(result.state.data.writing[1].credit,before.data.writing[1].credit);assert.equal(result.state.data.writing[1].url,before.data.writing[1].url);
 const bad=request(result.state);bad.data.writing[0].platform='<b>Not plain text</b>';assert.throws(()=>lib.plan(dir,bad,s),/plain text/);
});

test('legacy tags remain intact until deliberately edited; explicit empty and replacement tags save without fallback',t=>{
 const rootState=lib.readState(root),legacy=rootState.data.curation.find(p=>p.slug==='worlds-adrift');assert.equal(legacy.tag,'Performance');assert.equal(legacy.tags,undefined);
 const dir=fixture(t),s=stage(t,dir),before=lib.readState(dir),req=request(before);
 const draft=req.data.curation.find(p=>p.slug===legacy.slug);draft.tags=[];delete draft.tag;
 const cleared=lib.save(dir,req,s);const saved=cleared.state.data.curation.find(p=>p.slug===legacy.slug);assert.deepEqual(saved.tags,[]);assert.equal(saved.tag,undefined);
 const replacement=request(cleared.state),changed=replacement.data.curation.find(p=>p.slug===legacy.slug);changed.tags=['New Tag'];const result=lib.save(dir,replacement,s);assert.deepEqual(result.state.data.curation.find(p=>p.slug===legacy.slug).tags,['New Tag']);
 const fallback=now.select({...before.data.now,nowItems:[],evergreenItems:[]},[],[{...legacy,tags:['New Tag'],tag:'Stale'}],new Date('2035-01-01'));assert.equal(fallback.items[0].tag,'New Tag');
 const source=read('_content-manager/app.js');assert.doesNotMatch(source,/Primary \/ legacy tag/);assert.match(source,/const tags=selectedTags\(record\)/);
});

test('structured project body preserves legacy descriptions, supports inline media staging and roundtrips rich text',t=>{
 const rich=require('../content/rich-content.js'),dir=fixture(t),s=stage(t,dir),before=lib.readState(dir),req=request(before),p=req.data.curation[0],old=p.introduction;
 assert.deepEqual(rich.legacyBlocks(p),[{type:'paragraph',html:old||p.description}]);assert.equal(p.body,undefined);
 const photo=s.add({key:'curation',slug:p.slug,slot:'body',name:'photo.png',bytes:png});
 p.body=[{type:'heading1',text:'Heading 1'},{type:'heading2',text:'Heading 2'},{type:'paragraph',runs:[{text:'Safe < text',bold:true},{text:' link',link:'https://example.com'}]},{type:'quote',text:'Quote'},{type:'image',src:photo.path,caption:'Image caption'},{type:'video',src:'images/adrift/gallery/012.mp4',caption:'Video caption'}];
 const saved=lib.save(dir,req,s),updated=saved.state.data.curation[0];assert.deepEqual(updated.body,p.body);assert.equal(updated.introduction,old);assert.ok(fs.existsSync(path.join(dir,photo.path)));assert.deepEqual(rich.legacyBlocks({...updated,body:[]}),[]);
 const invalid=request(saved.state);invalid.data.curation[0].body[2].runs[1].link='javascript:alert(1)';assert.throws(()=>lib.plan(dir,invalid,s),/invalid link/);
 const invalidMedia=request(saved.state);invalidMedia.data.curation[0].body[4].src='images/../private.png';assert.throws(()=>lib.plan(dir,invalidMedia,s),/Unsafe path/);
});
