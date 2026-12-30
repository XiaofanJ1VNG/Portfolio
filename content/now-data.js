/* Evergreen homepage opportunities. Old activity fields remain archived in the input data, but are never displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioOpenTo=api;})(globalThis,function(){
'use strict';
const DEFAULT_HEADING='What I’m Open To';
const DEFAULT_ITEMS=[
 {title:'Curatorial Partnerships',description:'Artist-led exhibitions, institutional collaborations and curatorial commissions.',url:'#curation',cta:'View curatorial projects'},
 {title:'Event Production',description:'Product launches, cultural programs and creative gatherings.',url:'#event',cta:'View production projects'},
 {title:'Performance Bookings',description:'Live audiovisual sets, experimental music programs and interdisciplinary collaborations.',url:'#music',cta:'Explore my music'}
];
function read(config={}){
 const heading=typeof config.openToHeading==='string'?config.openToHeading:DEFAULT_HEADING;
 // An explicitly empty list stays empty. Never infer or re-add old dated work.
 const items=Array.isArray(config.opportunities)?config.opportunities:DEFAULT_ITEMS;
 return {heading,items:items.map(item=>({...item}))};
}
return {read,DEFAULT_HEADING};
});
