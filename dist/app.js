(() => {
'use strict';
const $ = id => document.getElementById(id);
const {week, duration, key, levels, types, regions} = Tracker;
const now = () => offlinePreview ? data.fetched : Math.floor(Date.now()/1000);
const clock = stamp => new Date(stamp*1000).toLocaleString(undefined, {
  month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'
});
const icons = {
  globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2.5 12h19"/>',
  server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h1m-1 11h1"/>',
  star:'<path d="m12 2 3.04 6.35 6.96.99-5.03 4.92 1.18 6.91L12 17.9l-6.15 3.27 1.18-6.91L2 9.34l6.96-.99Z"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.3 2.7Q12 12.4 12 14m0 3h.01"/>',
  steam:'<path fill="currentColor" stroke="none" d="M.7 15.9a12 12 0 1 0-.6-5.4L6.48 13a3.2 3.2 0 0 1 1.83-.54l2.95-4.28v-.06a4.53 4.53 0 1 1 4.54 4.55h-.11l-4.19 3a3.45 3.45 0 0 1-6.84.85zm5.3.46a2.45 2.45 0 1 0 1.47-3.05l1.57.65a1.84 1.84 0 1 1-1.42 3.39L6 16.68zm9.8-5.2a3.02 3.02 0 1 0 0-6.04 3.02 3.02 0 0 0 0 6.04m0-.76a2.26 2.26 0 1 1 0-4.52 2.26 2.26 0 0 1 0 4.52"/>',
  sliders:'<path d="M3 7h3m4 0h11M3 17h10m4 0h4"/><circle cx="8" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  refresh:'<path d="M3 10a9.2 9.2 0 0 1 15.6-4.4L21 8m0-5v5h-5m5 6a9.2 9.2 0 0 1-15.6 4.4L3 16m0 5v-5h5"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.4"/>',
  copy:'<rect x="8.5" y="8.5" width="12" height="13" rx="2.3"/><path d="M15.5 5V4.3A1.8 1.8 0 0 0 13.7 2.5H5a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h.5"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  next:'<path d="m9 6 6 6-6 6"/>',
  prev:'<path d="m15 6-6 6 6 6"/>',
  sort:'<path d="m8 8 4-4 4 4m-8 8 4 4 4-4"/>',
  asc:'<path d="M12 20V4M6 10l6-6 6 6"/>',
  desc:'<path d="M12 4v16m-6-6 6 6 6-6"/>',
  veterans:'<path d="M3 4v4l9 5 9-5V4l-9 5-9-5Zm0 8v4l9 5 9-5v-4l-9 5-9-5Z" stroke-width="1.2" fill="currentColor"/>',
  'first-timers':'<path d="M12 2.5 20 6v5c0 5-3 8.5-8 11-5-2.5-8-6-8-11V6Z"/><path d="M12 7v9l1.1-.8c1.9-1.3 2.8-3 2.8-5.6V9Z" fill="currentColor" stroke="none"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>'
};
const icon = id => '<svg class="i" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[id]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
const escapeHTML = s => String(s).replace(/[&<>"']/g, c=>({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function load(id, fallback) {
  try { return JSON.parse(localStorage.getItem('rr-na:'+id)) ?? fallback; } catch { return fallback; }
}
function save(id, value) {
  try { localStorage.setItem('rr-na:'+id, JSON.stringify(value)); return true; } catch { return false; }
}
const saved = load('favorites',[]);
const state = {q:'', region:'all', favorites:false, hours:0, type:'all', sort:'age', direction:1, page:1,
  saved:new Set(Array.isArray(saved)?saved:[])};
const bundled = document.getElementById('embedded-data');
const offlinePreview = !!bundled && (location.protocol==='file:' || bundled.hasAttribute('data-frozen'));
let previous=null, watched=null, checkedAt=0;
let data = null, error = '', busy = false, lastCheck = 0, visibleRows = [], toastTimer;
$('auto').checked = !offlinePreview && load('auto',true);
if (offlinePreview) {
  $('autoWrap').hidden = true;
  $('refresh').innerHTML = icon('info')+'<span>Preview</span>';
  $('refresh').title = 'About this offline preview';
}
function toast(message) {
  clearTimeout(toastTimer);
  const box = $('toast');
  if ($('modal').open) $('modal').appendChild(box);
  else document.body.appendChild(box);
  box.textContent = message; box.hidden = false;
  toastTimer = setTimeout(()=>box.hidden=true,2700);
}
function pop(n) {
  if (n === null) return '<span class="poplevel">Unknown</span>';
  const bars = [0,1,2].map(i=>'<i class="'+(i<=n?'on':'')+'"></i>').join('');
  return '<span class="poplevel"><span class="level l'+n+'" aria-hidden="true">'+bars+'</span>'+levels[n]+'</span>';
}
function row(s, i, time) {
  const age = time - s.opened, isSaved = state.saved.has(key(s)), name = escapeHTML(s.name);
  return '<tr data-index="'+i+'">'+
    '<td><button class="save" data-action="save" title="'+(isSaved?'Remove from saved':'Save server')+'" aria-label="Save '+name+'" aria-pressed="'+isSaved+'">'+icon('star')+'</button></td>'+
    '<td><div class="state-name"><button class="name" data-action="detail" title="View server details">'+name+'</button>'+
    (age<21600?'<span class="badge" title="Opened in the last 6 hours">NEW</span>':'')+'</div></td>'+
    '<td><span class="idnum" title="'+regions[s.region]+'"><svg class="flag" aria-hidden="true"><use href="#flag-'+s.region+'"/></svg>'+s.id+'</span><button class="copy" data-action="copy" title="Copy server ID" aria-label="Copy '+s.id+'">'+icon('copy')+'</button></td>'+
    '<td><span class="pool '+s.type+'">'+icon(s.type==='unknown'?'help':s.type)+types[s.type]+'</span></td>'+
    '<td class="age '+(age<21600?'recent':'')+'" title="Opened '+escapeHTML(clock(s.opened))+'">'+escapeHTML(duration(age))+'</td>'+
    '<td>'+pop(s.occupancy)+'</td>'+
    '<td class="wipe" title="Estimated wipe '+escapeHTML(clock(s.opened+week))+'">'+escapeHTML(duration(week-age))+'</td></tr>';
}
function renderPages(v) {
  $('pager').hidden = v.pages < 2;
  if (v.pages < 2) return;
  $('range').textContent = (v.start+1)+'–'+(v.start+v.rows.length)+' of '+v.count+' servers';
  const button = (p,label,desc) => '<button data-page="'+p+'" aria-label="'+desc+'" '+
    (p<1 || p>v.pages ? 'disabled':'')+(p===v.page?' aria-current="page"':'')+'>'+label+'</button>';
  let html = button(v.page-1,icon('prev'),'Previous page'), gap = false;
  for(let p=1;p<=v.pages;p++){
    if(p===1 || p===v.pages || Math.abs(p-v.page)<=1 || (v.page<3 && p<=3) || (v.page>v.pages-2 && p>v.pages-3)){
      html+=button(p,p,'Page '+p); gap=false;
    } else if(!gap){html+='<span>…</span>';gap=true;}
  }
  $('pages').innerHTML = html+button(v.page+1,icon('next'),'Next page');
}
function status(time) {
  const lag = data ? Math.max(0,time-data.updated) : null;
  const stale = lag!==null && lag > (data.source==='MetaForge'?2400:4500);
  $('status').classList.toggle('lag',!!error || stale || offlinePreview);
  $('sourceTime').textContent = offlinePreview ? 'Snapshot · '+new Date(data.updated*1000).toLocaleDateString('en-US',{month:'short',day:'numeric'}) : !data ? 'List unavailable' :
    (stale || error?'Last data · ':'API · ')+(lag<60?'just now':duration(lag)+' ago');
  $('status').title = data ? data.source+' · '+clock(data.updated)+' · View update details' : 'Source information';
  const msg = error || (stale?'This list is out of date. New openings may be missing. Check State Selection in ROB RUN.':
    data?.source==='ROB RUN Wiki'?'Using the ROB RUN Wiki backup. Population levels are unavailable.':'');
  $('notice').textContent=msg;
  $('notice').hidden=!msg;
}
function render() {
  const time = now();
  status(time);
  const result = Tracker.select(data?.servers || [], state, time);
  const filtering = !!(state.q || state.hours || state.type !== 'all' || state.region !== 'all');
  $('regions').querySelectorAll('button').forEach(btn => {
    const region=btn.dataset.region;
    btn.setAttribute('aria-pressed',state.region===region);
    btn.querySelector('span').textContent = data ? result.counts[region] : '–';
    btn.setAttribute('aria-label',region==='all' ? 'All regions' : region.toUpperCase()+' · '+regions[region]);
  });
  const label = (state.favorites?'saved ':'')+(result.count===1?'server':'servers');
  state.page = result.page;
  $('total').textContent = data ? result.active : '—';
  $('fresh').textContent = data ? result.fresh : '—';
  $('latest').textContent = result.newest===null ? '—' : duration(result.newest);
  $('matches').innerHTML = '<strong>'+result.count+'</strong> '+label+(filtering?'<button id="reset">Clear</button>':'');
  $('savedCount').hidden=!result.saved;
  $('savedCount').textContent=result.saved;
  $('browse').setAttribute('aria-pressed',!state.favorites);
  $('saved').setAttribute('aria-pressed',state.favorites);
  $('ages').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',Number(b.dataset.hours)===state.hours));
  document.querySelectorAll('button[data-sort]').forEach(el => {
    const on = el.dataset.sort === state.sort;
    el.querySelector('svg')?.remove();
    el.insertAdjacentHTML('beforeend',icon(on?(state.direction===1?'asc':'desc'):'sort'));
    if(on) el.parentElement.setAttribute('aria-sort',state.direction===1?'ascending':'descending');
    else el.parentElement.removeAttribute('aria-sort');
  });
  $('sortMobile').value = state.sort+':'+state.direction;
  const focus = document.activeElement;
  const index = focus.closest('[data-index]')?.dataset.index;
  const ref = index===undefined ? null : visibleRows[index];
  const action = focus.dataset.action;
  visibleRows = result.rows;
  $('rows').innerHTML = visibleRows.map((s,i)=>row(s,i,time)).join('');
  if (ref && action) {
    const pos = visibleRows.findIndex(s=> key(s)===key(ref));
    const follow = pos<0? Math.min(Number(index),visibleRows.length-1):pos;
    const btn = $('rows').querySelector('[data-index="'+follow+'"] [data-action="'+action+'"]');
    (btn || $('saved')).focus({preventScroll:true});
  }
  renderPages(result);
  $('empty').hidden = result.count>0;
  if(!result.count){
    let title='No matching servers', message='Try a wider age range, a different type or a shorter search.', action='Clear filters';
    if (!data || !result.counts.all){
      title='No current server list';
      message=offlinePreview?'This snapshot has expired. Use the published site for current servers.':'The published feed is unavailable or expired. Check again in a few minutes.';
      action=offlinePreview?'About this preview':'Try again';
    } else if (result.alternative) {
      const hit = result.alternative;
      title=hit.id+' · '+hit.name;
      message='Listed in '+regions[hit.region]+' · '+types[hit.type]+'. Your current filters hide this server.';
      action='Show '+hit.id;
    } else if (result.id && result.id.number.length>=4) {
      title='No listing for '+result.id.number;
      message='The latest NA and EU lists do not include this ID. Recently opened servers can take time to appear.';
      action='Browse servers';
    } else if (state.favorites && !result.saved) {
      title='No saved servers';message='Select the star beside a server to save it on this device. Saved servers disappear after a wipe.';action='Browse servers';
    } else if (state.hours && !state.q) {
      title='No openings in the last '+(state.hours===1?'hour':state.hours+' hours');
      message='No matching openings were in the latest update. Try a wider age range.';
    }
    $('empty').querySelector('h2').textContent=title;
    $('empty').querySelector('p').textContent=message;
    $('clear').textContent=action;
  }
}
function reset(favorites=state.favorites, hit=null) {
  Object.assign(state, {favorites,q:hit?.id || '',region:hit?.region || 'all',hours:0,type:'all',page:1,sort:'age',direction:1});
  $('q').value=state.q; $('pool').value='all';
  render();
}
function sort(field,direction) {
  state.direction=direction ?? (state.sort===field?-state.direction:1);
  state.sort=field; state.page=1;render();
}
function openDialog(title, body, label='ROB RUN · NA &amp; EU') {
  watched=null;
  $('detail').innerHTML='<div class="eyebrow">'+label+'</div><h2 id="dialogTitle">'+escapeHTML(title)+'</h2>'+body;
  if (!$('modal').open) $('modal').showModal();
}
function help() {
  openDialog('How to join', '<div class="dialog-text"><ol><li>Copy a server ID from the list and launch <strong>ROB RUN</strong> on Steam.</li>'+
    '<li>Under Settings → Other, choose <strong>East US</strong> for US-0 or <strong>Europe</strong> for EU-0. Select the matching pool, First-timers or Veterans.</li>'+
    '<li>Open <strong>State Selection</strong> at the Prison and search for the numeric part of the ID. Check the state name and time left before joining.</li></ol>'+
    '<p>Changing states can affect your progress. Review the in-game warning before switching. Veterans servers have access requirements.</p>'+
    '<p><a href="https://kefirgames.helpshift.com/hc/en/14-rob-run/faq/1396-which-server-should-you-choose-and-how-to-get-access/" target="_blank" rel="noopener">Server eligibility</a> · <a href="https://store.steampowered.com/app/4262460/ROB_RUN/" target="_blank" rel="noopener">ROB RUN on Steam</a></p></div>');
}
function fields(list) {
  return '<dl class="data-lines">'+list.map(([k,v])=>'<div><dt>'+escapeHTML(k)+'</dt><dd>'+escapeHTML(v)+'</dd></div>').join('')+'</dl>';
}
function refreshControl() {
  return offlinePreview ? '' : '<button id="refreshDetail" class="soft">'+icon('refresh')+'Refresh</button>';
}
function syncButton() {
  const btn=$('refreshDetail');
  if (btn) {
    btn.disabled=busy;
    btn.classList.toggle('busy',busy);
    btn.onclick=()=>refresh(true);
  }
}
function info() {
  openDialog('API updates','<div id="updateBody"></div><div class="dialog-actions">'+refreshControl()+'</div>');
  syncDialog();
}
function drawInfo() {
  const body=$('updateBody');
  const scope=state.region==='all'?'NA and EU':state.region.toUpperCase();
  const details=data?[
    ['Source',data.source],['API data as of',clock(data.updated)],
    ['List collected',clock(data.fetched)]
  ]:[];
  if (!offlinePreview) {
    details.push(['Last successful check',checkedAt?clock(checkedAt):'Waiting for data']);
  }
  let changes='';
  if (previous && data) {
    const diff=Tracker.changes(previous,data,state.region);
    changes='<div class="small-title">Changes since '+escapeHTML(clock(previous.updated))+' · '+scope+'</div>'+
      '<div class="change-grid">'+[['Added',diff.added.length],['Updated',diff.updated.length],['Removed',diff.removed.length]]
        .map(([title,n])=>'<div><b>'+n+'</b>'+title+'</div>').join('')+'</div>';
  }
  const upcoming=[];
  if(data?.openings) {
    for (const reg of ['na','eu']) {
      if (state.region!=='all' && state.region!==reg) continue;
      const times=new Map();
      for(const pool of ['first-timers','veterans']) {
        const at=data.openings[reg]?.[pool];
        if (!Number.isSafeInteger(at) || at<=now()) continue;
        if(!times.has(at)) times.set(at,[]);
        times.get(at).push(types[pool]);
      }
      for(const [at,pools] of times) upcoming.push([reg.toUpperCase()+(pools.length===1?' · '+pools[0]:''),clock(at)]);
    }
  }
  let note='';
  if (offlinePreview) {
    note='<p><b>Offline snapshot.</b> Run Start-Tracker.py from the extracted project with Python 3.10+ or open your GitHub Pages site for API updates.</p>';
  } else {
    note='<div class="checkrow"><span id="panelNext"></span></div>';
  }
  body.innerHTML=fields(details)+note+changes+
    (upcoming.length?'<div class="small-title">Next scheduled openings</div>'+fields(upcoming):'')+
    '<div class="dialog-text sync-notes">'+
    (error?'<p class="warn">'+escapeHTML(error)+'</p>':'')+
    '<p>The updater requests <a href="https://metaforge.app/rob-run/servers" target="_blank" rel="noopener">MetaForge</a> every 10 minutes. The browser checks the collected list every minute while visible. Refresh checks it now. The API time uses the oldest of the four lists.</p>'+
    '<p>Updates can be delayed. The <a href="https://robrunwiki.net/servers/" target="_blank" rel="noopener">Wiki backup</a> omits population. NEW means under six hours old. Wipes are seven-day estimates.</p></div>';
}
function detail(s) {
  openDialog(s.name,'<div id="serverBody"></div><div class="dialog-actions"><button id="copyDetail" class="primary">'+icon('copy')+'Copy ID</button>'+refreshControl()+'<button class="soft" id="joinDetail">How to join</button></div>',
    'ROB RUN · '+regions[s.region]);
  watched={...s,reported:s.reported||data.updated};
  $('copyDetail').onclick=()=>copy(s.id);
  $('joinDetail').onclick=help;
  syncDialog();
}
function drawDetail() {
  const {server:s,listed,expired}=Tracker.session(data,watched,now());
  if (listed) watched={...s,reported:s.reported||data.updated};
  $('dialogTitle').textContent=s.name;
  $('copyDetail').disabled=!listed;
  let hint='';
  if (!listed) hint=expired?'Estimated wipe time reached. Check the in-game timer.':'This session is no longer in the latest API list. Showing its last known details.';
  else if (error) hint=error;
  else if (!offlinePreview && now()-data.updated>(data.source==='MetaForge'?2400:4500)) hint='This information may be out of date. Check in-game before joining.';
  else if(previous) {
    const change=Tracker.changes(previous,data,s.region).updated.find(u=>key(u.server)===key(s));
    if(change) hint=change.fields.join(' · ');
  }
  const lines=[['Server ID',s.id],['Type',types[s.type]],
    [listed?'Population':'Last population',levels[s.occupancy] || 'Unavailable'],
    [s.scheduled?'Scheduled opening':'Opened',clock(s.opened)],
    ['Estimated wipe',clock(s.opened+week)],
    [listed?'API data as of':'Last reported',clock(s.reported || data.updated)]];
  $('serverBody').innerHTML=(hint?'<div class="hint" role="status">'+escapeHTML(hint)+'</div>':'')+
    (listed?'<div class="time-pair"><div>Server age<b id="ageLive"></b></div><div>Estimated wipe in<b id="wipeLive"></b></div></div>':'')+
    fields(lines)+'<div class="checkrow"><span>'+escapeHTML(offlinePreview?'Offline snapshot':data.source)+'</span><span id="panelNext"></span></div>';
}
function updateClocks() {
  const seconds=Math.max(0,Math.ceil((lastCheck+60000-Date.now())/1000));
  const msg=offlinePreview?'':busy?'Checking…':!$('auto').checked?'Auto-refresh paused':'Next check in '+seconds+'s';
  $('nextCheck').textContent=msg;
  if ($('panelNext')) $('panelNext').textContent=msg;
  if ($('ageLive') && watched) {
    const age=now()-watched.opened;
    if(age>=week) {drawDetail();return;}
    $('ageLive').textContent=Tracker.timer(age);
    $('wipeLive').textContent=Tracker.timer(week-age);
  }
}
function syncDialog() {
  if($('modal').open) {
    if($('serverBody') && watched) drawDetail();
    if($('updateBody')) drawInfo();
    syncButton();
  }
  updateClocks();
}
async function copy(id) {
  try { await navigator.clipboard.writeText(id); }
  catch {
    const input = document.createElement('textarea');
    input.value=id; input.style.position='fixed'; input.style.opacity='0';
    ($('modal').open?$('modal'):document.body).appendChild(input);
    const focus=document.activeElement;
    input.select(); let ok=false;
    try { ok=document.execCommand('copy'); } catch {}
    input.remove();focus?.focus({preventScroll:true});
    if(!ok){openDialog('Copy server ID','<p>Select the text below to copy it manually.</p><input id="manual" readonly value="'+id+'">');$('manual').select();return;}
  }
  toast(id+' copied');
}
async function refresh(manual=false) {
  if (offlinePreview) return info();
  if(busy) return;
  busy=true;lastCheck=Date.now();
  $('refresh').classList.add('busy');$('refresh').disabled=true;
  syncButton();updateClocks();
  const started=performance.now();
  try {
    const response = await fetch('./servers.json?t='+Date.now(), {cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!response.ok) throw new Error('Unavailable');
    const next=Tracker.check(await response.json());
    if (data && (next.updated<data.updated || (next.updated===data.updated && next.fetched<data.fetched))) throw new Error('Older list');
    const wasLoaded=!!data;
    const delta=wasLoaded?Tracker.changes(data,next):null;
    const changed=!wasLoaded || data.updated!==next.updated || data.source!==next.source ||
      delta.added.length>0 || delta.updated.length>0 || delta.removed.length>0;
    if (changed && wasLoaded) previous=data;
    data=next;error='';checkedAt=now();
    save('cache-v2',data);
    if (changed && previous) {
      const d=Tracker.changes(previous,data,state.region);
      const parts=[['added',d.added],['updated',d.updated],['removed',d.removed]].filter(([,rows])=>rows.length).map(([label,rows])=>rows.length+' '+label);
      if (parts.length) toast(parts.join(' · '));
      else if(manual) toast('API data refreshed · No server changes');
    } else if (manual) toast(wasLoaded?'Checked · No newer API data':'Server list loaded');
  } catch {
    error=data?'Refresh failed. Showing the last available list.':'Could not load the server list. Check your connection and try again.';
    if (manual) toast('Could not refresh the list');
  } finally {
    if (manual) await new Promise(resolve=>setTimeout(resolve,Math.max(0,420-(performance.now()-started))));
    busy=false;lastCheck=Date.now();
    $('refresh').classList.remove('busy');$('refresh').disabled=false;
    render();
    syncDialog();
  }
}
$('q').oninput = e => {state.q=e.target.value.trim();state.page=1;render();};
$('pool').onchange = e => {state.type=e.target.value;state.page=1;render();};
$('regions').onclick = e => {
  const btn = e.target.closest('button[data-region]');
  if (!btn) return;
  state.region=btn.dataset.region;
  state.page=1;
  render();
};
$('ages').onclick = e => {
  const btn=e.target.closest('button');if(!btn) return;
  state.hours=Number(btn.dataset.hours);state.page=1;render();
};
$('sortMobile').onchange = e => {
  const [field,direction]=e.target.value.split(':');sort(field,Number(direction));
};
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>sort(b.dataset.sort));
$('matches').onclick=e=>{if(e.target.id==='reset') reset();};
$('clear').onclick=()=>{
  const result=Tracker.select(data?.servers || [],state,now());
  if(!result.counts.all) return refresh(true);
  if(result.alternative) return reset(false,result.alternative);
  reset(state.favorites && !!result.saved && !result.id);
};
$('saved').onclick=()=>reset(true);
$('browse').onclick=()=>reset(false);
$('help').onclick=help;$('status').onclick=info;
$('modal').addEventListener('click',e=>{if (e.target!==$('modal')) return;
  const r=$('modal').getBoundingClientRect();
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) $('modal').close();});
$('close').onclick=()=>$('modal').close();
$('modal').onclose=()=>{watched=null;$('toast').hidden=true;render();};
$('rows').onclick = e => {
  const btn=e.target.closest('[data-action]');
  if(!btn) return;
  const s=visibleRows[btn.closest('tr').dataset.index];
  if(btn.dataset.action==='copy') return copy(s.id);
  if(btn.dataset.action==='detail') return detail(s);
  const k=key(s); const adding=!state.saved.has(k);
  if(adding) state.saved.add(k);else state.saved.delete(k);
  const stored=save('favorites',[...state.saved]);
  render();
  toast(adding ? (stored?'Saved '+s.name:'Saved for this session only'):'Removed '+s.name);
};
$('pages').onclick = e => {
  const btn=e.target.closest('[data-page]'); if(!btn) return;
  state.page=Number(btn.dataset.page); render();
  $('results').focus({preventScroll:true});
  window.scrollTo(0,$('results').getBoundingClientRect().top+window.scrollY-16);
};
$('auto').onchange=()=>{
  save('auto',$('auto').checked);updateClocks();
  if ($('auto').checked && Date.now()-lastCheck>=60000) refresh();
  toast($('auto').checked?'Checking for updates every minute':'Auto-refresh paused');
};
$('refresh').onclick=()=>refresh(true);
document.addEventListener('keydown',e=>{
  if(e.key==='/' && !e.metaKey && !e.ctrlKey && !e.altKey && !$('modal').open && document.activeElement!==$('q')) {
    e.preventDefault();$('q').focus();
  }
});
if(offlinePreview) {
  data=Tracker.check(JSON.parse(bundled.textContent));render();updateClocks();
} else {
  try {data=Tracker.check(load('cache-v2',null));render();} catch {}
  refresh();
}
let lastRender=now();
function tick() {
  if(document.hidden || offlinePreview) return;
  updateClocks();
  if(!offlinePreview && $('auto').checked && Date.now()-lastCheck>=60000 && !busy) refresh();
  if (data && now()-lastRender>=10) {
    if ($('modal').open) {syncDialog();lastRender=now();return;}
    if (!$('modal').open){
      const focusPage = document.activeElement.dataset.page;
      const focusedReset = document.activeElement.id==='reset';
      render();
      if(focusPage) $('pages').querySelector('[data-page="'+focusPage+'"]')?.focus({preventScroll:true});
      if(focusedReset) $('reset')?.focus({preventScroll:true});
      lastRender=now();
    }
  }
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',tick);
})();
