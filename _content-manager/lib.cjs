'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const FILES={curation:'content/curation.json',event:'content/event production.json',design:'content/design.json',writing:'content/writing.json',music:'content/music.json',cv:'content/cv.json',home:'content/home-bio.json',now:'content/up-to.json'};
const PROJECTS=['curation','event','design'],ARRAYS=[...PROJECTS,'writing'],MAX_MEDIA=95*1024*1024;
const clone=v=>JSON.parse(JSON.stringify(v)),pretty=v=>JSON.stringify(v,null,2)+'\n',own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
const slugOK=v=>typeof v==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
function safeRelative(relative){if(typeof relative!=='string'||!relative||relative.startsWith('/')||/%2e|%2f|%5c/i.test(relative)||/[\\\x00-\x1f]/.test(relative)||relative.split('/').some(p=>!p||p==='.'||p==='..'||p.startsWith('.')))throw Error('Unsafe path');return relative;}
function safePath(root,relative){safeRelative(relative);const base=fs.realpathSync(root);let result=base;for(const item of relative.split('/')){result=path.join(result,item);try{if(fs.lstatSync(result).isSymbolicLink())throw Error('Symbolic links are forbidden');}catch(e){if(e.code!=='ENOENT')throw e;}}if(!result.startsWith(base+path.sep))throw Error('Unsafe path');return result;}
function readState(root){const data={},digest=crypto.createHash('sha256');for(const [key,relative]of Object.entries(FILES)){const bytes=fs.readFileSync(safePath(root,relative),'utf8');digest.update(relative+'\0'+bytes+'\0');data[key]=JSON.parse(bytes);}return {data,revision:digest.digest('hex')};}
const markup=/^<\/?(?:p|br|strong|b|em|i|u|s|ul|ol|li|blockquote|h2|h3)\s*\/?>$/i;
function checkString(value,label){if(typeof value!=='string')return;for(const m of value.matchAll(/<[^>]*>|</g)){if(!markup.test(m[0]))throw Error(label+': unsafe or unsupported HTML. Use the formatting toolbar.');}}
function walkStrings(value,label){if(typeof value==='string')checkString(value,label);else if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))if(k!=='body')walkStrings(v,label+'.'+k);}
function safeURL(v,{allowEmpty=true}={}){
 if(v==null||v==='')return allowEmpty;
 if(typeof v!=='string'||/["<>\x00-\x1f]/.test(v))return false;
 if(/^#(?:project\/[a-z0-9-]+|home|curation|event|design|music|writing|cv)(?:\/[^<>"]*)?$/.test(v))return true;
 try{return ['http:','https:','mailto:'].includes(new URL(v).protocol);}catch{return false;}
}
function checkURL(value,label,opts){if(!safeURL(value,opts))throw Error(label+': invalid link; use HTTP(S), mailto or a portfolio hash link.');}
const MEDIA_EXT=new Set(['jpg','jpeg','png','gif','webp','avif','mp4','mov','m4v','webm','mp3','wav','m4a','ogg']);
function assetPath(value,label){
 if(value==null||value==='')return;
 if(typeof value!=='string'||/["<>\x00-\x1f]/.test(value))throw Error(label+': invalid media path');
 if(/^https?:\/\//i.test(value)){checkURL(value,label);return;}
 safeRelative(value);if(!value.startsWith('images/')&&!/^amy-(?:portrait[^/]*|music-preview)\.[a-z0-9]+$/i.test(value))throw Error(label+': media must be in images/ or an existing portfolio root asset');
 if(!MEDIA_EXT.has(value.toLowerCase().split('.').pop()))throw Error(label+': unsupported media extension');
}
function attr(v,label){if(v!=null&&(typeof v!=='string'||/["<>\x00-\x1f]/.test(v)))throw Error(label+': invalid alt text');}
function array(v,label){if(!Array.isArray(v))throw Error(label+': expected an array');return v;}
function object(v,label){if(!v||typeof v!=='object'||Array.isArray(v))throw Error(label+': expected an object');return v;}
function required(v,label){if(typeof v!=='string'||!v.trim())throw Error(label+': required');}
function richRuns(runs,label){if(runs===undefined)return;for(const run of array(runs,label+' runs')){object(run,label+' run');if(typeof run.text!=='string')throw Error(label+': rich text must be text');if(run.link!==undefined)checkURL(run.link,label+' link',{allowEmpty:false});}}
function validateBody(body,label){
 if(body===undefined)return;
 for(const block of array(body,label+' body')){
   object(block,label+' block');required(block.type,label+' block type');
   richRuns(block.runs,label);
   if(block.text!==undefined&&typeof block.text!=='string')throw Error(label+': body text must be text');
   if(block.html!==undefined){if(typeof block.html!=='string')throw Error(label+': invalid legacy HTML');checkString(block.html,label);}
   if(block.type==='list'){for(const item of array(block.items,label+' list')){if(Array.isArray(item))richRuns(item,label);else if(typeof item!=='string')throw Error(label+': invalid list item');}}
   if(block.type==='image'||block.type==='video'){
      assetPath(block.src,label+' inline media');assetPath(block.poster,label+' poster');checkURL(block.url,label+' video link');
      for(const key of ['caption','alt'])if(block[key]!==undefined&&typeof block[key]!=='string')throw Error(label+': invalid '+key);
      if(block.type==='image'&&!block.src)throw Error(label+': inline image requires a path or URL');
      if(block.type==='video'&&!block.src&&!block.url)throw Error(label+': inline video requires a path or URL');
   }
 }
}
function validate(data){
 object(data,'Content');const slugs=new Set();
 for(const key of Object.keys(FILES)){if(!own(data,key))throw Error(key+': missing data file');walkStrings(data[key],key);}
 for(const category of PROJECTS)for(const p of array(data[category],category)){
   object(p,category);if(!slugOK(p.slug)||slugs.has(p.slug))throw Error('Invalid/duplicate project slug: '+p.slug);slugs.add(p.slug);
   if(p.category!==category)throw Error(p.slug+': category must match its content file');
   required(p.title,p.slug+' title');required(p.year,p.slug+' year');if(p.tags===undefined)required(p.tag,p.slug+' legacy tag');
   if(p.tags!==undefined&&array(p.tags,p.slug+' tags').some(t=>typeof t!=='string'||!t.trim()))throw Error(p.slug+': invalid tags');
   validateBody(p.body,p.slug);checkURL(p.url,p.slug+' URL');assetPath(p.image,p.slug+' cover');attr(p.imageAlt,p.slug+' alt text');
   if(p.gallery!==undefined)for(const item of array(p.gallery,p.slug+' gallery')){object(item,'Gallery item');if(!item.image&&!item.video)throw Error(p.slug+': gallery item needs image or video');assetPath(item.image,'Gallery image');assetPath(item.video,'Gallery video');assetPath(item.poster,'Video poster');attr(item.imageAlt,'Gallery alt text');}
   if(p.program!==undefined&&array(p.program,'Program').some(x=>typeof x!=='string'))throw Error(p.slug+': invalid program entry');
   if(p.participants!==undefined)for(const group of array(p.participants,'Participant groups')){object(group,'Participant group');required(group.heading,'Participant heading');if(typeof group.names!=='string')throw Error('Participant names must be text');}
 }
 for(const item of array(data.writing,'Writing')){required(item.title,'Writing title');required(item.year,'Writing year');if(item.platform!==undefined&&(typeof item.platform!=='string'||/[<>]/.test(item.platform)))throw Error('Writing platform must be plain text');checkURL(item.url,'Writing URL',{allowEmpty:false});}
 const music=object(data.music,'Music');checkURL(music.soundCloudUrl,'SoundCloud');assetPath(music.audioFile,'Music audio');for(const item of array(music.shows,'Shows')){required(item.title,'Show title');checkURL(item.url,'Show URL');if(!['Past','Upcoming'].includes(item.status))throw Error('Show status must be Past or Upcoming');}
 const cv=object(data.cv,'CV');for(const section of array(cv.sections,'CV sections')){required(section.title,'CV section title');for(const item of array(section.items,'CV items'))required(item.title,'CV item title');}
 const home=object(data.home,'Home');required(home.name,'Name');array(home.roles,'Roles');if(home.offerSummary!==undefined&&(typeof home.offerSummary!=='string'||/[<>]/.test(home.offerSummary)))throw Error('Default offering description must be plain text');if(home.roleOfferings!==undefined){const ids=new Set();for(const item of array(home.roleOfferings,'Role offerings')){object(item,'Role offering');if(typeof item.id!=='string'||!item.id||ids.has(item.id))throw Error('Role offering IDs must be unique');ids.add(item.id);required(item.title,'Role title');if(!['list','prose'].includes(item.format)||typeof item.content!=='string')throw Error('Invalid role offering format or content');}}assetPath(home.portraitRed,'Red portrait');assetPath(home.portraitNeutral,'Neutral portrait');attr(home.portraitAlt,'Portrait alt text');
 const now=object(data.now,'Up to Now');for(const item of array(now.positions,'Positions')){required(item.name,'Position name');checkURL(item.url,'Position link',{allowEmpty:false});}
 for(const key of ['nowItems','evergreenItems'])for(const item of array(now[key]||[],key)){required(item.title,'Homepage item title');checkURL(item.url,'Homepage item URL',{allowEmpty:false});}
 if(now.positioningText!==undefined&&(typeof now.positioningText!=='string'||/[<>]/.test(now.positioningText)))throw Error('Positioning description must be plain text');
 if(now.openToHeading!==undefined&&(typeof now.openToHeading!=='string'||/[<>]/.test(now.openToHeading)))throw Error('Open To heading must be plain text');
 if(now.opportunities!==undefined)for(const item of array(now.opportunities,'Opportunities')){object(item,'Opportunity');for(const key of ['title','description']){required(item[key],'Opportunity '+key);if(/[<>]/.test(item[key]))throw Error('Opportunity '+key+' must be plain text');}const links=item.links===undefined?[{label:item.cta,url:item.url}]:array(item.links,'Opportunity links');for(const link of links){object(link,'Opportunity link');required(link.label,'Opportunity CTA');if(/[<>]/.test(link.label))throw Error('Opportunity CTA must be plain text');checkURL(link.url,'Opportunity link',{allowEmpty:false});}}
 for(const [k,url]of Object.entries(object(now.contact,'Contact')))checkURL(url,k,{allowEmpty:false});
 return data;
}
function mediaRefs(data){const values=[];for(const key of PROJECTS)for(const p of data[key]){values.push(p.image);for(const item of p.gallery||[])values.push(item.image,item.video,item.poster);for(const block of p.body||[])if(['image','video'].includes(block.type))values.push(block.src,block.poster);}values.push(data.home.portraitRed,data.home.portraitNeutral,data.music.audioFile);return new Set(values.filter(v=>typeof v==='string'&&v&&!/^https?:/i.test(v)));}
function inspectSignature(buffer,ext){
 if(['jpg','jpeg'].includes(ext))return buffer[0]===255&&buffer[1]===216&&buffer[2]===255;
 if(ext==='png')return buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(ext==='gif')return ['GIF87a','GIF89a'].includes(buffer.subarray(0,6).toString());
 if(ext==='webp')return buffer.subarray(0,4).toString()==='RIFF'&&buffer.subarray(8,12).toString()==='WEBP';
 if(['avif','mp4','mov','m4v','m4a'].includes(ext))return buffer.subarray(4,8).toString()==='ftyp';
 if(['webm'].includes(ext))return buffer.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
 if(ext==='mp3')return buffer.subarray(0,3).toString()==='ID3'||buffer[0]===255&&(buffer[1]&0xe0)===0xe0;
 if(ext==='wav')return buffer.subarray(0,4).toString()==='RIFF'&&buffer.subarray(8,12).toString()==='WAVE';
 if(ext==='ogg')return buffer.subarray(0,4).toString()==='OggS';return false;
}
class Staging{
 constructor(root){this.root=root;this.dir=fs.mkdtempSync(path.join(os.tmpdir(),'portfolio-upload-'));this.files=new Map();}
 add({key,slug,slot,name,bytes}){
   if(![...PROJECTS,'home','music'].includes(key)||!slugOK(slug)||!['cover','gallery','body','portrait','audio','poster'].includes(slot))throw Error('Invalid upload destination');
   if(typeof name!=='string'||/[\\/\x00-\x1f]/.test(name)||name.startsWith('.'))throw Error('Invalid filename');
   if(!Buffer.isBuffer(bytes)||bytes.length>MAX_MEDIA||!bytes.length)throw Error('Media exceeds limit or is empty');
   const ext=name.split('.').pop().toLowerCase(),stem=name.slice(0,name.lastIndexOf('.')).normalize('NFKD').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,80)||'upload';
   if(!MEDIA_EXT.has(ext)||!inspectSignature(bytes,ext))throw Error('Invalid or unsupported media bytes');
   const type=['mp4','mov','m4v','webm'].includes(ext)?'video':['mp3','wav','m4a','ogg'].includes(ext)?'audio':'image';
   if(slot==='audio'?type!=='audio':['gallery','body'].includes(slot)?type==='audio':type!=='image')throw Error('Media type does not match the upload destination');
   const rel='images/portfolio-cms/'+key+'/'+slug+'/'+slot+'/'+stem+'-'+crypto.randomBytes(4).toString('hex')+'.'+ext;
   const tmp=path.join(this.dir,crypto.randomBytes(12).toString('hex'));fs.writeFileSync(tmp,bytes,{flag:'wx'});this.files.set(rel,tmp);
   return {path:rel,type};
 }
 cleanup(){fs.rmSync(this.dir,{recursive:true,force:true});this.files.clear();}
}
function plan(root,request,stage){
 const current=readState(root);if(request.revision!==current.revision)throw Error('Files changed on disk. Reload before saving; nothing was overwritten.');
 const data=validate(request.data),next=new Set(PROJECTS.flatMap(k=>data[k].map(p=>p.slug))),deleted=new Set(request.deleted||[]);
 for(const k of PROJECTS)for(const p of current.data[k])if(!next.has(p.slug)&&!deleted.has(p.slug))throw Error('Published project slug is locked: '+p.slug);
 for(const v of deleted)if(next.has(v)||!PROJECTS.some(k=>current.data[k].some(p=>p.slug===v)))throw Error('Invalid explicit removal: '+v);
 const prior=mediaRefs(current.data),newMedia=mediaRefs(data),uploads=[];
 for(const relative of newMedia){if(stage.files.has(relative))uploads.push(relative);else if(!prior.has(relative)&&!fs.existsSync(safePath(root,relative)))throw Error('New media file does not exist: '+relative);}
 const changes=Object.keys(FILES).filter(k=>JSON.stringify(data[k])!==JSON.stringify(current.data[k]));
 return {data,changes,uploads};
}
function atomic(destination,bytes){fs.mkdirSync(path.dirname(destination),{recursive:true});const tmp=destination+'.tmp-'+crypto.randomBytes(6).toString('hex');try{fs.writeFileSync(tmp,bytes,{flag:'wx'});fs.renameSync(tmp,destination);}finally{try{fs.unlinkSync(tmp);}catch{}}}
function save(root,request,stage,{beforeWrite=()=>{}}={}){
 const next=plan(root,request,stage),rollback=[];
 try{
   for(const rel of next.uploads){const dest=safePath(root,rel);if(fs.existsSync(dest))throw Error('Media conflict');beforeWrite(rel);atomic(dest,fs.readFileSync(stage.files.get(rel)));rollback.push(()=>fs.rmSync(dest,{force:true}));}
   for(const k of next.changes){const rel=FILES[k],dest=safePath(root,rel),old=fs.readFileSync(dest);beforeWrite(rel);atomic(dest,pretty(next.data[k]));rollback.push(()=>atomic(dest,old));}
   for(const rel of next.uploads){fs.rmSync(stage.files.get(rel),{force:true});stage.files.delete(rel);}
   return {state:readState(root),changed:next.changes,uploaded:next.uploads};
 }catch(e){for(const undo of rollback.reverse())try{undo();}catch{}throw e;}
}
module.exports={FILES,PROJECTS,ARRAYS,MAX_MEDIA,slugOK,safePath,safeRelative,readState,validate,mediaRefs,Staging,plan,save,clone};
