()=>{
  const vw=innerWidth, de=document.documentElement;
  const R=e=>{const b=e.getBoundingClientRect();return {l:+b.left.toFixed(1),r:+b.right.toFixed(1),t:+b.top.toFixed(1),b:+b.bottom.toFixed(1)}};
  const pill=document.querySelector('.bb-home:not(.bb-sheet-home)');
  const out={docSW:de.scrollWidth,bodySW:document.body.scrollWidth,vw,pill:null,overlaps:[],sheetHome:null};
  if(pill){ out.pill={...R(pill),display:getComputedStyle(pill).display,text:pill.textContent.trim()};
    const row=pill.parentElement.parentElement;
    const kids=[...row.children].map(c=>({tag:c.tagName.toLowerCase()+(c.className&&typeof c.className==='string'?'.'+c.className.trim().split(/\s+/)[0]:''),...R(c)}));
    for(let i=0;i<kids.length;i++)for(let j=i+1;j<kids.length;j++){const a=kids[i],c=kids[j];
      const x=Math.min(a.r,c.r)-Math.max(a.l,c.l), y=Math.min(a.b,c.b)-Math.max(a.t,c.t);
      if(x>0.5&&y>0.5) out.overlaps.push([a.tag,c.tag,+x.toFixed(1)]);}
    out.row=kids;
  }
  const sh=document.querySelector('.bb-sheet-home');
  if(sh){ const b=sh.getBoundingClientRect(); out.sheetHome={display:getComputedStyle(sh).display,w:+b.width.toFixed(1),href:sh.getAttribute('href')}; }
  out.dates=[...document.querySelectorAll('input[type="date"],input[type="time"]')].map(e=>{
    const par=e.parentElement.getBoundingClientRect(), b=e.getBoundingClientRect();
    return {id:e.id,w:+b.width.toFixed(1),r:+b.right.toFixed(1),parR:+par.right.toFixed(1),sw:e.scrollWidth,cw:e.clientWidth,over:b.right>par.right+0.5};});
  return out;
}
