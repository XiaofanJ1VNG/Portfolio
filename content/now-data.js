/* Evergreen homepage opportunities. Old activity fields remain archived in the input data, but are never displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioOpenTo=api;})(globalThis,function(){
'use strict';
const DEFAULT_HEADING='What I Bring to a Project';
const DEFAULT_ITEMS=[
 {title:'From concept to execution',
  description:'I help brands and cultural organizations develop and deliver creative projects by combining brand strategy, visual and product design, curatorial programming, and event production.\n\nI bring nine years of international design and consulting experience and nearly five years of building UAAD in New York, where I’ve developed a strong network of artists, production crews, and creative collaborators. I can connect brand and product objectives with cultural programming, assemble the right team, and lead projects from strategy through on-the-ground execution.',
  links:[{label:'View curatorial projects',url:'#curation'},{label:'View production projects',url:'#event'},{label:'View design projects',url:'#design'}]}
];
function read(config={}){
 const heading=typeof config.openToHeading==='string'?config.openToHeading:DEFAULT_HEADING;
 // An explicitly empty list stays empty. Never infer or re-add old dated work.
 const items=Array.isArray(config.opportunities)?config.opportunities:DEFAULT_ITEMS;
 return {heading,items:items.map(item=>({...item,...(Array.isArray(item.links)?{links:item.links.map(link=>({...link}))}:{})}))};
}
return {read,DEFAULT_HEADING};
});
