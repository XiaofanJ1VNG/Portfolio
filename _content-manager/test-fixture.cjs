'use strict';
// Deterministic synthetic content for behavior tests. Never writes to the real repository.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{FILES}=require('./lib.cjs');
const ROOT=path.resolve(__dirname,'..');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT1sAAAAASUVORK5CYII=','base64');
const VIDEO='images/fixture/video.mp4';
function project(slug,title,category,extra={}){
 return {slug,title,category,year:'2026',date:'Dec 10, 2026',description:'Short fixture copy',introduction:'Legacy fixture copy<br>Next line',role:'Fixture role',url:'https://example.test/project',image:'images/fixture/cover.png',imageAlt:'Fixture cover',photoCredit:'Fixture credit',gallery:[{image:'images/fixture/cover.png',imageAlt:'Fixture image'},{video:VIDEO,imageAlt:'Fixture video'}],program:['Fixture program'],participants:[{heading:'Artists',names:'Fixture Artist'}],...(category==='design'?{client:'Fixture client'}:{venue:'Fixture venue'}),...extra};
}
function makeData(){
 return {
   curation:[project('fixture-rich-project','Fixture rich project','curation',{tags:['Exhibition','Talk']}),project('fixture-legacy-project','Fixture legacy project','curation',{tag:'Performance'})],
   event:[project('fixture-event','Fixture event','event',{tags:['Community']})],
   design:[project('fixture-design','Fixture design','design',{tags:['Brand']})],
   writing:[{year:'2026',title:'Fixture essay',description:'Fixture description',credit:'Writer',platform:'Fixture Publisher',url:'https://example.test/essay'},{year:'2025',title:'Fixture publication',description:'Fixture publication description',credit:'Editor & Designer',platform:'Fixture Press',url:'https://example.test/publication'}],
   music:{bio:'Fixture music',soundCloudUrl:'https://example.test/music',audioFile:'',shows:[{date:'Dec 18, 2026',title:'Fixture show',url:'https://example.test/show',status:'Upcoming'},{date:'Oct 4, 2026',title:'Fixture older show',url:'https://example.test/older',status:'Past'}]},
   cv:{introduction:'Fixture CV',sections:[{title:'Experience',items:[{date:'2026',title:'Fixture role',role:'Fixture description',place:'Fixture city'}]}]},
   home:{name:'Fixture Name',foregroundHeading:'Practice',roles:['Curator','Event Producer','Visual, Brand & Product Designer','Musician'],throughlineHeading:'Throughline',throughline:'Fixture throughline',bioHeading:'Bio',bio:'<p>Fixture bio</p>',portraitRed:'images/fixture/cover.png',portraitNeutral:'images/fixture/cover.png',portraitAlt:'Fixture portrait'},
   now:{currentlyHeading:'Currently',positions:[{before:'At ',name:'Fixture Org',url:'https://example.test/org'}],nowHeading:'What I’m up to now',nowItems:[{date:'Dec 01, 2026',title:'Fixture event',url:'https://example.test/event',tag:'Performance'},{date:'Dec 18, 2026',title:'Fixture show',url:'https://example.test/show',tag:'Performance'}],contact:{instagram:'https://example.test/instagram',email:'mailto:fixture@example.test',linkedin:'https://example.test/linkedin'},nowMode:'auto',fallbackHeading:'Recent work',evergreenItems:[]}
 };
}
function createFixture({authored=false}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'portfolio-fixture-'));
 const write=(p,bytes)=>{const dest=path.join(dir,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);};
 try{
  for(const p of ['index.html','music.html','content/now-data.js','content/role-data.js','content/rich-content.js','_content-manager/index.html','_content-manager/app.js','_content-manager/styles.css'])write(p,fs.readFileSync(path.join(ROOT,p)));
  if(authored){for(const p of Object.values(FILES))write(p,fs.readFileSync(path.join(ROOT,p)));}
  else{const data=makeData();for(const [k,p]of Object.entries(FILES))write(p,JSON.stringify(data[k],null,2)+'\n');write('images/fixture/cover.png',png);write(VIDEO,Buffer.from([0,0,0,12,102,116,121,112,105,115,111,109]));}
  return dir;
 }catch(e){fs.rmSync(dir,{force:true,recursive:true});throw e;}
}
module.exports={createFixture,makeData,png,VIDEO};
