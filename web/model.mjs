export const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
export const plain=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
export function groups(rows) {
  const all=new Map();
  for(const r of rows){
    const id=r.sheet+'-'+r.scale;
    if(!all.has(id))all.set(id,{id,sheet:r.sheet,scale:r.scale,records:[]});
    all.get(id).records.push(r);
  }
  return [...all.values()].map(s=>{
    s.records.sort((a,b)=>a.year.localeCompare(b.year)||a.id.localeCompare(b.id));
    s.title=[...new Set(s.records.map(r=>r.name))].join(' / ');
    s.search=plain(s.title+' '+s.sheet+' '+s.records.map(r=>r.year).join(' '));
    s.period=[s.records[0].year,s.records.at(-1).year];
    s.multi=s.period[0]!==s.period[1];
    return s;
  }).sort((a,b)=>a.title.localeCompare(b.title,'en-CA'));
}
export function search(sheets,term,scope){
  const parts=term.trim().split(/\s+/).map(plain);
  return sheets.filter(s=>(scope==='all'||(scope==='pairs'?s.multi:s.scale===Number(scope)))&&parts.every(t=>s.search.includes(t)));
}
export function label(record){
  const suffix=record.id.split('_')[2]?.replace('TIFF','').trim();
  return record.year+(suffix?' · '+suffix:'');
}
export function restore(hash,sheets,tours){
  const params=new URLSearchParams(hash.replace(/^#/,''));
  const id=params.get('a')||tours[0].a;
  const selected=sheets.find(s=>s.records.some(r=>r.id===id))||sheets.find(s=>s.records.some(r=>r.id===tours[0].a));
  const a=selected.records.find(r=>r.id===id)||selected.records[0];
  const b=selected.records.find(r=>r.id===params.get('b')&&r.id!==a.id)||selected.records.findLast(r=>r.id!==a.id)||a;
  const tour=tours.find(t=>a.id===t.a&&b.id===t.b);
  const value=(key,def,lo,hi)=>{
    const n=params.get(key);
    return n&&Number.isFinite(+n)?limit(+n,lo,hi):def;
  };
  const [x,y,z]=tour?.view||[.5,.47,1];
  return {selected,a,b,tour,x:value('x',x,-.3,1.3),y:value('y',y,-.3,1.9),z:value('z',z,.18,14),split:value('s',50,0,100),
          dx:value('dx',0,-.6,.6),dy:value('dy',0,-.6,.6),scale:value('k',1,.5,2)};
}
// Frame offsets are measured on a reduced copy. World coordinates use its inner width.
export function geometry(frame,view,w,h,second){
  const [source,left,top,span]=frame;
  const base=w*view.z, factor=second?view.scale:1;
  const dx=second?view.dx:0,dy=second?view.dy:0;
  return {width:source/span*base*factor,left:w/2+base*(dx-view.x-left/span*factor),top:h/2+base*(dy-view.y-top/span*factor)};
}
