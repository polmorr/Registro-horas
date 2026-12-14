/* Mis horas — app de registro de horas. Sin dependencias externas. */
"use strict";
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NF=(()=>{try{return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2,useGrouping:'always'})}catch(e){return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2})}})();
const eur=n=>{n=Math.round((n||0)*100)/100;return NF.format(n).replace(/,(\d)(?=\s*€)/,',$10')};
const ICO={partido:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8"/>',concierto:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',evento:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',otro:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'};
const tk=e=>{const t=String(e.tipo||'').toLowerCase();return ICO[t]?t:'otro'};
const badge=e=>`<span class="bdg"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[tk(e)]}</svg></span>`;
const fh=h=>(Math.round(h*100)/100).toLocaleString('es-ES',{maximumFractionDigits:2})+' h';
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DS=['dom','lun','mar','mié','jue','vie','sáb'];
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fd=s=>{const d=pd(s);return DS[d.getDay()]+' '+d.getDate()+' '+MES[d.getMonth()].slice(0,3)};
const monthName=k=>{const[y,m]=k.split('-');return MES[+m-1]+' '+y};
const TIPOS=[['montaje','Montaje'],['evento','Evento / partido'],['desmontaje','Desmontaje'],['otro','Otro']];
const tipoL=t=>(TIPOS.find(x=>x[0]===t)||TIPOS[3])[1];

const SEED=Array.isArray(window.SEED)?window.SEED:[];
let EV={},SET={tarifa:''},open=new Set(),filtro='todos',anio=today().slice(0,4),importing=0;
const mins=t=>{const[h,m]=String(t).split(':').map(Number);return h*60+m};
const dayH=d=>{if(!d.in||!d.out)return 0;let a=mins(d.in),b=mins(d.out);if(b<=a)b+=1440;return Math.max(0,b-a-(+d.pausa||0))/60};
const days=e=>(e.days||[]).slice().sort((a,b)=>(a.date+a.in).localeCompare(b.date+b.in));
const evH=e=>(e.days||[]).reduce((s,d)=>s+dayH(d),0);
const rate=e=>e.tarifa!==''&&e.tarifa!=null&&!isNaN(+e.tarifa)?+e.tarifa:(+SET.tarifa||0);
const evA=e=>evH(e)*rate(e)+(+e.extra||0);
// Mes del evento: el mes con más días; si empatan, el primero (el mes en que empieza)
const monthOf=e=>{const ds=(e.days||[]).map(d=>d.date).filter(Boolean);if(!ds.length)return(e.created||today()).slice(0,7);const c={};ds.forEach(d=>{const k=d.slice(0,7);c[k]=(c[k]||0)+1});const mx=Math.max(...Object.values(c));return Object.keys(c).filter(k=>c[k]===mx).sort()[0]};
const yearOf=e=>monthOf(e).slice(0,4);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

let tt;const toast=(m,al,fn,ms)=>{const t=$('#toast');t.textContent=m;t.classList.toggle('act',!!al);if(al){const b=document.createElement('button');b.type='button';b.textContent=al;b.onclick=()=>{t.classList.remove('on','act');clearTimeout(tt);fn()};t.append(b)}t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on','act'),ms||(al?7000:2600))};
const clean=o=>JSON.parse(JSON.stringify(o));

// ---------- Almacenamiento en el dispositivo: IndexedDB (principal) + localStorage (respaldo) ----------
const LS_KEY='horas-v1',DB_NAME='mis-horas',STORE='kv';
let idb=null,saveT=null,persisted=false,dirty=false;
function idbOpen(){return new Promise((res,rej)=>{try{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
function idbGet(k){return new Promise((res,rej)=>{const q=idb.transaction(STORE).objectStore(STORE).get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
function idbSet(k,v){return new Promise((res,rej)=>{const tx=idb.transaction(STORE,'readwrite');tx.objectStore(STORE).put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)})}
const snapshot=()=>({v:1,ev:EV,set:SET,saved:new Date().toISOString()});
async function saveNow(){
  clearTimeout(saveT);if(!dirty)return;dirty=false;const st=clean(snapshot());let ok=false;
  try{localStorage.setItem(LS_KEY,JSON.stringify(st));ok=true}catch(e){}
  if(idb){try{await idbSet('state',st);ok=true}catch(e){}}
  if(!ok)toast('No se pudo guardar en este dispositivo');
}
function persist(){dirty=true;clearTimeout(saveT);saveT=setTimeout(saveNow,120)}
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveNow()});
addEventListener('pagehide',()=>saveNow());

function putEv(e){EV[e.id]=e;render();persist()}
function delEv(id){delete EV[id];open.delete(id);render();persist()}
function putSet(){render();persist()}

function render(){
  const list=Object.values(EV);
  const years=[...new Set(list.map(yearOf).concat(today().slice(0,4)))].sort().reverse();
  if(anio!=='todos'&&!years.includes(anio))anio=years[0];
  const shown=list.filter(e=>(anio==='todos'||yearOf(e)===anio)&&(filtro==='todos'||(filtro==='pend'?!e.pagado:e.pagado)));
  const g={};shown.forEach(e=>{(g[monthOf(e)]=g[monthOf(e)]||[]).push(e)});
  const ks=Object.keys(g).sort().reverse();
  $('#yrs').innerHTML=years.concat('todos').map(y=>`<button type="button" data-y="${esc(y)}" aria-pressed="${y===anio}">${y==='todos'?'Todos':esc(y)}</button>`).join('');
  $('#months').innerHTML=ks.map(k=>`<button type="button" data-m="${esc(k)}">${esc(anio==='todos'?monthName(k):MES[+k.slice(5)-1])}</button>`).join('');
  const impB=(!SET.imported&&SEED.length)?`<div class="imp"><p><b>${SEED.length} eventos listos para importar</b>Oct. 2025 – dic. 2026</p><button class="btn" type="button" id="doImp"${importing?' disabled':''}>${importing?'Importando… '+importing+'/'+SEED.length:'Importar historial'}</button></div>`:'';
  renderTot(list,years);renderCal(list);
  const yrH='';
  if(!list.length){$('#list').innerHTML=impB+`<div class="empty"><h2>Aún no hay eventos</h2><p>Pulsa <b>+ Nuevo evento</b> y añade sus días.</p></div>`;return}
  if(!ks.length){$('#list').innerHTML=impB+yrH+`<div class="empty"><h2>Nada por aquí</h2><p>Sin eventos ${filtro==='pend'?'pendientes':filtro==='pag'?'pagados':''} ${anio==='todos'?'':'en '+esc(anio)}</p></div>`;return}
  $('#list').innerHTML=impB+yrH+ks.map(k=>{
    const es=g[k].sort((a,b)=>((days(a)[0]||{}).date||a.created||'').localeCompare((days(b)[0]||{}).date||b.created||''));
    return `<section class="mon" id="m-${esc(k)}"><div class="monh"><h2>${esc(anio==='todos'?monthName(k):MES[+k.slice(5)-1])}</h2><span>${es.length}</span></div>${es.map(card).join('')}</section>`}).join('');
}

function renderTot(list,years){
  const sum=(l,f)=>l.reduce((s,e)=>s+f(e),0);
  const pend=list.filter(e=>!e.pagado).sort((a,b)=>monthOf(a).localeCompare(monthOf(b)));
  const yl=anio==='todos'?list:list.filter(e=>yearOf(e)===anio);
  const cm=today().slice(0,7);
  const mg={};yl.forEach(e=>{(mg[monthOf(e)]=mg[monthOf(e)]||[]).push(e)});
  const mk=Object.keys(mg).sort().reverse();
  const mx=Math.max(1,...mk.map(k=>sum(mg[k],evA)));
  if(document.activeElement&&document.activeElement.id==='tarifa')return;
  const yp=yl.filter(e=>!e.pagado);
  CH=[];if(mk.length){const asc=mk.slice().reverse();let [y,m]=asc[0].split('-').map(Number);const end=asc[asc.length-1];
    for(let g=0;g<240;g++){const k=y+'-'+pad(m);const l=mg[k]||[];CH.push({k,paid:sum(l.filter(e=>e.pagado),evA),pend:sum(l.filter(e=>!e.pagado),evA),h:sum(l,evH),n:l.length});if(k===end)break;m++;if(m>12){m=1;y++}}}
  $('#tot').innerHTML=`<div class="tgrid">
    <div class="tc pend"><span>Pendiente de cobrar${anio==='todos'?'':' · '+esc(anio)}</span><b>${eur(sum(yp,evA))}</b><span>${yp.length?yp.length+(yp.length===1?' evento':' eventos'):'Todo cobrado'}</span></div>
    <div class="tc cob"><span>Cobrado</span><b>${eur(sum(yl.filter(e=>e.pagado),evA))}</b></div>
    <div class="tc all"><span>Total</span><b>${eur(sum(yl,evA))}</b></div>
    <div class="tc hrs"><span>Horas</span><b>${fh(sum(yl,evH))}</b></div>
    <div class="tc"><span>Horas en ${MES[+cm.slice(5)-1]}</span><b>${fh(sum(list.filter(e=>monthOf(e)===cm),evH))}</b></div>
  </div>
  ${pend.length?`<h3 class="th">Por cobrar</h3><div class="pl">${pend.map(e=>`<div class="pi t-${tk(e)}">${badge(e)}<div>${esc(e.nombre)}<small>${esc(monthName(monthOf(e)))}</small></div><b>${eur(evA(e))}</b></div>`).join('')}</div>`:''}
  ${yl.length?medias(yl):''}
  ${mk.length?`<h3 class="th">Mes a mes${anio==='todos'?'':' · '+esc(anio)}</h3><div class="box"><div class="chh"><div class="leg" id="cleg" style="margin:0"></div><div class="seg" role="group" aria-label="Ver"><button type="button" data-cm="eur" aria-pressed="${cmode==='eur'}">Dinero</button><button type="button" data-cm="h" aria-pressed="${cmode==='h'}">Horas</button></div></div><div class="fig"><svg id="mchart" role="img" aria-label="Gráfico por meses"></svg></div><p class="cap" id="ccap"></p></div>`:''}
  ${yl.length?tipos(yl):''}
  ${years.length>1?`<h3 class="th">Por años</h3><div class="yg">${years.map(y=>{const l=list.filter(e=>yearOf(e)===y),p=sum(l.filter(e=>!e.pagado),evA);return `<div class="yc"><h3>${esc(y)}</h3><b>${eur(sum(l,evA))}</b><p>${fh(sum(l,evH))} · ${l.length} eventos</p>${p>0?`<span class="pp">Pendiente ${eur(p)}</span>`:''}</div>`}).join('')}</div>`:''}
  <div class="tset"><h3>Ajustes</h3><label>Tarifa por defecto (€/h)<input id="tarifa" type="number" min="0" step="0.5" inputmode="decimal" placeholder="0" value="${esc(SET.tarifa??'')}"></label></div>
  <div class="tset"><h3>Copias de seguridad</h3><p>Tus datos se guardan solo en este dispositivo${persisted?', en almacenamiento persistente':''}. Haz una copia de vez en cuando para no perderlos si cambias de móvil o borras la app.${SET.lastBackup?' Última copia: '+esc(fd(SET.lastBackup))+'.':''}</p>
  <div class="row"><button class="btn solid" id="bkOut" type="button">Exportar copia</button><button class="btn" id="bkIn" type="button">Importar copia</button></div></div>
  <div class="tset"><h3>Exportar a Excel</h3><div class="row"><button class="btn" id="csvDl" type="button">Descargar CSV</button><button class="btn" id="csv" type="button">Copiar CSV</button></div></div>
  ${installBox()}`;
  const sv=$('#mchart');if(sv){ro.disconnect();ro.observe(sv);drawChart()}
}
let CH=[],cmode='eur';
const ro=new ResizeObserver(()=>drawChart());
function drawChart(){
  const s=$('#mchart');if(!s||!CH.length)return;
  const W=s.clientWidth,H=s.clientHeight;if(!W||!H)return;
  const E=cmode==='eur',val=d=>E?d.paid+d.pend:d.h;
  const act=CH.filter(d=>d.n>0),avg=act.length?act.reduce((a,d)=>a+val(d),0)/act.length:0;
  const mx=Math.max(1,avg,...CH.map(val))*1.12;
  const pl=4,pr=4,pt=18,pb=24,iw=W-pl-pr,ih=H-pt-pb,n=CH.length,slot=iw/n,bw=Math.min(46,slot*.66);
  const y=v=>pt+ih-v/mx*ih,narrow=W<520||slot<30;
  let o=`<line class="ax" x1="${pl}" x2="${W-pr}" y1="${pt+ih}" y2="${pt+ih}"/>`;
  CH.forEach((d,i)=>{const x=pl+slot*i+(slot-bw)/2,mi=+d.k.slice(5)-1;
    const lab=narrow?MES[mi][0].toUpperCase():MES[mi].slice(0,3);
    const tip=`${monthName(d.k)}: ${E?eur(val(d)):fh(d.h)}`;
    if(E){const hp=d.paid/mx*ih,hy=d.pend/mx*ih;
      o+=`<g><title>${esc(tip)}</title><rect class="cg" x="${x}" y="${pt+ih-hp}" width="${bw}" height="${hp}" rx="3"/><rect class="cy" x="${x}" y="${pt+ih-hp-hy}" width="${bw}" height="${hy}" rx="3"/></g>`}
    else{const hh=d.h/mx*ih;o+=`<g><title>${esc(tip)}</title><rect class="cb" x="${x}" y="${pt+ih-hh}" width="${bw}" height="${hh}" rx="3"/></g>`}
    o+=`<text class="tl" x="${x+bw/2}" y="${H-6}" text-anchor="middle">${lab}</text>`;
    if(!narrow&&val(d)>0)o+=`<text class="tv" x="${x+bw/2}" y="${y(val(d))-5}" text-anchor="middle">${E?Math.round(val(d)).toLocaleString('es-ES'):Math.round(d.h)}</text>`;
  });
  if(avg)o+=`<line class="al" x1="${pl}" x2="${W-pr}" y1="${y(avg)}" y2="${y(avg)}"/>`;
  s.innerHTML=o;
  $('#cleg').innerHTML=E?'<span><i style="background:var(--grn)"></i>Cobrado</span><span><i style="background:var(--yel)"></i>Pendiente</span>':'<span><i style="background:var(--blu)"></i>Horas</span>';
  const best=act.slice().sort((a,b)=>val(b)-val(a))[0];
  $('#ccap').innerHTML=`Línea discontinua: media de <b>${E?eur(Math.round(avg)):fh(Math.round(avg*10)/10)}</b> por mes trabajado${best?` · mejor mes: <b>${esc(monthName(best.k))}</b> (${E?eur(val(best)):fh(best.h)})`:''}`;
}
function medias(yl){
  const sum=(l,f)=>l.reduce((s,e)=>s+f(e),0),T=sum(yl,evA),Hh=sum(yl,evH);
  const nm=new Set(yl.map(monthOf)).size||1;
  const dset=new Set();let ne=0;yl.forEach(e=>{const ds=new Set((e.days||[]).map(d=>d.date));ds.forEach(d=>dset.add(d));ne+=ds.size});
  const nd=dset.size||1;
  return `<h3 class="th">Medias</h3><div class="avg">
  <div class="av"><span>Al mes</span><b>${eur(Math.round(T/nm))}</b><small>${fh(Math.round(Hh/nm*10)/10)} · ${(yl.length/nm).toLocaleString('es-ES',{maximumFractionDigits:1})} eventos</small></div>
  <div class="av"><span>Por evento</span><b>${eur(Math.round(T/yl.length))}</b><small>${fh(Math.round(Hh/yl.length*10)/10)}</small></div>
  <div class="av"><span>Por día trabajado</span><b>${fh(Math.round(Hh/nd*10)/10)}</b><small>${eur(Math.round(T/nd))}</small></div>
  <div class="av"><span>Días por evento</span><b>${(ne/yl.length).toLocaleString('es-ES',{maximumFractionDigits:1})}</b><small>${dset.size} días trabajados</small></div>
  </div>`;
}
function tipos(yl){
  const sum=(l,f)=>l.reduce((s,e)=>s+f(e),0),T=sum(yl,evA)||1;
  const NM={partido:'Partidos',evento:'Eventos',concierto:'Conciertos',otro:'Otros'},CL={partido:'var(--org)',evento:'var(--blu)',concierto:'var(--vio)',otro:'var(--gry)'};
  const g={};yl.forEach(e=>{(g[tk(e)]=g[tk(e)]||[]).push(e)});
  const ks=Object.keys(g).sort((a,b)=>sum(g[b],evA)-sum(g[a],evA));
  const kh={montaje:0,evento:0,desmontaje:0,otro:0};yl.forEach(e=>(e.days||[]).forEach(d=>{kh[kh[d.tipo]!=null?d.tipo:'otro']+=dayH(d)}));
  const HT=Object.values(kh).reduce((a,b)=>a+b,0)||1;
  const KN={montaje:'Montaje',evento:'Evento / partido',desmontaje:'Desmontaje',otro:'Otro'},KC={montaje:'var(--blubg)',evento:'var(--blu)',desmontaje:'var(--line)',otro:'var(--gry)'};
  const kk=Object.keys(kh).filter(k=>kh[k]>0);
  const pc=v=>Math.round(v*100)+'%';
  return `<div class="two" style="margin-top:28px">
  <div class="box"><h3 style="font-size:18px">Por tipo de evento</h3>
  <div class="stk">${ks.map(k=>`<i style="width:${(sum(g[k],evA)/T*100).toFixed(1)}%;background:${CL[k]}"></i>`).join('')}</div>
  ${ks.map(k=>{const l=g[k],a=sum(l,evA);return `<div class="trow t-${k}">${badge({tipo:k})}<div>${NM[k]}<small>${l.length} · media ${eur(Math.round(a/l.length))}</small></div><b>${eur(a)} <small>${pc(a/T)}</small></b></div>`}).join('')}</div>
  <div class="box"><h3 style="font-size:18px">Montaje vs evento</h3>
  <div class="stk">${kk.map(k=>`<i style="width:${(kh[k]/HT*100).toFixed(1)}%;background:${KC[k]}"></i>`).join('')}</div>
  ${kk.map(k=>`<div class="trow"><span class="kd" style="background:${KC[k]}"></span><div>${KN[k]}</div><b>${fh(Math.round(kh[k]*10)/10)} <small>${pc(kh[k]/HT)}</small></b></div>`).join('')}</div>
  </div>`;
}
const TABS=['eventos','calendario','totales'];
let tab=TABS.includes(location.hash.slice(1))?location.hash.slice(1):'eventos';
function showTab(){
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab));
  $('#tot').hidden=tab!=='totales';$('#cal').hidden=tab!=='calendario';$('#list').hidden=tab!=='eventos';$('.bar').hidden=tab!=='eventos';
}
showTab();
addEventListener('hashchange',()=>{tab=TABS.includes(location.hash.slice(1))?location.hash.slice(1):'eventos';showTab()});
// Texto para WhatsApp: una línea por día, p. ej. «14/12 10:00 - 14:00 4h»
const hTxt=h=>{const m=Math.round(h*60),H=Math.floor(m/60),M=m%60;return M===0?H+'h':M===30?H+',5h':H+'h '+M+'min'};
function waText(e){
  const L=['*'+(e.nombre||'Evento')+'*'];
  days(e).forEach(d=>{const dd=pd(d.date);L.push(`${pad(dd.getDate())}/${pad(dd.getMonth()+1)} ${d.in} - ${d.out} ${hTxt(dayH(d))}${+d.pausa?` (${d.pausa} min descanso)`:''}`)});
  L.push('','Total: '+hTxt(evH(e))+' · '+eur(evA(e)));
  return L.join('\n');
}
// ---------- Calendario ----------
let calM=today().slice(0,7),calSel=null;
function renderCal(list){
  const map={};list.forEach(e=>(e.days||[]).forEach(d=>{(map[d.date]=map[d.date]||[]).push({e,d})}));
  const[y,m]=calM.split('-').map(Number),first=new Date(y,m-1,1),nd=new Date(y,m,0).getDate(),off=(first.getDay()+6)%7,td=today();
  let cells='';for(let i=0;i<off;i++)cells+='<span></span>';
  for(let d=1;d<=nd;d++){
    const k=calM+'-'+pad(d),it=map[k]||[];
    const main=it.find(x=>x.d.tipo==='evento')||it[0];
    const cls=['cd'];if(main){cls.push('w','t-'+tk(main.e));if(main.d.tipo==='evento')cls.push('ke')}if(k===td)cls.push('hoy');if(k===calSel)cls.push('sel');
    const lab=main?`${d}: ${it.map(x=>x.e.nombre).join(', ')}`:String(d);
    cells+=`<button type="button" class="${cls.join(' ')}" data-date="${k}" aria-label="${esc(lab)}"><span class="n">${d}</span>${it.some(x=>!x.e.pagado)?'<i class="pd"></i>':''}</button>`;
  }
  const mdays=Object.keys(map).filter(k=>k.slice(0,7)===calM);
  const mh=mdays.reduce((s,k)=>s+map[k].reduce((a,x)=>a+dayH(x.d),0),0);
  const evs=new Set();mdays.forEach(k=>map[k].forEach(x=>evs.add(x.e.id)));
  let det='';
  if(calSel){const it=(map[calSel]||[]).slice().sort((a,b)=>a.d.in.localeCompare(b.d.in));
    det=`<div class="cdl" id="cdl"><h3>${esc(fd(calSel))}</h3>${it.length?it.map(x=>`<button type="button" class="cdi t-${tk(x.e)}" data-goto="${esc(x.e.id)}">${badge(x.e)}<span>${esc(x.e.nombre)}<small>${esc(tipoL(x.d.tipo))} · ${esc(x.d.in)} – ${esc(x.d.out)}</small></span><b>${fh(dayH(x.d))}</b></button>`).join(''):'<p class="none">No trabajaste este día.</p>'}</div>`}
  $('#cal').innerHTML=`<div class="calbox"><div class="calh"><button type="button" data-cal="-1" aria-label="Mes anterior">‹</button><h2>${esc(monthName(calM))}</h2><button type="button" data-cal="1" aria-label="Mes siguiente">›</button></div>
  <div class="cal">${['L','M','X','J','V','S','D'].map(w=>`<span class="wd">${w}</span>`).join('')}${cells}</div>
  <div class="cleg"><span><i style="background:var(--org)"></i>Partido</span><span><i style="background:var(--blu)"></i>Evento</span><span><i style="background:var(--vio)"></i>Concierto</span><span><i style="box-shadow:inset 0 0 0 3px var(--mute)"></i>Montaje (aro)</span><span><i style="background:var(--yel);width:8px;height:8px"></i>Sin cobrar</span></div></div>
  <div class="csum"><div><span>Días</span><b>${mdays.length}</b></div><div><span>Horas</span><b>${fh(Math.round(mh*10)/10)}</b></div><div><span>Eventos</span><b>${evs.size}</b></div></div>${det}`;
}
function card(e){
  const ds=days(e),isO=open.has(e.id),h=evH(e);
  const sh=s=>{const d=pd(s);return d.getDate()+' '+MES[d.getMonth()].slice(0,3)};
  const rng=ds.length?(ds[0].date===ds[ds.length-1].date?fd(ds[0].date):sh(ds[0].date)+' – '+sh(ds[ds.length-1].date)):'Sin días';
  const nd=new Set(ds.map(d=>d.date)).size;
  const meta=[rng,nd>1?nd+' días':'',e.lugar].filter(Boolean).map(esc).join(' · ');
  let body='';
  if(isO){
    const ex=+e.extra||0;
    body=`<div class="evb">
    ${ds.length?`<div class="days">${ds.map(d=>{const dd=pd(d.date);return `<button type="button" class="day k-${esc(d.tipo)}" data-act="eday" data-id="${esc(e.id)}" data-d="${esc(d.id)}"><span class="dt"><b>${dd.getDate()}</b><small>${MES[dd.getMonth()].slice(0,3)}</small></span><span><span class="dk">${esc(tipoL(d.tipo))} · ${DS[dd.getDay()]}</span><span class="dh">${esc(d.in)} – ${esc(d.out)}${mins(d.out)<=mins(d.in)?' <small>+1</small>':''}${+d.pausa?' <small>· −'+esc(d.pausa)+' min</small>':''}</span></span><span class="dn">${fh(dayH(d))}</span></button>`}).join('')}</div>`:''}
    <button class="addday" type="button" data-act="aday" data-id="${esc(e.id)}">+ Añadir día</button>
    <div class="sumx"><div><span>Horas</span><b>${fh(h)}</b></div><div><span>Tarifa</span><b>${eur(rate(e))}/h</b></div>${ex?`<div><span>${ex>0?'Extras':'Ajuste'}</span><b>${ex>0?'+':'−'}${eur(Math.abs(ex))}</b></div>`:''}<div class="tot"><span>Total</span><b>${eur(evA(e))}</b></div></div>
    ${e.notas?`<div class="nota">${esc(e.notas)}</div>`:''}
    ${e.pagado&&e.fechaPago?`<p class="paid">✓ Pagado el ${esc(fd(e.fechaPago))}</p>`:''}
    <div class="evf">${e.pagado?`<button class="btn" type="button" data-act="unpay" data-id="${esc(e.id)}">Volver a pendiente</button>`:`<button class="btn grn" type="button" data-act="pay" data-id="${esc(e.id)}">✓ Marcar como pagado</button>`}
    <button class="btn" type="button" data-act="wcopy" data-id="${esc(e.id)}">Copiar horas</button>
    <a class="btn wa" href="${esc('https://wa.me/?text='+encodeURIComponent(waText(e)))}" target="_blank" rel="noopener">WhatsApp</a>
    <button class="btn" type="button" data-act="edit" data-id="${esc(e.id)}">Editar</button>
    <button class="btn danger" type="button" data-act="del" data-id="${esc(e.id)}">Eliminar</button></div></div>`;
  }
  return `<article class="ev t-${tk(e)}" id="ev-${esc(e.id)}"${isO?' data-open':''}><button class="evh" type="button" data-act="toggle" data-id="${esc(e.id)}" aria-expanded="${isO}">
    ${badge(e)}<span><span class="evn">${esc(e.nombre||'Sin nombre')}</span><span class="evm">${meta}</span></span>
    <span class="chip ${e.pagado?'ok':'p'}">${e.pagado?'Pagado':'Pendiente'}</span>
    <span class="evs"><span class="h">${fh(h)}</span><span class="a">${eur(evA(e))}</span></span>
  </button>${body}</article>`;
}

async function doImport(){
  if(importing)return;importing=1;render();
  for(const e of SEED){
    if(!EV[e.id])EV[e.id]=clean(e);
    importing++;
  }
  if(SET.tarifa===''||SET.tarifa==null)SET.tarifa=10;
  SET.imported=true;importing=0;putSet();
  anio=today().slice(0,4);toast('Historial importado: '+SEED.length+' eventos');
}
// Diálogo de evento
let dlgId=null;
function openDlg(id){
  dlgId=id;const e=id?EV[id]:{};const f=$('#evform');
  $('#dlgT').textContent=id?'Editar evento':'Nuevo evento';
  f.nombre.value=e.nombre||'';f.tipo.value=e.tipo||'Partido';f.lugar.value=e.lugar||'';
  f.tarifa.value=e.tarifa??'';f.tarifa.placeholder=SET.tarifa!==''?SET.tarifa+' (por defecto)':'Por defecto';
  f.extra.value=e.extra||'';f.notas.value=e.notas||'';
  $('#dlg').showModal();f.nombre.focus();
}
$('#nuevo').addEventListener('click',()=>openDlg(null));
$('#dlgX').addEventListener('click',()=>$('#dlg').close());
$('#evform').addEventListener('submit',ev=>{
  ev.preventDefault();const f=ev.target;
  const base=dlgId?clean(EV[dlgId]):{id:uid(),created:today(),days:[],pagado:false};
  Object.assign(base,{nombre:f.nombre.value.trim(),tipo:f.tipo.value,lugar:f.lugar.value.trim(),tarifa:f.tarifa.value===''?'':+f.tarifa.value,extra:f.extra.value===''?'':+f.extra.value,notas:f.notas.value.trim()});
  if(!base.nombre)return;
  $('#dlg').close();open.add(base.id);putEv(base);
  if(!dlgId)setTimeout(()=>{document.getElementById('ev-'+base.id)?.scrollIntoView({block:'start'});openDay(base.id,null)},80);
});

document.addEventListener('click',ev=>{
  if(ev.target.closest('#doImp')){doImport();return}
  const cmb=ev.target.closest('[data-cm]');if(cmb){cmode=cmb.dataset.cm;document.querySelectorAll('[data-cm]').forEach(x=>x.setAttribute('aria-pressed',x===cmb));drawChart();return}
  const tb=ev.target.closest('[data-tab]');if(tb){tab=tb.dataset.tab;try{location.hash=tab}catch(x){}showTab();scrollTo({top:0});return}
  const b=ev.target.closest('[data-act],[data-f],[data-m],[data-y],[data-cal],[data-date],[data-goto]');if(!b)return;
  if(b.dataset.cal){const[y,m]=calM.split('-').map(Number);const d=new Date(y,m-1+(+b.dataset.cal),1);calM=d.getFullYear()+'-'+pad(d.getMonth()+1);calSel=null;render();return}
  if(b.dataset.date){calSel=calSel===b.dataset.date?null:b.dataset.date;render();setTimeout(()=>$('#cdl')?.scrollIntoView({behavior:'smooth',block:'nearest'}),30);return}
  if(b.dataset.goto){const e=EV[b.dataset.goto];if(!e)return;anio=yearOf(e);filtro='todos';document.querySelectorAll('.seg [data-f]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.f==='todos'));open.add(e.id);tab='eventos';try{location.hash='eventos'}catch(x){}showTab();render();setTimeout(()=>document.getElementById('ev-'+e.id)?.scrollIntoView({block:'start'}),40);return}
  if(b.dataset.f){filtro=b.dataset.f;document.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x===b));render();return}
  if(b.dataset.y){anio=b.dataset.y;render();scrollTo({top:0});return}
  if(b.dataset.m){document.getElementById('m-'+b.dataset.m)?.scrollIntoView({behavior:'smooth',block:'start'});return}
  const id=b.dataset.id,e=EV[id];if(!e)return;const a=b.dataset.act;
  if(a==='toggle'){open.has(id)?open.delete(id):open.add(id);render();return}
  if(a==='aday'){openDay(id,null);return}
  if(a==='eday'){openDay(id,b.dataset.d);return}
  if(a==='pay'){const c=clean(e);c.pagado=true;c.fechaPago=today();putEv(c);toast('Marcado como pagado');return}
  if(a==='unpay'){const c=clean(e);c.pagado=false;c.fechaPago='';putEv(c);return}
  if(a==='edit'){openDlg(id);return}
  if(a==='wcopy'){const t=waText(e);navigator.clipboard.writeText(t).then(()=>toast('Horas copiadas: pégalas en WhatsApp'),()=>toast('No se pudo copiar. Usa el botón WhatsApp'));return}
  if(a==='del'){if(b.dataset.sure){delEv(id);toast('Evento eliminado')}else{b.dataset.sure='1';b.textContent='¿Seguro? Pulsa otra vez';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Eliminar'}},4000)}}
});
// Diálogo de día
let dEv=null,dId=null;const df=$('#dform');
function ddVals(){return{date:df.date.value,tipo:(df.querySelector('input[name=tipo]:checked')||{}).value||'montaje',in:df.in.value,out:df.out.value,pausa:df.pausa.value===''?'':+df.pausa.value}}
function ddSum(){const d=ddVals(),e=EV[dEv];const h=dayH(d);$('#ddH').textContent=d.in&&d.out?fh(h)+(d.in&&d.out&&mins(d.out)<=mins(d.in)?' (acaba al día siguiente)':''):'Pon entrada y salida';$('#ddE').textContent=eur(h*(e?rate(e):0))}
function openDay(evId,dayId){
  dEv=evId;dId=dayId;const e=EV[evId],ds=days(e);const ed=dayId?ds.find(d=>d.id===dayId):null;
  const last=ds[ds.length-1];let nx=today();if(last){const d=pd(last.date);d.setDate(d.getDate()+1);nx=ymd(d)}
  const v=ed||{date:nx,tipo:'montaje',in:last?last.in:'08:00',out:last?last.out:'16:00',pausa:''};
  $('#ddT').textContent=ed?'Editar día':'Añadir día';$('#ddS').textContent=e.nombre||'';
  df.date.value=v.date;df.in.value=v.in;df.out.value=v.out;df.pausa.value=v.pausa??'';
  df.querySelectorAll('input[name=tipo]').forEach(r=>r.checked=r.value===(v.tipo||'montaje'));
  $('#ddOk').textContent=ed?'Guardar cambios':'Añadir día';
  $('#ddDel').innerHTML=ed?'<button class="btn danger" type="button" id="ddAsk" style="width:100%">Eliminar este día…</button>':'';
  ddSum();$('#dd').showModal();
}
df.addEventListener('input',ddSum);
$('#ddX').addEventListener('click',()=>$('#dd').close());
$('#ddDel').addEventListener('click',ev=>{
  const e=EV[dEv],d=e&&(e.days||[]).find(x=>x.id===dId);if(!d)return;
  if(ev.target.id==='ddAsk'){
    $('#ddDel').innerHTML=`<div class="dconf"><p><b>¿Eliminar el día ${esc(fd(d.date))}?</b><br>${esc(tipoL(d.tipo))}, ${esc(d.in)}–${esc(d.out)} · ${fh(dayH(d))}. Se quitará de este evento.</p><div class="dacts"><button class="btn" type="button" id="ddNo">No, mantener</button><button class="btn dsolid" type="button" id="ddYes">Sí, eliminar día</button></div></div>`;
    $('#ddNo').focus();return}
  if(ev.target.id==='ddNo'){$('#ddDel').innerHTML='<button class="btn danger" type="button" id="ddAsk" style="width:100%">Eliminar este día…</button>';return}
  if(ev.target.id==='ddYes'){
    const c=clean(e),gone=clean(d);c.days=c.days.filter(x=>x.id!==dId);$('#dd').close();putEv(c);
    toast('Día eliminado','Deshacer',()=>{const n=clean(EV[c.id]||c);n.days=(n.days||[]).concat(gone);putEv(n);toast('Día recuperado')});
  }
});
df.addEventListener('submit',ev=>{
  ev.preventDefault();const e=EV[dEv];if(!e)return;
  const d={id:dId||uid(),...ddVals()};if(!d.date||!d.in||!d.out)return;
  const c=clean(e);c.days=c.days||[];const i=c.days.findIndex(x=>x.id===d.id);if(i>=0)c.days[i]=d;else c.days.push(d);
  $('#dd').close();open.add(c.id);putEv(c);toast((i>=0?'Día actualizado · ':'Día añadido · ')+fh(dayH(d)));
});
document.addEventListener('change',e=>{if(e.target.id==='tarifa'){SET.tarifa=e.target.value===''?'':+e.target.value;e.target.blur();putSet()}});

function csvText(){
  const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
  const rows=[['Mes','Evento','Tipo evento','Fecha','Tipo día','Entrada','Salida','Descanso min','Horas','Tarifa','Pagado']];
  Object.values(EV).sort((a,b)=>monthOf(a).localeCompare(monthOf(b))).forEach(e=>days(e).forEach(d=>rows.push([monthName(monthOf(e)),e.nombre,e.tipo,d.date,tipoL(d.tipo),d.in,d.out,d.pausa||0,String(Math.round(dayH(d)*100)/100).replace('.',','),String(rate(e)).replace('.',','),e.pagado?'Sí':'No'])));
  return rows.map(r=>r.map(q).join(';')).join('\r\n');
}
async function copyText(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch(e){toast('No se pudo copiar')}}
// Guarda un archivo: en el móvil abre el menú de compartir (Guardar en Archivos, Drive…); en el ordenador lo descarga
async function saveFile(name,text,type){
  const blob=new Blob([text],{type});
  try{const f=new File([blob],name,{type});if(navigator.canShare&&navigator.canShare({files:[f]})&&/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)){await navigator.share({files:[f],title:name});return true}}catch(e){if(e&&e.name==='AbortError')return false}
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return true;
}
function backupText(){return JSON.stringify({app:'mis-horas',version:1,exportado:new Date().toISOString(),ajustes:{tarifa:SET.tarifa??'',imported:!!SET.imported},eventos:Object.values(EV)},null,1)}
// Valida y limpia un evento importado
function sanEv(e){
  if(!e||typeof e!=='object')return null;
  const D=/^\d{4}-\d{2}-\d{2}$/,T=/^\d{2}:\d{2}$/,num=v=>v===''||v==null||isNaN(+v)?'':+v;
  const ds=(Array.isArray(e.days)?e.days:[]).filter(d=>d&&D.test(d.date)&&T.test(d.in)&&T.test(d.out)).map(d=>({id:String(d.id||uid()).slice(0,60),date:d.date,tipo:['montaje','evento','desmontaje','otro'].includes(d.tipo)?d.tipo:'otro',in:d.in,out:d.out,pausa:d.pausa===''||d.pausa==null?'':Math.max(0,+d.pausa||0)}));
  return{id:String(e.id||uid()).slice(0,60),nombre:String(e.nombre||'Sin nombre').slice(0,80),tipo:String(e.tipo||'Evento').slice(0,20),lugar:String(e.lugar||'').slice(0,60),tarifa:num(e.tarifa),extra:num(e.extra),notas:String(e.notas||'').slice(0,400),created:D.test(e.created||'')?e.created:(ds[0]?ds[0].date:today()),days:ds,pagado:!!e.pagado,fechaPago:D.test(e.fechaPago||'')?e.fechaPago:''};
}
function parseBackup(t){
  const o=JSON.parse(t);
  const list=Array.isArray(o)?o:Array.isArray(o.eventos)?o.eventos:o.ev&&typeof o.ev==='object'?Object.values(o.ev):null;
  if(!list)throw new Error('formato');
  return{ev:list.map(sanEv).filter(Boolean),set:o.ajustes||o.set||null};
}
document.addEventListener('click',async ev=>{
  const t=ev.target.closest('#csv,#csvDl,#bkOut,#bkIn,#instBtn');if(!t)return;
  if(t.id==='csv')copyText('﻿'+csvText(),'CSV copiado: pégalo en Excel o Sheets');
  if(t.id==='csvDl')saveFile('mis-horas-'+today()+'.csv','﻿'+csvText(),'text/csv');
  if(t.id==='bkOut'){if(await saveFile('mis-horas-copia-'+today()+'.json',backupText(),'application/json')){SET.lastBackup=today();putSet();toast('Copia exportada')}}
  if(t.id==='bkIn'){$('#bkText').value='';$('#bkFile').value='';$('#bkMsg').textContent='';$('#bk').showModal()}
  if(t.id==='instBtn'&&deferredPrompt){deferredPrompt.prompt();try{await deferredPrompt.userChoice}catch(e){}deferredPrompt=null;render()}
});
$('#bkX').addEventListener('click',()=>$('#bk').close());
$('#bkFile').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(f){try{$('#bkText').value=await f.text();$('#bkMsg').textContent='Archivo cargado: '+f.name}catch(x){$('#bkMsg').textContent='No se pudo leer el archivo'}}});
$('#bkform').addEventListener('submit',e=>{
  e.preventDefault();let r;
  try{r=parseBackup($('#bkText').value.trim())}catch(x){$('#bkMsg').textContent='Esto no parece una copia válida de Mis horas.';return}
  if(!r.ev.length){$('#bkMsg').textContent='La copia no tiene eventos.';return}
  let nuevos=0;r.ev.forEach(x=>{if(!EV[x.id])nuevos++;EV[x.id]=x});
  if(r.set){if(r.set.tarifa!==''&&r.set.tarifa!=null&&!isNaN(+r.set.tarifa))SET.tarifa=+r.set.tarifa;if(r.set.imported)SET.imported=true}
  if(SEED.some(s=>EV[s.id]))SET.imported=true;
  $('#bk').close();putSet();toast(`Importados ${r.ev.length} eventos (${nuevos} nuevos)`);
});

// ---------- Instalación ----------
let deferredPrompt=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function installBox(){
  if(standalone())return '';
  if(deferredPrompt)return `<div class="tset"><h3>Instalar la app</h3><p>Tenla en la pantalla de inicio y úsala sin conexión.</p><div class="row"><button class="btn solid" id="instBtn" type="button">Instalar Mis horas</button></div></div>`;
  if(isIOS)return `<div class="tset"><h3>Instalar en iPhone</h3><p>En Safari pulsa <b>Compartir</b> (el cuadrado con la flecha) y luego <b>Añadir a pantalla de inicio</b>.</p></div>`;
  return '';
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;render()});
addEventListener('appinstalled',()=>{deferredPrompt=null;toast('App instalada');render()});

// ---------- Conexión y actualizaciones ----------
function syncLine(){
  const off=!navigator.onLine;
  $('#sync').innerHTML=(off?'<span class="net">Sin conexión · todo sigue funcionando</span><br>':'')+'Datos guardados en este dispositivo'+(persisted?' · almacenamiento persistente':'');
}
addEventListener('online',syncLine);addEventListener('offline',syncLine);
window.onAppUpdate=w=>{toast('Hay una versión nueva','Actualizar',async()=>{dirty=true;await saveNow();w.postMessage('skip')},120000)};

// ---------- Arranque: carga los datos guardados ----------
(async()=>{
  try{idb=await idbOpen()}catch(e){idb=null}
  let st=null;
  if(idb){try{st=await idbGet('state')}catch(e){}}
  let ls=null;try{ls=JSON.parse(localStorage.getItem(LS_KEY)||'null')}catch(e){}
  if(!st||(ls&&ls.saved&&st.saved&&ls.saved>st.saved))st=ls||st;
  if(st){EV=st.ev||{};SET={...SET,...(st.set||{})};if(idb){dirty=true;saveNow()}}
  render();syncLine();
  try{if(navigator.storage&&navigator.storage.persist){persisted=await navigator.storage.persisted();if(!persisted)persisted=await navigator.storage.persist()}}catch(e){}
  syncLine();render();
})();
}
