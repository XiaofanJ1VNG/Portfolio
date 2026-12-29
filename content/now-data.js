/* Portfolio homepage selection; source dates and labels are always kept intact. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioNow=api;})(globalThis,function(){
'use strict';
const DAY=86400000,months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function day(value){
  if(typeof value!=='string')return null;
  const text=value.trim();let match=text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(match){const d=Date.UTC(+match[1],+match[2]-1,+match[3]);return new Date(d).toISOString().slice(0,10)===text?d:null;}
  match=text.match(/^([A-Za-z]+)\s+(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?,?\s+(\d{4})$/);
  if(!match)return null;const m=months.indexOf(match[1].slice(0,3).toLowerCase()),n=+(match[3]||match[2]),year=+match[4];if(m<0)return null;
  const stamp=Date.UTC(year,m,n);return new Date(stamp).getUTCMonth()===m?stamp:null;
}
function rankProject(p){
  const d=day(p.date);if(d!==null)return d;
  const m=String(p.date||'').match(/^([A-Za-z]+)\s+(\d{4})$/);if(m){const month=months.indexOf(m[1].slice(0,3).toLowerCase());if(month>=0)return Date.UTC(+m[2],month,1);}
  const year=String(p.year||'').match(/^\d{4}/);return year?Date.UTC(+year[0],0,1):null;
}
function select(config,shows,projects,today=new Date()){
  const manual=Array.isArray(config.nowItems)?config.nowItems:[];
  if(config.nowMode!=='auto')return {heading:config.nowHeading,items:manual};
  const now=Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),today.getUTCDate()),recent=now-45*DAY,horizon=now+120*DAY;
  const inWindow=item=>{const n=day(item.date);return n!==null&&n>=recent&&n<=horizon;};
  const key=item=>String(item.url||item.title||'').trim().toLowerCase(),seen=new Set(),items=[];
  function add(item){const k=key(item);if(!k||seen.has(k)||items.length>=3)return;seen.add(k);items.push(item);}
  manual.filter(item=>item.pinned===true).forEach(add);
  manual.filter(item=>!item.pinned&&inWindow(item)).forEach(add);
  (shows||[]).filter(inWindow).slice().sort((a,b)=>{const x=day(a.date),y=day(b.date),fx=x>=now,fy=y>=now;return fx!==fy?fx?-1:1:fx?x-y:y-x;}).forEach(item=>add({title:item.title,date:item.date,url:item.url||'#music',tag:'Performance'}));
  if(items.length)return {heading:config.nowHeading,items};
  const evergreen=Array.isArray(config.evergreenItems)?config.evergreenItems:[];
  if(evergreen.length)return {heading:config.fallbackHeading||'Explore my work',items:evergreen};
  const pastProjects=(projects||[]).map(p=>({p,rank:rankProject(p)})).filter(x=>x.rank!==null&&x.rank<=now).sort((a,b)=>b.rank-a.rank);
  const candidates=[...pastProjects.map(({p,rank})=>({rank,item:{date:p.date||p.year,title:p.title,url:'#project/'+p.slug,tag:Array.isArray(p.tags)?(p.tags[0]||p.category):(p.tag||p.category)}})),...(shows||[]).map(p=>({rank:day(p.date),item:{date:p.date,title:p.title,url:p.url||'#music',tag:'Performance'}})).filter(x=>x.rank!==null&&x.rank<=now)].sort((a,b)=>b.rank-a.rank);
  candidates.forEach(({item})=>add(item));
  if(!items.length)return {heading:config.fallbackHeading||'Explore my work',items:[]};
  return {heading:config.fallbackHeading||'Recent work',items};
}
return {day,rankProject,select};
});
