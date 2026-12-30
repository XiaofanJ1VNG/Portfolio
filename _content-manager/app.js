(() => {
'use strict';
const $=id=>document.getElementById(id),clone=v=>JSON.parse(JSON.stringify(v));
const PROJECTS=['curation','event','design'],LABELS={curation:'Curation',event:'Event Production',design:'Design',writing:'Writing / Editing',music:'Music',cv:'CV',home:'Home / Bio',now:'What I Bring to a Project & Contact'};
const S={boot:null,data:null,panel:'curation',selected:null,dirty:false,busy:false,deleted:new Set(),locked:new WeakSet(),manualSlug:new WeakSet(),publishedRecords:new WeakSet(),drag:null};
const visibleURL=value=>{if(typeof value!=='string'||!value)return null;if(/^https?:\/\//i.test(value))return value;if(value.startsWith('images/')||/^amy-(portrait|music-preview)/.test(value))return '/preview/'+value.split('/').map(encodeURIComponent).join('/');return null;};
function node(tag,props={},children=[]){
  const element=document.createElement(tag);
  for(const [k,v] of Object.entries(props)){
    if(v===null||v===undefined)continue;
    if(k==='class')element.className=v;
    else if(k==='text')element.textContent=v;
    else if(k.startsWith('aria-')||k.startsWith('data-'))element.setAttribute(k,String(v));
    else element[k]=v;
  }
  for(const child of [children].flat(Infinity))if(child!==null&&child!==undefined)element.append(typeof child==='string'?document.createTextNode(child):child);
  return element;
}
function notice(text,kind=''){const n=$('notice');n.textContent=text;n.dataset.kind=kind;}
function button(label,action,kind='mini'){
  const b=node('button',{type:'button',class:kind,text:label});
  b.addEventListener('click',async()=>{try{await action();}catch(error){notice(error.message,'error');}});
  return b;
}
function isPublished(record=S.selected){return !!record&&S.publishedRecords.has(record);}
function setBusy(value){S.busy=value;$('save').disabled=value||!S.dirty;$('preview').disabled=value;$('home-preview').disabled=value;$('new').disabled=value||!PROJECTS.includes(S.panel);}
function dirty(){S.dirty=true;setBusy(S.busy);notice('Unsaved local edits. Save before publishing.');}
function put(obj,key,value,{omitEmpty=false}={}){if(omitEmpty&&value==='')delete obj[key];else obj[key]=value;dirty();}
function field(label,value,update,opts={}){
  let control=opts.multiline?node('textarea',{rows:opts.rows||3,value:value??''}):node('input',{type:opts.type||'text',value:value??''});
  if(opts.readOnly)control.readOnly=true;
  if(opts.placeholder)control.placeholder=opts.placeholder;
  if(opts.id)control.id=opts.id;
  if(opts.step)control.step=opts.step;
  if(opts.min!=null)control.min=opts.min;
  if(opts.max!=null)control.max=opts.max;
  if(update&&!opts.readOnly)control.addEventListener('input',()=>update(control.value,control));
  const wrapper=node('label',{class:'field'},[node('span',{text:label}),control,opts.hint?node('small',{text:opts.hint}):null]);
  return wrapper;
}
function prop(label,obj,key,opts={}){return field(label,obj[key],v=>put(obj,key,v,{omitEmpty:opts.omitEmpty}),opts);}
function choice(label,value,options,onChange,opts={}){
  const sel=node('select',{'aria-label':label});
  for(const x of options){const [v,t]=Array.isArray(x)?x:[x,x];sel.append(node('option',{value:v,text:t}));}
  if(![...sel.options].some(x=>x.value===String(value??'')))sel.append(node('option',{value:value??'',text:value??''}));
  sel.value=value??'';sel.disabled=!!opts.disabled;sel.addEventListener('change',()=>onChange(sel.value));
  return node('label',{class:'field'},[node('span',{text:label}),sel,opts.hint?node('small',{text:opts.hint}):null]);
}
function check(label,value,onChange){const box=node('input',{type:'checkbox',checked:!!value});box.addEventListener('change',()=>onChange(box.checked));return node('label',{class:'check'},[box,label]);}
const row=(...fields)=>node('div',{class:'field-row'},fields);
const group=(title,children,hint='')=>node('section',{class:'group'},[node('h3',{text:title}),hint?node('p',{class:'hint',text:hint}):null,children]);
const nested=(label,children,controls=[])=>node('div',{class:'nested'},[node('div',{class:'nested-head'},[node('strong',{text:label}),node('div',{class:'actions'},controls)]),children]);
function listField(label,obj,key,opts={}){
  const items=Array.isArray(obj[key])?obj[key]:[];
  const controls=items.map((value,index)=>{
    const input=node('input',{value,placeholder:label,'aria-label':label+' '+(index+1)});
    input.addEventListener('input',()=>{items[index]=input.value;dirty();});
    const wrapper=node('div',{class:'compact-list-row'},[input,node('div',{class:'actions'},itemControls(items,index,'entry'))]);
    return reorderDrag(wrapper,items,index);
  });
  const add=button('+ Add',()=>{if(!Array.isArray(obj[key]))obj[key]=items;items.push('');dirty();rerender();},'secondary');
  return node('div',{class:'compact-list'},[node('span',{class:'field-label',text:label}),opts.hint&&!/commas|line\./.test(opts.hint)?node('small',{class:'hint',text:opts.hint}):null,controls,add]);
}

function tagKey(value){return typeof value==='string'?value.trim().normalize('NFKC').toLocaleLowerCase('en-US'):'';}
function selectedTags(record){return Array.isArray(record.tags)?record.tags:(typeof record.tag==='string'&&record.tag.trim()?[record.tag]:[]);}
function knownTags(data){
  const result=new Map();
  for(const record of PROJECTS.flatMap(k=>data?.[k]||[]))
    for(const tag of selectedTags(record)){const key=tagKey(tag);if(key&&!result.has(key))result.set(key,tag);}
  return result;
}
function tagSuggestions(data,selected,query){
  const key=tagKey(query),used=new Set((selected||[]).map(tagKey));
  return [...knownTags(data)].filter(([k])=>!used.has(k)&&k.includes(key))
    .sort(([a,av],[b,bv])=>Number(b===key)-Number(a===key)||Number(b.startsWith(key))-Number(a.startsWith(key))||av.localeCompare(bv))
    .map(([,tag])=>tag);
}
function appendTag(tags,value,data){
  const cleaned=typeof value==='string'?value.trim():'',key=tagKey(cleaned);
  if(!key||tags.some(tag=>tagKey(tag)===key))return false;
  tags.push(knownTags(data).get(key)||cleaned);return true;
}
let tagFieldCounter=0;
function tagField(record){
  const tags=selectedTags(record);
  const id='tag-options-'+(++tagFieldCounter);
  const chips=node('div',{class:'tag-chips'});
  const input=node('input',{type:'text',class:'tag-input',placeholder:'Search or add tag…','aria-label':'Search or add category or tag','aria-autocomplete':'list','aria-expanded':'false','aria-controls':id,role:'combobox',autocomplete:'off'});
  const popup=node('div',{id,class:'tag-menu',role:'listbox',hidden:true,'aria-label':'Available tags'});
  const widget=node('div',{class:'tag-field'},[node('span',{class:'field-label',text:'Categories / tags'}),node('div',{class:'tag-box'},[chips,input]),popup]);
  let options=[],active=-1;
  function updateList(){record.tags=tags;delete record.tag;dirty();renderLibrary();}
  function refreshChips(focusIndex){
    chips.replaceChildren();
    tags.forEach((tag,index)=>{
      const remove=node('button',{type:'button',class:'tag-remove',title:'Remove '+tag,'aria-label':'Remove '+tag,text:'×'});
      remove.addEventListener('click',()=>{tags.splice(index,1);updateList();refreshChips();input.focus();});
      const chip=node('div',{class:'tag-chip'},[node('span',{class:'tag-text',text:tag}),remove]);
      reorderDrag(chip,tags,index,()=>{updateList();refreshChips();});
      const grip=chip.querySelector('.drag-handle');
      grip.title='Drag '+tag+' or use arrow keys to reorder';
      grip.setAttribute('aria-label','Reorder '+tag+' using arrow keys');
      chips.append(chip);
    });
    if(Number.isInteger(focusIndex))chips.children[focusIndex]?.querySelector('.drag-handle')?.focus();
  }
  function close(){popup.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;}
  function setActive(index,scroll=false){
    active=index;[...popup.children].forEach((option,i)=>{if(option.getAttribute('role')==='option')option.setAttribute('aria-selected',String(i===index));});
    if(options[index]){input.setAttribute('aria-activedescendant',id+'-'+index);if(scroll)popup.children[index]?.scrollIntoView({block:'nearest'});}
    else input.removeAttribute('aria-activedescendant');
  }
  function choose(option){
    if(!option)return;
    if(appendTag(tags,option.value,S.data)){updateList();refreshChips();input.value='';}
    input.focus();show();
  }
  function show(){
    const query=input.value.trim(),key=tagKey(query),known=knownTags(S.data),used=tags.some(tag=>tagKey(tag)===key);
    options=tagSuggestions(S.data,tags,query).map(value=>({value,create:false}));
    if(key&&!known.has(key)&&!used)options.push({value:query,create:true});
    popup.replaceChildren();
    options.forEach((option,index)=>{
      const item=node('div',{id:id+'-'+index,role:'option','aria-selected':'false',class:'tag-option',text:option.create?'Create “'+option.value+'”':option.value});
      if(option.create)item.classList.add('tag-create');item.addEventListener('pointerdown',event=>event.preventDefault());item.addEventListener('click',()=>choose(option));popup.append(item);
    });
    if(!options.length)popup.append(node('div',{class:'tag-empty',text:used?'Already selected':'No additional tags'}));
    popup.hidden=false;input.setAttribute('aria-expanded','true');
    // Prefer an exact existing tag or explicit creation; partial matches remain selectable.
    const exact=options.findIndex(option=>tagKey(option.value)===key);
    setActive(exact>=0?exact:(key?-1:0));
  }
  input.addEventListener('focus',show);input.addEventListener('input',show);
  input.addEventListener('blur',close);
  input.addEventListener('keydown',event=>{
    if(event.isComposing)return;
    if(event.key==='Escape'){close();return;}
    if(['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();if(popup.hidden)show();
      if(options.length)setActive(active<0?(event.key==='ArrowDown'?0:options.length-1):(active+(event.key==='ArrowDown'?1:-1)+options.length)%options.length,true);return;
    }
    if(event.key==='Enter'){
      event.preventDefault();if(popup.hidden)show();if(options[active])choose(options[active]);return;
    }
  });
  refreshChips();return widget;
}

function titleSlug(title){return String(title||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,92).replace(/-+$/,'');}
function availableSlug(title,records,record,prefix){
  const base=titleSlug(title)||prefix+'-'+new Date().toISOString().slice(0,10);
  let slug=base,n=2;while(records.some(r=>r!==record&&r.slug===slug))slug=base+'-'+n++;return slug;
}
function slugOK(value){return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value||'');}
function setTitle(record,title){
  put(record,'title',title);
  if(!isPublished(record)&&!S.locked.has(record)&&!S.manualSlug.has(record)){
    record.slug=title.trim()?availableSlug(title,PROJECTS.flatMap(k=>S.data[k]),record,'project'):'';
    if($('slug-input'))$('slug-input').value=record.slug;
  }
  if($('record-heading'))$('record-heading').textContent=title||'Untitled';
  renderLibrary();
}
async function copyText(text){
  if(!text)return notice('Nothing to copy yet.','error');
  try{await navigator.clipboard.writeText(text);}catch{const input=node('textarea',{value:text});document.body.append(input);input.select();document.execCommand('copy');input.remove();}
  notice('Copied: '+text,'success');
}
function slugField(record){
  const locked=isPublished(record)||S.locked.has(record);
  const control=node('input',{id:'slug-input',value:record.slug??'',readOnly:locked,placeholder:'generated-from-title'});
  if(!locked)control.addEventListener('input',()=>{S.manualSlug.add(record);put(record,'slug',titleSlug(control.value));control.value=record.slug;renderLibrary();});
  const copy=button('Copy slug',()=>copyText(record.slug));
  return node('label',{class:'field'},[node('span',{text:'Slug / URL identifier'}),node('div',{class:'inline-input'},[control,copy]),node('small',{text:locked?'Locked to keep published URLs and media locations stable.':'Automatically generated from the title; editable until saving or uploading media.'})]);
}

async function api(endpoint,payload,options={}){
 const post=payload!==undefined||options.binary;
 const response=await fetch(endpoint,{method:post?'POST':'GET',headers:post?{'X-Portfolio-CSRF':S.boot.token,'Content-Type':options.binary?'application/octet-stream':'application/json'}:{},body:post?(options.binary?payload:JSON.stringify(payload)):undefined,cache:'no-store'});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed');return result;
}
function snapshot(){return {revision:S.boot.revision,data:S.data,deleted:[...S.deleted]};}
function stateFrom(boot,slug=null){
 S.boot={...boot,token:boot.token||S.boot?.token,maxMediaBytes:boot.maxMediaBytes||S.boot?.maxMediaBytes};S.data=clone(boot.data);S.deleted=new Set();S.locked=new WeakSet();S.manualSlug=new WeakSet();S.publishedRecords=new WeakSet(PROJECTS.flatMap(k=>S.data[k]));S.dirty=false;
 S.selected=PROJECTS.includes(S.panel)?S.data[S.panel].find(p=>p.slug===slug)||null:null;
}
async function reload(force=false){if(!force&&S.dirty&&!confirm('Discard unsaved edits and reload?'))return;setBusy(true);try{const boot=await api('/api/bootstrap');stateFrom(boot,S.selected?.slug);await api('/api/reset',{});render();notice('Ready. Changes stay on this Mac until you publish through GitHub Desktop.','success');}finally{setBusy(false);}}
async function save(){if(S.busy||!S.dirty)return;setBusy(true);try{const result=await api('/api/save',snapshot());stateFrom(result.state,S.selected?.slug);render();notice('Saved locally: '+result.changed.length+' content files, '+result.uploaded.length+' media files. Review changes in GitHub Desktop.','success');}finally{setBusy(false);}}
async function preview(home=false){
 if(S.busy)return;const popup=window.open('about:blank','_blank');if(!popup)throw Error('Allow the preview tab to open.');
 setBusy(true);try{await api('/api/preview',snapshot());let hash=home?'home':PROJECTS.includes(S.panel)&&S.selected?'project/'+encodeURIComponent(S.selected.slug):['home','now'].includes(S.panel)?'home':S.panel;popup.location.href='/preview/index.html#'+hash;notice('Previewing current local edits. Nothing has been published.','success');}catch(e){popup.close();throw e;}finally{setBusy(false);}
}
function assetPreview(ref,type='image'){
 const box=node('div',{class:'asset-preview'}),src=visibleURL(ref);if(!src){box.append(node('span',{text:'No media'}));return box;}
 const media=node(type==='video'?'video':type==='audio'?'audio':'img',{src,alt:'',loading:'lazy',preload:'metadata',controls:type!=='image',muted:type==='video'});
 media.addEventListener('error',()=>box.replaceChildren(node('span',{text:'Unavailable'})));box.append(media);return box;
}
function selectPanel(panel){S.panel=panel;S.selected=null;$('search').value='';document.querySelectorAll('[data-panel]').forEach(b=>{if(b.dataset.panel===panel)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});render();}
function renderLibrary(){
 if(!S.data)return;for(const k of PROJECTS)$('count-'+k).textContent=S.data[k].length;
 if(!PROJECTS.includes(S.panel))return;const grid=$('library-grid'),query=$('search').value.trim().toLowerCase();grid.replaceChildren();
 const array=S.data[S.panel];
 for(const [i,p] of array.entries()){
  if(query&&![p.title,p.slug,p.year,...selectedTags(p)].join(' ').toLowerCase().includes(query))continue;
  const cover=node('div',{class:'card-cover'}),src=visibleURL(p.image);if(src){const image=node('img',{src,alt:'',loading:'lazy'});image.addEventListener('error',()=>cover.replaceChildren(node('span',{class:'placeholder',text:'No cover'})));cover.append(image);}else cover.append(node('span',{class:'placeholder',text:'No cover'}));
  const card=node('button',{type:'button',class:'card','aria-pressed':String(S.selected===p)},[cover,node('div',{class:'card-copy'},[node('h3',{text:p.title||'Untitled'}),node('p',{text:[p.year,...selectedTags(p)].filter(Boolean).join(' · ')}),node('p',{class:'card-summary',text:p.description||''})])]);
  card.addEventListener('click',()=>{S.selected=p;render();});
  const wrap=node('article',{class:'portfolio-library-card'},[node('div',{class:'nested-head portfolio-card-grip'}),card]);grid.append(reorderDrag(wrap,array,i));
 }
 if(!grid.children.length)grid.append(node('p',{class:'hint',text:'No matching projects.'}));
}
function newRecord(){
 if(S.busy||!PROJECTS.includes(S.panel))return;
 const defaults={curation:'Exhibition',event:'Community',design:'Brand'};
 const p={slug:'',title:'',year:String(new Date().getFullYear()),category:S.panel,tags:[defaults[S.panel]],description:'',role:'',date:'',introduction:'',url:'',image:'',imageAlt:'',photoCredit:'',gallery:[],...(S.panel==='design'?{client:''}:{venue:'',program:[],participants:[]})};
 S.data[S.panel].push(p);S.selected=p;dirty();render();$('title-field')?.focus();
}
function removeProject(p){if(!confirm('Remove this project from your local content? Its existing media will not be deleted.'))return;if(isPublished(p))S.deleted.add(p.slug);S.data[S.panel].splice(S.data[S.panel].indexOf(p),1);S.selected=null;dirty();render();}
function render(){
 if(!S.data)return;const projects=PROJECTS.includes(S.panel);$('layout').classList.toggle('collaborator-mode',!projects);$('layout').classList.toggle('has-editor',!!S.selected||!projects);$('library-title').textContent=LABELS[S.panel];renderLibrary();const edit=$('editor');edit.replaceChildren();
 if(projects){if(S.selected)edit.append(node('div',{class:'editor-header'},[node('div',{},[node('p',{class:'eyebrow',text:LABELS[S.panel]}),node('h2',{id:'record-heading',text:S.selected.title||'Untitled'})]),button('Remove project',()=>removeProject(S.selected),'danger')]),projectEditor(S.selected));else edit.append(node('div',{class:'empty-state'},[node('h2',{text:'Select a project'}),node('p',{text:'Open a card to edit its content, or create a new project.'})]));}
 else edit.append(node('div',{class:'editor-header'},[node('div',{},[node('p',{class:'eyebrow',text:'PORTFOLIO'}),node('h2',{text:LABELS[S.panel]})])]),...[sectionEditor(S.panel)].flat(Infinity).filter(Boolean));setBusy(S.busy);
}
function rerender(){render();}
function deleteArray(array,index){array.splice(index,1);dirty();rerender();}
function itemControls(array,index,what='item'){const remove=button('Remove',()=>deleteArray(array,index),'danger');remove.setAttribute('aria-label','Remove '+what);return [remove];}
// A handle is the only drag origin; inputs, rich text and gallery file drop remain independently usable.
const reorderTargets=new WeakMap(),reorderHandles=new WeakMap();
function moveArrayItem(array,from,to){
  if(!Array.isArray(array)||!Number.isInteger(from)||!Number.isInteger(to)||
     from<0||to<0||from>=array.length||to>=array.length||from===to)return false;
  array.splice(to,0,array.splice(from,1)[0]);return true;
}
// Turn a visible before/after boundary into the final index after the source is removed.
function insertionIndex(from,target,after,length){
  if(![from,target,length].every(Number.isInteger)||length<1||from<0||target<0||from>=length||target>=length)return -1;
  const boundary=target+(after?1:0);
  return boundary-(from<boundary?1:0);
}
function insertionSide(rect,x,y,horizontal){
  return horizontal?x>=rect.left+rect.width/2:y>=rect.top+rect.height/2;
}
function pointerDistance(rect,x,y){
  const dx=Math.max(rect.left-x,0,x-rect.right),dy=Math.max(rect.top-y,0,y-rect.bottom);return Math.hypot(dx,dy);
}
function horizontalReorder(item){
  const parent=item.parentElement;if(!parent)return false;
  if(parent.classList.contains('tag-chips'))return true;
  if(parent.classList.contains('gallery-grid')||parent.classList.contains('artists-edit-grid')||parent.classList.contains('portfolio-project-grid')){
    const columns=getComputedStyle(parent).gridTemplateColumns.trim().split(/\s+/);
    return columns.length>1;
  }
  return false;
}
function reorderDrag(container,array,index,onMoved=()=>{dirty();rerender();}){
  reorderTargets.set(container,{array,index});
  const handle=node('button',{type:'button',class:'drag-handle',text:'⠿',title:'Drag to reorder, or focus and use arrow keys.','aria-label':'Reorder item '+(index+1)+' using arrow keys or drag'});
  const header=container.querySelector(':scope > .nested-head')||container;
  header.prepend(handle);reorderHandles.set(handle,{array,index});
  handle.addEventListener('keydown',event=>{
    const delta=['ArrowUp','ArrowLeft'].includes(event.key)?-1:['ArrowDown','ArrowRight'].includes(event.key)?1:0;
    if(!delta)return;event.preventDefault();if(S.busy||S.drag)return;
    const to=index+delta;if(!moveArrayItem(array,index,to))return;onMoved();
    // Restore keyboard focus to the moved item after either a local or whole-editor redraw.
    const next=[...document.querySelectorAll('.drag-handle')].find(el=>{const data=reorderHandles.get(el);return data?.array===array&&data.index===to;});next?.focus();
  });
  let active=null;
  const clearTarget=()=>{if(active){active.marker?.remove();active.marker=null;active.target=null;active.after=false;}};
  function findTarget(x,y){
    let element=document.elementFromPoint(x,y);
    while(element){const data=reorderTargets.get(element);if(data?.array===array)return element;element=element.parentElement;}
    // A pointer can be in the gap between cards, rather than over a card. Pick the
    // nearest item only within the group's immediate vicinity, never another list.
    let nearest=null,distance=28;
    for(const candidate of container.parentElement?.children||[]){
      const data=reorderTargets.get(candidate);if(data?.array!==array)continue;
      const d=pointerDistance(candidate.getBoundingClientRect(),x,y);
      if(d<distance){nearest=candidate;distance=d;}
    }
    return nearest;
  }
  function highlight(){
    const next=findTarget(active.x,active.y);
    if(!next){clearTarget();return;}
    const target=reorderTargets.get(next),rect=next.getBoundingClientRect(),horizontal=horizontalReorder(next);
    const after=insertionSide(rect,active.x,active.y,horizontal);
    if(insertionIndex(index,target.index,after,array.length)===index){clearTarget();return;}
    active.target=next;active.after=after;
    if(!active.marker){active.marker=node('div',{class:'reorder-insertion-marker','aria-hidden':'true'});document.body.append(active.marker);}
    const marker=active.marker;
    // The line is a fixed overlay, so the target layout never shifts during drag.
    marker.style.left=(horizontal?(after?rect.right+2:rect.left-5):rect.left)+'px';
    marker.style.top=(horizontal?rect.top:(after?rect.bottom+2:rect.top-5))+'px';
    marker.style.width=(horizontal?3:rect.width)+'px';
    marker.style.height=(horizontal?rect.height:3)+'px';
  }
  function scrolling(){
    if(!active?.moving)return;
    const edge=60,dy=active.y<edge?-Math.max(2,(edge-active.y)/3):active.y>innerHeight-edge?Math.max(2,(active.y-innerHeight+edge)/3):0;
    if(dy){window.scrollBy(0,dy);highlight();}
    active.frame=requestAnimationFrame(scrolling);
  }
  function finish(event,commit){
    if(!active||event.pointerId!==active.pointerId)return;
    if(commit&&active.moving){active.x=event.clientX;active.y=event.clientY;highlight();}
    const target=active.target&&reorderTargets.get(active.target);const moving=active.moving;
    const to=target?.array===array?insertionIndex(index,target.index,active.after,array.length):-1;
    clearTarget();cancelAnimationFrame(active.frame||0);container.classList.remove('dragging');handle.classList.remove('held');
    active=null;S.drag=null;if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);
    if(commit&&moving&&moveArrayItem(array,index,to))onMoved();
  }
  handle.addEventListener('pointerdown',event=>{
    if(S.busy||S.drag||array.length<2||!event.isPrimary||event.button!==0)return;
    event.preventDefault();handle.setPointerCapture(event.pointerId);handle.classList.add('held');
    active={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,moving:false,target:null};S.drag=active;
  });
  handle.addEventListener('pointermove',event=>{
    if(!active||event.pointerId!==active.pointerId)return;
    active.x=event.clientX;active.y=event.clientY;
    if(!active.moving&&Math.hypot(active.x-active.startX,active.y-active.startY)<6)return;
    event.preventDefault();
    if(!active.moving){active.moving=true;container.classList.add('dragging');active.frame=requestAnimationFrame(scrolling);}
    highlight();
  });
  handle.addEventListener('pointerup',event=>finish(event,true));
  handle.addEventListener('pointercancel',event=>finish(event,false));
  handle.addEventListener('lostpointercapture',event=>finish(event,false));
  handle.addEventListener('contextmenu',event=>event.preventDefault());
  handle.addEventListener('click',event=>event.preventDefault());return container;
}
async function uploadFiles(record,kind,slot,files,onMedia){
  if(!slugOK(record.slug))throw new Error('Enter a title and valid slug before uploading media.');
  if(!files.length)return;if(S.busy)throw new Error('Another action is running.');
  S.locked.add(record);setBusy(true);
  try{
    for(let i=0;i<files.length;i++){
      const file=files[i];notice('Adding media '+(i+1)+' / '+files.length+': '+file.name);
      if(file.size>S.boot.maxMediaBytes)throw new Error(file.name+' exceeds the 95 MiB limit. Use smaller files or a video link.');
      const params=new URLSearchParams({key:kind,slug:record.slug,slot,name:file.name});
      const media=await api('/api/upload?'+params,file,{binary:true});
      onMedia(media,file);dirty();
    }
    notice('Media staged. Save locally to write the new files.','success');
  }finally{setBusy(false);rerender();}
}
function uploadControl(record,kind,slot,label,onMedia,{multiple=false,drop=false,video=false,audio=false}={}){
  const accept=audio?'audio/mpeg,audio/wav,audio/mp4,audio/ogg':video?'image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,.mov,.m4v':'image/jpeg,image/png,image/webp,image/gif,image/avif';
  const input=node('input',{type:'file',multiple,accept,class:'file-input',tabIndex:-1});
  function run(files){uploadFiles(record,kind,slot,multiple?files:files.slice(0,1),onMedia).catch(e=>notice(e.message,'error'));}
  input.addEventListener('change',()=>run([...input.files]));
  const chooser=button(label,()=>input.click(),'secondary');
  const box=node('div',{class:drop?'dropzone':'actions'},[chooser,input,drop?node('span',{class:'hint',text:' or drag files here · 95 MiB max per file'}):null]);
  if(drop){box.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();box.dataset.drag='true';}});box.addEventListener('dragleave',()=>box.dataset.drag='false');box.addEventListener('drop',e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();box.dataset.drag='false';run([...e.dataTransfer.files]);});}
  return box;
}


