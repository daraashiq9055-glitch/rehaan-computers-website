// Approved display order; existing identifiers stay compatible with stored records.
export const studentPrograms=['Computer basics','Notepad','WordPad','MS Word','MS Excel','PowerPoint','MS Access','InPage','Tally Prime','Marg ERP','Photoshop'];
export const programLabel=value=>({'Computer basics':'Computer Basics','MS Excel':'Excel','MS Access':'Access'}[value]||value);

const softwareKey=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases=new Map(Object.entries({
 'computerfundamentals':'computerbasics','microsoftword':'msword','word':'msword',
 'microsoftexcel':'msexcel','excel':'msexcel','mspowerpoint':'powerpoint','microsoftpowerpoint':'powerpoint',
 'microsoftaccess':'msaccess','access':'msaccess','tally':'tallyprime','marg':'margerp','margerp9':'margerp',
 'adobephotoshop':'photoshop'
}));
const ranks=new Map(studentPrograms.map((name,index)=>[softwareKey(name),index]));
const labels=topic=>[softwareKey(topic?.program),softwareKey(topic?.title)];
export const isRetiredProgram=value=>/^(?:microsoft|ms)?outlook\d*$/.test(softwareKey(value));
const rankOf=topic=>{
 for(const label of labels(topic)){const rank=ranks.get(aliases.get(label)||label);if(rank!==undefined)return rank;}
 return undefined;
};
// Order official software without changing custom topic positions, stored history, or topic objects.
export function orderedJourneyRows(topics,{includeRetired=false}={}){
 if(!Array.isArray(topics))return [];
 const rows=topics.flatMap((topic,index)=>{
  if(!topic||typeof topic.title!=='string')return [];
  const retired=isRetiredProgram(topic.program)||isRetiredProgram(topic.title);
  return retired&&!includeRetired?[]:[{topic,index,retired,rank:retired?undefined:rankOf(topic)}];
 });
 const official=rows.filter(row=>row.rank!==undefined).sort((a,b)=>a.rank-b.rank||a.index-b.index);
 let i=0;return rows.map(row=>row.rank===undefined?row:official[i++]);
}
