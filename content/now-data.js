/* Evergreen homepage opportunities. Old activity fields remain archived in the input data, but are never displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioOpenTo=api;})(globalThis,function(){
'use strict';
const DEFAULT_HEADING='What Sets Me Apart';
const DEFAULT_ITEMS=[
 {title:'From concept to execution',
  description:'I can take on creative commissions and partnerships across the entire process, from concept development, brand and event strategy, and visual and product design to curation and production.\n\nWith over eight years of freelance design and consulting experience internationally, and four years of building UAAD in New York, I bring a design-led perspective to cultural programming, a trusted network of artists and production crews, and experience leading cross-disciplinary and international collaborations. From shaping high-level strategy to hands-on execution, I have both the expertise and the resources to bring a project to life.',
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
