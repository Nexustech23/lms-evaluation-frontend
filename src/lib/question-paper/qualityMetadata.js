// Capture only available generated metadata. A later paper edit keeps its old
// source binding, so the report can require review instead of reusing stale tags.
export function visiblePaperText(html){
 const doc=new DOMParser().parseFromString(html||'','text/html');doc.querySelectorAll('script,style').forEach(n=>n.remove());
 const walk=doc.createTreeWalker(doc.body,4);const parts=[];while(walk.nextNode())parts.push(walk.currentNode.nodeValue);
 return parts.join(' ').replace(/\s+/g,' ').trim();
}
export function qualityPayload(source){
 if(!source?.blueprint)return null;
 if(source.sourceHtml?.length>1000000)return null;
 return {blueprint:source.blueprint,plannedSections:source.plannedSections||source.planned_sections||[],
   ...(source.sourceHtml!=null?{sourceHtml:source.sourceHtml}:{contentHash:source.content_hash})};
}
