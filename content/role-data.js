/* Role-specific offerings are optional; legacy role names and throughline remain compatible. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioRoles=api;})(globalThis,function(){
'use strict';
const DEFAULTS={
 'curator':{format:'list',content:'Curatorial concept development and research\nArtist selection, coordination and co-curation\nCollaboration with institutions and creative teams\nExhibition production: venue sourcing, technical planning, crew assembly, project management, installation, execution and deinstallation\nPR and social media communications'},
 'event producer':{format:'list',content:'Concept development, programming and experience design\nVenue research and site visits\nProduction planning, vendor coordination and crew assembly\nFloor plans, run of show and role-specific briefs\nOn-site execution and post-event wrap-up'},
 'visual, brand & product designer':{format:'list',content:'Brand identities and visual systems\nFlyers, editorial and digital design\nUI/UX and web experiences\nPhysical product design\nMy background spans industrial design and transdisciplinary design at Parsons.'},
 'musician':{format:'prose',content:'I’m drawn to how sound can alter the way we experience a physical space. Through live flute and Ableton-based processing, I transform acoustic gestures into layered electronic textures that evoke longing, tenderness and hope.'}
};
function read(home={}){
 if(Array.isArray(home.roleOfferings))return home.roleOfferings.map(item=>({...item}));
 return (Array.isArray(home.roles)?home.roles:[]).map((title,index)=>({id:'role-'+(index+1),title,...(DEFAULTS[String(title).trim().toLowerCase()]||{format:'prose',content:''})}));
}
return {read};
});
