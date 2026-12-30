/* Evergreen homepage opportunities. Old activity fields remain archived in the input data, but are never displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioOpenTo=api;})(globalThis,function(){
'use strict';
const DEFAULT_HEADING='What I’m Open To';
const DEFAULT_ITEMS=[
 {title:'From concept to execution',
  description:'Creative commissions and partnerships that bring design, curation and production together, from initial concept and visual identity to programming, technical planning and execution.\n\nHaving built UAAD in New York over the past four years, I bring a trusted network of artists and production crews, experience leading cross-disciplinary and international collaborations, and a design background that allows me to approach cultural experiences from both a creative and a brand/product perspective. I can also take on visual, brand and product design independently.',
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