function extractRuns(root){
  const runs=[];const add=(text,attrs={})=>{
    if(!text)return;const run={text,...attrs};
    const prev=runs.at(-1);if(prev&&['bold','italic','underline','link'].every(k=>prev[k]===run[k]))prev.text+=text;else runs.push(run);
  };
  function scan(container,attrs={}){
    for(const child of container.childNodes){
      if(child.nodeType===3){add(child.nodeValue,attrs);continue;}
      if(child.nodeType!==1)continue;
      const tag=child.tagName;const next={...attrs};
      if(['B','STRONG'].includes(tag))next.bold=true;
      if(['I','EM'].includes(tag))next.italic=true;
      if(tag==='U')next.underline=true;
      if(tag==='A'){const link=PortfolioRichContent.linkURL(child.getAttribute('href'));if(link)next.link=link;}
      if(tag==='BR'){add('\n',attrs);continue;}
      if(['DIV','P'].includes(tag)&&runs.length&&!runs.at(-1).text.endsWith('\n'))add('\n',attrs);
      scan(child,next);
    }
  }
  scan(root);return runs;
}
function textBlock(type){return ['paragraph','heading','heading1','heading2','quote'].includes(type);}
function createBodyBlock(type){
  if(textBlock(type))return {type,text:''};
  if(type==='list')return {type,items:[''],ordered:false};
  if(type==='image')return {type,src:''};
  if(type==='video')return {type,url:''};
  return {type};
}
function insertBodyBlock(body,after,part){
  const index=after?body.indexOf(after):-1;
  body.splice(index<0?body.length:index+1,0,part);return part;
}
function writeRichRuns(part,runs){
  part.runs=runs;part.text=runs.map(r=>r.text).join('');delete part.html;
}
function bodyEditor(record,kind){
  const body=PortfolioRichContent.legacyBlocks(record);
  const surface=node('div',{class:'document-surface'});
  const page=node('div',{class:'document-page'});
  const toolbar=node('div',{class:'document-toolbar',role:'toolbar','aria-label':'Document formatting'});
  const topbar=document.querySelector('.topbar');if(topbar)toolbar.style.setProperty('--document-toolbar-offset',Math.ceil(topbar.getBoundingClientRect().height)+'px');
  let empty=createBodyBlock('paragraph');
  let active=null,saveRange=null;
  const editors=new WeakMap();
  const typeSelect=node('select',{'aria-label':'Text style'});
  for(const [value,label] of [['paragraph','Paragraph'],['heading1','Heading 1'],['heading2','Heading 2'],['quote','Quote']])typeSelect.append(node('option',{value,text:label}));
  toolbar.append(typeSelect);
  function assignBody(){if(!Array.isArray(record.body))record.body=body;}
  function materialize(part){assignBody();if(part===empty&&!body.includes(part))body.push(part);}
  function updateToolbar(){
    const type=active?.part?.type||'paragraph';typeSelect.disabled=!!active&&!textBlock(type);
    typeSelect.value=type==='heading'?'heading2':textBlock(type)?type:'paragraph';
    for(const b of toolbar.querySelectorAll('[data-rich-command]')){
      b.disabled=!!active&&!active.box;
      const isActive=active?.box&&['bold','italic','underline'].includes(b.dataset.richCommand)&&document.queryCommandState(b.dataset.richCommand);
      b.setAttribute('aria-pressed',String(!!isActive));
    }
  }
  function selectBlock(part,box=null){
    const previous=active;
    if(previous?.part!==part||previous?.box!==box)saveRange=null;
    active={part,box};
    for(const row of page.querySelectorAll('.document-block'))row.classList.toggle('active',row===editors.get(part)?.row);
    captureSelection();updateToolbar();
  }
  function captureSelection(){
    if(!active?.box)return;
    const selection=getSelection();
    if(selection.rangeCount&&active.box.contains(selection.anchorNode)&&active.box.contains(selection.focusNode))saveRange=selection.getRangeAt(0).cloneRange();
  }
  function restoreSelection(){
    const box=active?.box;if(!box)return null;
    const remembered=saveRange?.cloneRange();box.focus();const selection=getSelection();
    if(remembered&&box.contains(remembered.startContainer)&&box.contains(remembered.endContainer)){
      selection.removeAllRanges();selection.addRange(remembered);
    }else {
      const range=document.createRange();range.selectNodeContents(box);range.collapse(false);selection.removeAllRanges();selection.addRange(range);
    }
    return box;
  }
  function formatCommand(command){
    if(!active){focusBlock(body[0]||empty);if(!active?.box)return;}
    if(!active.box)return;
    captureSelection();
    let value=null;
    if(command==='createLink'){
      value=prompt('Link URL (https:// or mailto:)');if(value==null)return;
      if(!PortfolioRichContent.linkURL(value)){notice('Use a valid HTTP(S) or mailto URL.','error');return;}
    }
    const box=restoreSelection();if(!box)return;
    document.execCommand(command,false,value);
    box.dispatchEvent(new Event('input',{bubbles:true}));captureSelection();updateToolbar();
  }
  for(const [label,command] of [['B','bold'],['I','italic'],['U','underline'],['Link','createLink']]){
    const b=button(label,()=>formatCommand(command));b.dataset.richCommand=command;b.setAttribute('aria-label',command);b.setAttribute('aria-pressed','false');
    // Mouse formatting should not steal the user's text selection; keyboard focus remains available.
    b.addEventListener('mousedown',event=>event.preventDefault());toolbar.append(b);
  }
  typeSelect.addEventListener('mousedown',captureSelection);
  typeSelect.addEventListener('change',()=>{
    const nextType=typeSelect.value;
    if(!active){focusBlock(body[0]||empty);}
    const part=active?.part;if(!part||!textBlock(part.type))return;
    // Keep the existing rich payload as-is when changing only heading/paragraph/quote type.
    materialize(part);part.type=nextType;dirty();
    const entry=editors.get(part);if(entry?.box){entry.box.classList.remove('document-paragraph','document-heading','document-heading1','document-heading2','document-quote');entry.box.classList.add('document-'+nextType);entry.box.setAttribute('aria-label',nextType==='heading1'?'Heading 1':nextType==='heading2'?'Heading 2':nextType==='quote'?'Quote':'Rich text');entry.row.dataset.type=nextType;restoreSelection();}updateToolbar();
  });
  const addSelect=node('select',{'aria-label':'Insert content'});
  for(const [value,label] of [['','+ Insert'],['paragraph','Paragraph'],['heading1','Heading 1'],['heading2','Heading 2'],['quote','Quote'],['list','Bulleted list'],['numbered','Numbered list'],['image','Image by URL / path'],['video','Video']])addSelect.append(node('option',{value,text:label}));
  addSelect.addEventListener('change',()=>{
    const type=addSelect.value;addSelect.value='';if(!type)return;
    const part=createBodyBlock(type==='numbered'?'list':type);if(type==='numbered')part.ordered=true;
    assignBody();insertBodyBlock(body,active?.part,part);dirty();draw(part);
  });
  toolbar.append(addSelect);
  const imageInput=node('input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/gif,image/avif',class:'file-input',tabIndex:-1});
  let uploadAfter=null;
  const imageButton=button('+ Image',()=>{uploadAfter=active?.part;imageInput.click();},'secondary');
  imageButton.title='Upload an image after the selected block';
  imageInput.addEventListener('change',()=>{
    const files=[...imageInput.files];if(!files.length)return;
    uploadFiles(record,kind,'body',files.slice(0,1),(media,file)=>{
      assignBody();insertBodyBlock(body,uploadAfter,{type:'image',src:media.path,alt:file.name.replace(/\.[^.]+$/,'')});
    }).catch(error=>notice(error.message,'error'));
  });
  toolbar.append(imageButton,imageInput);
  surface.append(toolbar,page);
  function focusBlock(part,atEnd=false){
    const entry=editors.get(part);if(!entry)return;
    if(entry.box){
      entry.box.focus();selectBlock(part,entry.box);
      const range=document.createRange();range.selectNodeContents(entry.box);range.collapse(!atEnd);
      const selection=getSelection();selection.removeAllRanges();selection.addRange(range);captureSelection();
    }else {entry.row.focus();selectBlock(part);}
  }
  function inlineBox(part,{owner=part,onChange,allowSplit=false}={}){
    const box=node('div',{class:'document-text '+(textBlock(part.type)?'document-'+part.type:''),contentEditable:'true',role:'textbox','aria-multiline':'true','aria-label':part.type==='heading1'?'Heading 1':['heading','heading2'].includes(part.type)?'Heading 2':part.type==='quote'?'Quote':'Rich text',spellcheck:true});
    if(part===empty)box.dataset.placeholder='Start writing…';
    PortfolioRichContent.renderInline(box,part);
    const update=()=>{
      if(owner===part)materialize(part);
      writeRichRuns(part,extractRuns(box));if(onChange)onChange(part.runs);
      dirty();captureSelection();updateToolbar();
    };
    box.addEventListener('focus',()=>selectBlock(owner,box));box.addEventListener('mouseup',()=>{captureSelection();updateToolbar();});box.addEventListener('keyup',()=>{captureSelection();updateToolbar();});box.addEventListener('blur',captureSelection);box.addEventListener('input',update);
    box.addEventListener('paste',event=>{event.preventDefault();document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));update();});
    box.addEventListener('drop',event=>{event.preventDefault();const text=event.dataTransfer?.getData('text/plain');if(text){document.execCommand('insertText',false,text);update();}});
    if(allowSplit)box.addEventListener('keydown',event=>{
      if(event.key!=='Enter'||event.shiftKey||event.isComposing)return;
      const selection=getSelection();if(!selection.rangeCount||!box.contains(selection.anchorNode)||!box.contains(selection.focusNode))return;
      event.preventDefault();const chosen=selection.getRangeAt(0);
      const before=document.createRange();before.selectNodeContents(box);before.setEnd(chosen.startContainer,chosen.startOffset);
      const after=document.createRange();after.selectNodeContents(box);after.setStart(chosen.endContainer,chosen.endOffset);
      const left=extractRuns(before.cloneContents()),right=extractRuns(after.cloneContents());
      materialize(part);writeRichRuns(part,left);
      const next={type:'paragraph'};writeRichRuns(next,right);
      
      insertBodyBlock(body,part,next);dirty();draw(next);
    });
    return box;
  }
  function blockActions(array,index,onRedraw,owner){
    const remove=button('×',()=>{if(array.length&&array[index]!==undefined){assignBody();array.splice(index,1);dirty();onRedraw(owner);}},'danger');
    remove.setAttribute('aria-label','Remove block');remove.disabled=index>=array.length;
    return [remove];
  }
  function inlineCaption(part){
    const field=node('textarea',{class:'document-caption',rows:1,value:part.caption||'',placeholder:'Write a caption (optional)…','aria-label':'Media caption'});
    field.addEventListener('input',()=>put(part,'caption',field.value,{omitEmpty:true}));return field;
  }
  function mediaDetails(part,type){
    const details=node('details',{class:'document-media-settings'});
    details.open=type==='image'?!part.src:!(part.src||part.url);
    details.append(node('summary',{text:'Media settings'}));
    if(type==='image'){
      details.append(prop('Image path / URL',part,'src'),prop('Alternative text',part,'alt',{omitEmpty:true}),uploadControl(record,kind,'body','Upload / replace image',media=>{part.src=media.path;}));
    }else{
      details.append(prop('Video link (YouTube, Vimeo, direct link)',part,'url',{type:'url',omitEmpty:true}),prop('Local video path (optional)',part,'src',{omitEmpty:true}),prop('Thumbnail / poster path',part,'poster',{omitEmpty:true}),prop('Alternative text',part,'alt',{omitEmpty:true}),check('Original-only video link (legacy)',part.originalOnly,v=>put(part,'originalOnly',v)),
      uploadControl(record,kind,'body','Upload video or poster',media=>{if(media.type==='video')part.src=media.path;else part.poster=media.path;},{video:true}));
    }
    return details;
  }
  function draw(focus=null){
    active=null;saveRange=null;page.replaceChildren();
    if(!body.length)empty=createBodyBlock('paragraph');
    const items=body.length?body:[empty];
    items.forEach((part,index)=>{
      const type=part.type||'paragraph';
      const row=node('article',{class:'document-block','data-type':type,tabIndex:-1});
      const controls=node('div',{class:'nested-head document-block-controls'},blockActions(body,index,draw,null));
      row.append(controls);let box=null;
      if(textBlock(type)){
        box=inlineBox(part,{allowSplit:true});row.append(box);
      }else if(type==='list'){
        const entries=Array.isArray(part.items)?part.items:[];
        const list=node(part.ordered?'ol':'ul',{class:'document-list'});
        entries.forEach((entry,i)=>{
          const item=Array.isArray(entry)?{type:'paragraph',runs:entry}:{type:'paragraph',text:entry};
          const li=node('li',{class:'document-list-item'});
          const control=node('div',{class:'nested-head document-list-controls'},blockActions(entries,i,draw,part));
          const itemBox=inlineBox(item,{owner:part,onChange:runs=>{entries[i]=runs;}});
          li.append(control,itemBox);list.append(reorderDrag(li,entries,i,()=>{dirty();draw(part);}));
        });
        const addItem=button('+ List item',()=>{if(!Array.isArray(part.items))part.items=entries;entries.push('');dirty();draw(part);});
        const ordered=check('Numbered',part.ordered,value=>{put(part,'ordered',value);draw(part);});
        row.append(list,node('div',{class:'document-list-actions'},[addItem,ordered]));
      }else if(type==='image'||type==='video'){
        const figure=node('figure',{class:'document-media'});
        const src=type==='image'?part.src:part.src||part.poster;
        if(src)figure.append(assetPreview(src,type==='video'&&part.src?'video':'image'));
        else if(type==='video'&&part.url)figure.append(node('p',{class:'document-video-link',text:part.url}));
        else figure.append(node('p',{class:'document-media-placeholder',text:type==='image'?'No image yet':'No video yet'}));
        figure.append(inlineCaption(part));row.append(figure,mediaDetails(part,type));
      }else row.append(node('p',{class:'hint',text:'This block is preserved. Edit its exact data in Advanced JSON.'}));
      editors.set(part,{row,box});
      row.addEventListener('focusin',event=>{if(!event.target.closest('.document-text'))selectBlock(part);});
      row.addEventListener('pointerdown',event=>{if(!event.target.closest('.document-text,.drag-handle'))selectBlock(part);});
      page.append(reorderDrag(row,body,index,()=>{assignBody();dirty();draw(part);}));
    });
    if(focus&&items.includes(focus))focusBlock(focus);else updateToolbar();
  }
  draw();
  return [node('p',{class:'field-label',text:'Full description / About the project'}),surface,node('small',{class:'hint',text:'Write directly in the document. Formatting applies to your selected text or paragraph. Insert adds content after the active block. Hover or focus a block to reveal its grip and remove control. Focus a grip and use arrow keys to reorder.'})];
}

