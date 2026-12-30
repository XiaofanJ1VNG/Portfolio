/* Evergreen homepage opportunities. Old activity fields remain archived in the input data, but are never displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioOpenTo=api;})(globalThis,function(){
'use strict';
const DEFAULT_HEADING='What I’m Open To';
const DEFAULT_ITEMS=[
 {title:'Curatorial Partnerships',description:'Open to curating exhibitions and collaborating on artist-led or institutional initiatives.',url:'#curation',cta:'View curatorial projects'},
 {title:'Event Production',description:'Available for event production, from concept development and venue research to planning, team coordination and on-site execution.',url:'#event',cta:'View production projects'},
 {title:'Performance Bookings',description:'Open to bookings for live flute, electronic music and audiovisual performances.',url:'#music',cta:'Explore my music'}
];
function read(config={}){
 const heading=typeof config.openToHeading==='string'?config.openToHeading:DEFAULT_HEADING;
 // An explicitly empty list stays empty. Never infer or re-add old dated work.
 const items=Array.isArray(config.opportunities)?config.opportunities:DEFAULT_ITEMS;
 return {heading,items:items.map(item=>({...item}))};
}
return {read,DEFAULT_HEADING};
});
