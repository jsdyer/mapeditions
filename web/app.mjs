import {groups,search,label,restore,geometry,limit} from './model.mjs';

const $=id=>document.getElementById(id);
const read=async path=>{
  const response=await fetch(path);
  if(!response.ok)throw new Error('Missing index');
  return response.json();
};
const remote=r=>'https://topomaps.scholarsportal.info/map-images/'+encodeURIComponent(r.id)+'.jpg';
const local=r=>'./previews/'+encodeURIComponent(r.id)+'.jpg';
const asCount=n=>n.toLocaleString('en-CA');
const choices=['dx','dy','scale'];
const set=(id,text)=>{$(id).textContent=text};
const stage=$('stage');
const compact=matchMedia('(max-width:860px)');
const setFilters = open => $('filter').setAttribute('aria-expanded',String(open));
$('filter').onclick=()=>setFilters($('filter').getAttribute('aria-expanded')!=='true');
$('q').addEventListener('input',()=>setFilters(true));
$('q').addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!compact.matches||!$('empty').hidden||e.isComposing)return;
  setFilters(false);
  $('viewer').focus();
});
let current,serial=0,ready=false,active=null;
const toHash=(a,b)=>new URLSearchParams({a,b}).toString();

function updateLink(){
  const p=new URLSearchParams({a:current.a.id,b:current.b.id});
  for(const key of ['x','y','z','dx','dy','scale','split']){
    p.set(key==='split'?'s':key==='scale'?'k':key, +current[key].toFixed(4));
  }
  $('share').href='#'+p;
  if(location.hash!=='#'+p)history.replaceState(null,'','#'+p);
}

function paint(){
  if(!current)return;
  const {a,b,x,y,z,split}=current;
  const w=stage.clientWidth,h=stage.clientHeight;
  const single=a.id===b.id;
  const fraction=single?100:split;
  $('edge').hidden=single||!ready;
  document.querySelector('.drag-tip').hidden=single||!ready||split!==50;
  const zoom=Number(z.toFixed(2))+'×';
  if($('zoom-level').textContent!==zoom)set('zoom-level',zoom);
  $('edge').style.left=fraction+'%';
  $('left').style.clipPath='inset(0 '+(100-fraction)+'% 0 0)';
  $('right').style.clipPath='inset(0 0 0 '+fraction+'%)';
  $('first').hidden=!ready||fraction<15;
  $('last').hidden=!ready||fraction>85;
  $('split').value=fraction;
  $('split').setAttribute('aria-valuetext',a.year+' covers '+fraction+' percent');
  for(const [i,key] of ['left','right'].entries()){
    const img=$(key).firstElementChild;
    if(!img) continue;
    const frame=current.tour?.frames[i]||[1,0,0,1];
    const g=geometry(frame,{...current,x,y,z},w,h,i===1);
    img.style.width=g.width+'px';
    img.style.transform='translate3d('+g.left+'px,'+g.top+'px,0)';
  }
}

function change(values){
  Object.assign(current,values);
  current.x=limit(current.x,-.3,1.3);
  current.y=limit(current.y,-.3,1.9);
  current.z=limit(current.z,.18,14);
  paint();
}
function apply(values){change(values);updateLink()}
function zoom(amount){apply({z:current.z*amount})}

