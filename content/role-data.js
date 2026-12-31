/* Role-specific offerings are optional; legacy role names and throughline remain compatible. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioRoles=api;})(globalThis,function(){
'use strict';
const DEFAULTS={
 'curator':{format:'prose',content:'I develop concepts, programs and experiences, select and coordinate artists, and lead exhibition production from venue scouting, site visits and technical planning to budgeting, crew assembly, installation and deinstallation. I also handle PR and visual communications and collaborate with co-curators and cross-disciplinary teams.'},
 'event producer':{format:'prose',content:'I develop concepts, programs and experiences, scout venues and conduct site visits. I manage budgets, vendors and production crews, build production systems, templates and workbooks, and oversee on-site execution and post-event wrap-up.'},
 'visual, brand & product designer':{format:'prose',content:'I work across brand strategy and visual identity, campaigns, flyers and editorial design, UI/UX and digital experiences, and physical product design.'},
 'musician':{format:'prose',content:'I explore how sound can alter the way we experience physical space. Through live flute and Ableton-based processing, I transform acoustic gestures into evolving electronic textures, evoking longing, tenderness and hope.'}
};
function read(home={}){
 if(Array.isArray(home.roleOfferings))return home.roleOfferings.map(item=>({...item}));
 return (Array.isArray(home.roles)?home.roles:[]).map((title,index)=>({id:'role-'+(index+1),title,...(DEFAULTS[String(title).trim().toLowerCase()]||{format:'prose',content:''})}));
}
const DEFAULT_SUMMARY='I bring nine years of international design and consulting experience and nearly five years of building UAAD in New York. With a strong network of artists and production crews, I connect brand and product objectives with cultural programming and lead projects from strategy to on-site production.';
function summary(home={}){return typeof home.offerSummary==='string'?home.offerSummary:DEFAULT_SUMMARY;}
return {read,summary};
});
