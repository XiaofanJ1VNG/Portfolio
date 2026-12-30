/* Homepage positioning. Older activity and opportunity records remain preserved, but only their descriptions are displayed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PortfolioOpenTo=api;})(globalThis,function(){
'use strict';
const DEFAULT_HEADING='What I Bring';
const DEFAULT_TEXT='I help brands and cultural organizations develop and deliver creative projects by combining brand strategy, visual and product design, curatorial programming, and event production.\n\nI bring nine years of international design and consulting experience and nearly five years of building UAAD in New York, where I’ve developed a strong network of artists, production crews, and creative collaborators. I can connect brand and product objectives with cultural programming, assemble the right team, and lead projects from strategy through on-the-ground execution.';
function read(config={}){
 const heading=typeof config.openToHeading==='string'?config.openToHeading:DEFAULT_HEADING;
 const text=typeof config.positioningText==='string'?config.positioningText:
   Array.isArray(config.opportunities)?config.opportunities.map(item=>String(item.description||'')).filter(Boolean).join('\n\n'):DEFAULT_TEXT;
 return {heading,text};
}
return {read,DEFAULT_HEADING};
});