function init(index,tours){
  const sheets=groups(index.records);
  const previews=new Set(tours.flatMap(t=>[t.a,t.b]));
  const dates=index.records.map(r=>+r.year.slice(0,4));
  set('period',Math.min(...dates)+'–'+Math.max(...dates));
  document.querySelector('.lookup').hidden=false;
  set('stats',asCount(dates.length)+' scans · '+sheets.length+' sheet groups · '+sheets.filter(s=>s.multi).length+
     ' with multiple years · '+Math.min(...dates)+'–'+Math.max(...dates)+' · Catalogue captured '+index.checked+'.');
  $('app').hidden=false;
  $('loading').hidden=true;
  for(const t of tours){
    const b=document.createElement('button');
    const years=document.createElement('small');
    const scans=sheets.find(s=>s.records.some(r=>r.id===t.a))?.records;
    const labels=[t.a,t.b].map(id=>scans?.find(r=>r.id===id)?.year);
    years.textContent=labels.every(Boolean)?labels.join('–'):'';
    b.append(t.title,years);
    b.setAttribute('aria-label',t.title);
    if(years.textContent)b.setAttribute('aria-description',years.textContent);
    b.dataset.id=t.a;
    b.onclick=()=>{
      clearSearch();
      open(toHash(t.a,t.b));
      setFilters(false);
      if(compact.matches)$('viewer').scrollIntoView({block:'start'});
    };
    $('tours').append(b);
  }

  function clearSearch(){$('q').value='';$('scope').value='all'}
  function results(select=false){
    const list=search(sheets,$('q').value,$('scope').value);
    set('results',list.length+' matching '+(list.length===1?'sheet':'sheets'));
    $('sheet').replaceChildren(...list.map(s=>new Option(s.title+' · '+s.sheet+' · '+s.period.filter((v,i,a)=>a.indexOf(v)===i).join('–'),s.id)));
    $('sheet').disabled=!list.length;
    $('empty').hidden=!!list.length;
    if(!list.length)return;
    if(select)pick(list[0]);
    else $('sheet').value=current.selected.id;
  }
  function pick(s){
    const tour=tours.find(t=>s.records.some(r=>r.id===t.a));
    const yr=$('q').value.match(/\b19\d\d\b/)?.[0];
    const focus=yr&&s.records.find(r=>r.year.includes(yr));
    const a=focus?.id||tour?.a||s.records[0].id;
    const b=focus? s.records.findLast(r=>r.id!==a)?.id:tour?.b||s.records.at(-1).id;
    open(toHash(a,b||a));
  }
  $('q').oninput=$('scope').onchange=()=>results(true);
  $('clear').onclick=()=>{clearSearch();results();$('q').focus()};
  $('sheet').onchange=()=>pick(sheets.find(s=>s.id===$('sheet').value));
  for(const key of ['a','b'])$(key).onchange=()=>{
    let a=$('a').value,b=$('b').value;
    if(a===b){if(key==='a')b=current.a.id;else a=current.b.id}
    open(toHash(a,b));
  };

  function open(hash){
    const rev=++serial;
    ready=false;active=null;
    current=restore(hash,sheets,tours);
    const {a,b,tour,selected}=current;
    const single=a.id===b.id;
    const hasRemote=!previews.has(a.id)||!previews.has(b.id);
    const ordered=single?[a]:[a,b];
    for(const k of ['left','right'])$(k).replaceChildren();
    results();
    for(const t of $('tours').querySelectorAll('button'))t.setAttribute('aria-pressed',String(t.dataset.id===tour?.a));
    set('place',selected.title);
    const years=Math.abs(+a.year.slice(0,4)- +b.year.slice(0,4));
    const gap=a.year.length===4&&b.year.length===4&&years>0?' · '+years+' year'+(years===1?'':'s')+' apart':'';
    set('meta','Sheet '+a.sheet+' · 1:'+asCount(a.scale)+gap);
    set('first',label(a));set('last',label(b));set('show-a',label(a));set('show-b',label(b));
    $('show-a').setAttribute('aria-label','Show left scan only · '+label(a));
    $('show-b').setAttribute('aria-label','Show right scan only · '+label(b));
    for(const key of ['a','b']){
      $(key).replaceChildren(...selected.records.map(r=>new Option(label(r),r.id)));
      $(key).value=current[key].id;
      $(key).disabled=single;
    }
    for(const key of ['divider','b-label','adjust'])$(key).hidden=single;
    $('adjust').open=false;
    set('story',tour?.story||(single?'Only one edition is indexed for this area and scale. Zoom in to inspect its details.':
      'These are full sheets. Use “Align a landmark” to match a road crossing or bend in a river. The mapped areas can differ even when the sheet number matches.'));
    set('help',(single?'':'Move the divider or use the slider. ')+
      'Drag the map or press an arrow key to pan. Use + and − to zoom.');
    $('links').replaceChildren();
    for(const r of ordered){
      const link=document.createElement('a');
      link.href=remote(r);link.target='_blank';link.rel='noopener noreferrer';
      link.textContent=r.name+' · '+r.sheet+' · 1:'+asCount(r.scale)+' · '+label(r);
      $('links').append(link);
    }
    for(const k of choices)$(k).value=current[k]*1000;
    $('cover').hidden=false;
    $('load').hidden=true;
    paint();updateLink();

    function load(){
      $('load').hidden=true;
      set('message','Opening '+ordered.map(label).join(' and ')+'…');
      const tasks=ordered.map((r,i)=>{
        const img=new Image();
        img.alt=r.name+' map, '+label(r)+' · sheet '+r.sheet;
        img.draggable=false;img.referrerPolicy='no-referrer';
        const loaded=new Promise((resolve,reject)=>{
          img.onload=()=>resolve(img);
          img.onerror=reject;
        });
        img.src=previews.has(r.id)?local(r):remote(r);
        return loaded;
      });
      Promise.all(tasks).then(images=>{
        if(rev!==serial)return;
        images.forEach((img,i)=>$(i?'right':'left').append(img));
        ready=true;
        $('cover').hidden=true;
        paint();
      }).catch(()=>{
        if(rev!==serial)return;
        set('message','The scan could not open. Try its original link below or choose a guided comparison.');
        set('load','Retry');$('load').hidden=false;
      });
    }
    $('load').onclick=load;
    if(!hasRemote)load();
    else{
      set('message','Open '+ordered.map(label).join(' and ')+' from Scholars Portal? Full map files can exceed 20 MB each. Your search text stays here.');
      set('load',single?'Load scan':'Load comparison');$('load').hidden=false;
    }
  }
  function reset(){open(toHash(current.a.id,current.b.id))}
  $('split').oninput=()=>apply({split:+$('split').value});
  $('show-a').onclick=()=>apply({split:100});
  $('show-b').onclick=()=>apply({split:0});
  $('more').onclick=()=>zoom(1.45);$('less').onclick=()=>zoom(1/1.45);
  $('reset').onclick=reset;
  $('fit').onclick=()=>{
    if(!ready)return;
    const images=stage.querySelectorAll('img');
    const extents=[...images].map((img,i)=>{
      const [source,left,top,span]=current.tour?.frames[i]||[1,0,0,1];
      return [-left/span,-top/span,(source-left)/span,(img.naturalHeight/img.naturalWidth*source-top)/span];
    });
    const [x0,y0,x1,y1]=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...extents.map(e=>e[i])));
    apply({x:(x0+x1)/2,y:(y0+y1)/2,z:.98*Math.min(1/(x1-x0),stage.clientHeight/stage.clientWidth/(y1-y0))});
  };
  for(const k of choices)$(k).oninput=()=>apply({[k]:+$(k).value/1000});
  $('undo').onclick=()=>{
    apply({dx:0,dy:0,scale:1});
    for(const k of choices)$(k).value=current[k]*1000;
  };
  // Page navigation and shareable map state both use fragments. Move to
  // sections without changing the selected sheets, position or alignment.
  const anchors=['#main','#viewer','#q','#originals','#sources'];
  function visit(anchor){
    const target=$(anchor.slice(1));
    target.focus({preventScroll:true});
    target.scrollIntoView({block:anchor==='#q'?'center':'start'});
  }
  for(const anchor of anchors){
    document.querySelector('a[href="'+anchor+'"]').addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      visit(anchor);
    });
  }
  window.addEventListener('hashchange',()=>{
    if(anchors.includes(location.hash)){
      visit(location.hash);updateLink();
    }else{clearSearch();open(location.hash)}
  });
  const firstHash=location.hash;
  open(firstHash);
  if(anchors.includes(firstHash))visit(firstHash);
}
// Reuse the same map and controls so expanding never fetches another scan.
const expanded=$('expanded'),expand=$('expand'),desk=document.querySelector('.desk');
if(typeof expanded.showModal==='function'){
  expand.hidden=false;
  expand.onclick=()=>{
    if(expanded.open){expanded.close();return}
    expanded.append(desk);
    expand.querySelector('span').textContent='Close';
    expanded.showModal();
    expand.focus({preventScroll:true});
    paint();
  };
  expanded.onclose=()=>{
    $('viewer').append(desk);
    expand.querySelector('span').textContent='Expand';
    expand.focus({preventScroll:true});
    paint();
  };
}
stage.onpointerdown=e=>{
  if(!ready||active||!e.isPrimary||e.button!==0)return;
  stage.setPointerCapture(e.pointerId);
  active={x:e.clientX,y:e.clientY,sx:current.x,sy:current.y,slider:!!e.target.closest('#edge'),id:e.pointerId};
};
stage.onpointermove=e=>{
  if(!active||active.id!==e.pointerId)return;
  const d=stage.clientWidth*current.z;
  if(active.slider)change({split:limit(Math.round(100*(e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth),0,100)});
  else change({x:active.sx+(active.x-e.clientX)/d,y:active.sy+(active.y-e.clientY)/d});
};
stage.onlostpointercapture=()=>{if(active){active=null;updateLink()}};
stage.onkeydown=e=>{
  if(!ready)return;
  const jump=.08/current.z;
  const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(moves[e.key]){
    e.preventDefault();
    const [dx,dy]=moves[e.key];
    apply({x:current.x+dx*jump,y:current.y+dy*jump});
  }else if(e.key==='+'||e.key==='=')zoom(1.45);
  else if(e.key==='-')zoom(1/1.45);
};
new ResizeObserver(paint).observe(stage);
Promise.all([read('./catalogue.json'),read('./tours.json')]).then(args=>init(...args)).catch(()=>{
  $('loading').hidden=false;
  set('loading','The saved catalogue could not open. Reload or use the OCUL collection below.');
});