function trustedHTML(value){const template=document.createElement('template');template.innerHTML=String(value||'');const target=document.createElement('div'),allow=new Set(['P','BR','STRONG','B','EM','I','U','S','UL','OL','LI','BLOCKQUOTE','H2','H3']);
 function copy(source,dest){for(const child of source.childNodes){if(child.nodeType===3){dest.append(document.createTextNode(child.nodeValue));continue;}if(child.nodeType!==1)continue;const tag=child.tagName;if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED'].includes(tag))continue;if(allow.has(tag)){const next=document.createElement(tag.toLowerCase());copy(child,next);dest.append(next);}else if(tag==='DIV'){if(dest.childNodes.length)dest.append(document.createElement('br'));copy(child,dest);}else copy(child,dest);}}copy(template.content,target);return target.innerHTML;}
function richEditor(label,record,key){
 const surface=node('div',{class:'document-surface'}),toolbar=node('div',{class:'document-toolbar',role:'toolbar','aria-label':label+' formatting'}),box=node('div',{class:'document-page portfolio-rich-text',contentEditable:'true',role:'textbox','aria-multiline':'true','aria-label':label,spellcheck:true});
 box.innerHTML=trustedHTML(record[key]);let remembered=null;
 function capture(){const selection=getSelection();if(selection.rangeCount&&box.contains(selection.anchorNode)&&box.contains(selection.focusNode))remembered=selection.getRangeAt(0).cloneRange();}
 function update(){record[key]=trustedHTML(box.innerHTML);dirty();}
 for(const [name,command] of [['B','bold'],['I','italic'],['U','underline']]){const b=button(name,()=>{const range=remembered?.cloneRange();box.focus();if(range&&box.contains(range.startContainer)&&box.contains(range.endContainer)){const sel=getSelection();sel.removeAllRanges();sel.addRange(range);}document.execCommand(command,false,null);capture();update();});b.dataset.richCommand=command;b.setAttribute('aria-label',command);b.addEventListener('mousedown',event=>event.preventDefault());toolbar.append(b);}
 box.addEventListener('input',()=>{capture();update();});box.addEventListener('mouseup',capture);box.addEventListener('keyup',capture);box.addEventListener('blur',capture);
 box.addEventListener('paste',event=>{event.preventDefault();document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));update();});
 box.addEventListener('drop',event=>{event.preventDefault();const text=event.dataTransfer?.getData('text/plain');if(text){document.execCommand('insertText',false,text);update();}});
 surface.append(toolbar,box);return [node('p',{class:'field-label',text:label}),surface];
}
function advanced(record,replace){const d=node('details',{class:'advanced'}),area=node('textarea',{value:JSON.stringify(record,null,2),rows:10,spellcheck:false});d.append(node('summary',{text:'Advanced: exact JSON'}),node('p',{class:'hint',text:'All original fields are retained. Use this only for fields not shown in the form.'}),area,button('Apply JSON to draft',()=>{let next;try{next=JSON.parse(area.value);}catch{throw Error('Invalid JSON');}replace(next);dirty();rerender();},'secondary'));d.addEventListener('toggle',()=>{if(d.open)area.value=JSON.stringify(record,null,2);});return d;}
function arrayEditor(record,key,label,fields,template,opts={}){
 const array=Array.isArray(record[key])?record[key]:[];
 const cards=array.map((item,index)=>{let children=fields(item,index);const card=nested(label+' '+(index+1),children,itemControls(array,index));return reorderDrag(card,array,index);});
 return [node('div',{class:opts.grid||'section-list'},cards),button('+ Add '+label.toLowerCase(),()=>{if(!Array.isArray(record[key]))record[key]=array;array.push(template());dirty();rerender();},'secondary')];
}
function projectCover(p){return [node('div',{class:'asset'},[assetPreview(p.image),node('div',{},[prop('Cover image path / URL',p,'image'),prop('Alternative text',p,'imageAlt'),prop('Photo credit',p,'photoCredit'),uploadControl(p,p.category,'cover','Upload cover',media=>{p.image=media.path;})])])];}
function gallery(p){
 const array=Array.isArray(p.gallery)?p.gallery:[];
 return [uploadControl(p,p.category,'gallery','Upload gallery files',(media,file)=>{if(!Array.isArray(p.gallery))p.gallery=array;array.push(media.type==='video'?{video:media.path,imageAlt:file.name,photoCredit:''}:{image:media.path,imageAlt:file.name,photoCredit:''});},{multiple:true,drop:true,video:true}),
 button('+ Add existing image or video',()=>{if(!Array.isArray(p.gallery))p.gallery=array;array.push({image:'',imageAlt:'',photoCredit:''});dirty();rerender();},'secondary'),
 node('div',{class:'gallery-grid'},array.map((item,index)=>{const type=item.video?'video':'image';const fields=[assetPreview(item.video||item.image,type),choice('Media type',type,[['image','Image'],['video','Video']],v=>{if(v==='video'){item.video=item.image||'';delete item.image;}else{item.image=item.video||'';delete item.video;}dirty();rerender();}),prop('Path / URL',item,type==='video'?'video':'image'),prop('Alternative text',item,'imageAlt'),prop('Photo credit',item,'photoCredit'),type==='video'?prop('Poster path (optional)',item,'poster',{omitEmpty:true}):null];return reorderDrag(nested('Media '+(index+1),fields,itemControls(array,index)),array,index);}))]
}
function projectEditor(p){
 const details=[field('Title',p.title,v=>setTitle(p,v),{id:'title-field'}),slugField(p),row(prop('Year',p,'year'),prop('Date display',p,'date')),tagField(p),prop('Role',p,'role'),prop(p.category==='design'?'Client':'Venue',p,p.category==='design'?'client':'venue'),prop('URL',p,'url')];
 return node('div',{},[group('Project details',details),group('Cover',projectCover(p)),group('Description',[prop('Short description (archive cards)',p,'description',{multiline:true,rows:3}),...bodyEditor(p,p.category)]),p.category==='design'?null:group('Program',listField('Program entries',p,'program')),p.category==='design'?null:group('Participants',arrayEditor(p,'participants','Group',item=>[prop('Heading',item,'heading'),prop('Names',item,'names',{multiline:true,rows:4})],()=>({heading:'',names:''}))),group('Gallery',gallery(p),'Drag the grip to reorder. Uploads stay local until you publish.'),advanced(p,next=>{if(!next||typeof next!=='object'||next.category!==p.category||((isPublished(p)||S.locked.has(p))&&next.slug!==p.slug))throw Error('Project category and published slug are locked.');const i=S.data[p.category].indexOf(p);S.data[p.category][i]=next;S.selected=next;if(isPublished(p))S.publishedRecords.add(next);if(S.locked.has(p))S.locked.add(next);})]);
}
function dataField(label,obj,key,opts={}){return prop(label,obj,key,opts);}
function roleEditor(home){
 const items=Array.isArray(home.roleOfferings)?home.roleOfferings:PortfolioRoles.read(home);
 const commit=()=>{home.roleOfferings=items;home.roles=items.map(item=>item.title);dirty();};
 const cards=items.map((item,index)=>{
   const edit=(label,key,opts={})=>field(label,item[key],v=>{item[key]=v;commit();},opts);
   const remove=button('Remove',()=>{items.splice(index,1);commit();rerender();},'danger');remove.setAttribute('aria-label','Remove role');
   return reorderDrag(nested('Role '+(index+1),[edit('Role title','title'),choice('Offering format',item.format,[['list','Service bullets (one per line)'],['prose','Short prose']],value=>{item.format=value;commit();}),edit('What I offer','content',{multiline:true,rows:6,hint:'For bullets, enter one service per line.'})],[remove]),items,index,()=>{commit();rerender();});
 });
 return [node('div',{class:'section-list'},cards),button('+ Add role',()=>{items.push({id:'role-'+crypto.randomUUID(),title:'',format:'prose',content:''});commit();rerender();},'secondary')];
}
function sectionEditor(key){
 const obj=S.data[key],extra=advanced(obj,next=>{S.data[key]=next;});
 if(key==='writing'){const proxy={entries:obj};return [group('Writing / Editing',arrayEditor(proxy,'entries','Publication',item=>[row(prop('Year',item,'year'),prop('Title',item,'title')),prop('Description',item,'description',{multiline:true,rows:3}),row(prop('Credit / role',item,'credit'),prop('Published on (platform)',item,'platform',{omitEmpty:true})),prop('URL',item,'url')],()=>({year:String(new Date().getFullYear()),title:'',description:'',credit:'',url:''}),{grid:'publication-edit-list'})),extra];}
 if(key==='music'){const fake={slug:'music'};return [group('Music',[...richEditor('Bio',obj,'bio'),prop('SoundCloud URL',obj,'soundCloudUrl'),prop('Audio file',obj,'audioFile'),assetPreview(obj.audioFile,'audio'),uploadControl(fake,'music','audio','Upload audio recording',media=>{obj.audioFile=media.path;},{audio:true})]),group('Performances',arrayEditor(obj,'shows','Show',item=>[prop('Date display',item,'date'),prop('Title',item,'title'),prop('URL',item,'url'),choice('Status',item.status,[['Upcoming','Upcoming'],['Past','Past']],v=>put(item,'status',v))],()=>({date:'',title:'',url:'',status:'Upcoming'})),'Current public ordering and explicit statuses are preserved.'),extra];}
 if(key==='cv'){return [group('Introduction',richEditor('CV introduction',obj,'introduction')),group('CV sections',arrayEditor(obj,'sections','Section',section=>[prop('Title',section,'title'),...arrayEditor(section,'items','Entry',item=>[prop('Date',item,'date'),prop('Title',item,'title'),prop('Role',item,'role',{multiline:true,rows:3}),prop('Place',item,'place')],()=>({date:'',title:'',role:'',place:''}))],()=>({title:'',items:[]}))),extra];}
 if(key==='home'){const fake={slug:'home'};return [group('Name & practice',[prop('Name',obj,'name'),prop('Foreground heading',obj,'foregroundHeading'),...roleEditor(obj),prop('Throughline heading',obj,'throughlineHeading'),...richEditor('Throughline',obj,'throughline'),prop('Bio heading',obj,'bioHeading'),...richEditor('Bio',obj,'bio')]),group('Portraits',[prop('Red portrait path',obj,'portraitRed'),assetPreview(obj.portraitRed),uploadControl(fake,'home','portrait','Upload red portrait',m=>{obj.portraitRed=m.path;}),prop('Neutral portrait path',obj,'portraitNeutral'),assetPreview(obj.portraitNeutral),uploadControl(fake,'home','portrait','Upload neutral portrait',m=>{obj.portraitNeutral=m.path;}),prop('Portrait alternative text',obj,'portraitAlt')]),extra];}
 if(key==='now'){
  const open=PortfolioOpenTo.read(obj),items=Array.isArray(obj.opportunities)?obj.opportunities:open.items;
  const commit=()=>{obj.opportunities=items;dirty();};
  const edit=(label,item,key,opts={})=>field(label,item[key],v=>{item[key]=v;commit();},opts);
  const cards=items.map((item,index)=>{
    const remove=button('Remove',()=>{items.splice(index,1);commit();rerender();},'danger');remove.setAttribute('aria-label','Remove opportunity');
    const links=Array.isArray(item.links)?item.links:[{label:item.cta||'',url:item.url||''}];
    const commitLinks=()=>{item.links=links;commit();};
    const linkRows=links.map((link,i)=>{
      const controls=[field('CTA label',link.label,v=>{link.label=v;commitLinks();}),field('Link (portfolio hash or URL)',link.url,v=>{link.url=v;commitLinks();})];
      const removeLink=button('Remove link',()=>{links.splice(i,1);commitLinks();rerender();},'danger');removeLink.setAttribute('aria-label','Remove link');
      return reorderDrag(nested('Link '+(i+1),[row(...controls)],[removeLink]),links,i,()=>{commitLinks();rerender();});
    });
    return reorderDrag(nested('Opportunity '+(index+1),[edit('Title',item,'title'),edit('Description',item,'description',{multiline:true,rows:6}),...linkRows,button('+ Add link',()=>{links.push({label:'',url:''});commitLinks();rerender();},'secondary')],[remove]),items,index,()=>{commit();rerender();});
  });
  const opportunities=[field('Section heading',open.heading,v=>put(obj,'openToHeading',v)),node('div',{class:'section-list'},cards),button('+ Add opportunity',()=>{items.push({title:'',description:'',links:[{label:'',url:''}]});commit();rerender();},'secondary')];
  return [group('Currently',[prop('Heading',obj,'currentlyHeading'),...arrayEditor(obj,'positions','Position',item=>[prop('Text before link',item,'before'),prop('Link name',item,'name'),prop('URL',item,'url')],()=>({before:'',name:'',url:''}))]),group('What I Bring to a Project',opportunities,'Edit or reorder these evergreen opportunities. No dated activity, performances or automatic fallback. Remove all opportunities to hide the section.'),group('Contact',[prop('Instagram',obj.contact,'instagram'),prop('Email (mailto:)',obj.contact,'email'),prop('LinkedIn',obj.contact,'linkedin')]),extra];
 }
 return [extra];
}
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>selectPanel(b.dataset.panel)));$('search').addEventListener('input',renderLibrary);$('new').addEventListener('click',newRecord);$('save').addEventListener('click',()=>save().catch(e=>notice(e.message,'error')));$('preview').addEventListener('click',()=>preview().catch(e=>notice(e.message,'error')));$('home-preview').addEventListener('click',()=>preview(true).catch(e=>notice(e.message,'error')));$('reload').addEventListener('click',()=>reload().catch(e=>notice(e.message,'error')));window.addEventListener('beforeunload',event=>{if(S.dirty){event.preventDefault();event.returnValue='';}});document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='s'){event.preventDefault();save().catch(e=>notice(e.message,'error'));}});reload(true).catch(e=>notice(e.message,'error'));
})();
