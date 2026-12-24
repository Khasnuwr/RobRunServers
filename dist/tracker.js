/* Unix times in seconds. US-0 and EU-0 are the game's region prefixes. */
const Tracker = (() => {
  const week = 7 * 86400;
  const pageSize = 20;
  const types = {'first-timers':'First-timers', veterans:'Veterans', unknown:'Unconfirmed'};
  const regions = {na:'North America (East US)', eu:'Europe'};
  const prefixes = {na:'US-0 ', eu:'EU-0 '};
  const levels = ['Low', 'Medium', 'High', 'Full'];
  const key = server => server.id + '@' + server.opened;
  function check(data) {
    if (!data || !['MetaForge','ROB RUN Wiki'].includes(data.source) ||
      !Number.isSafeInteger(data.updated) || !Number.isSafeInteger(data.fetched) ||
      !Array.isArray(data.servers) || !data.servers.length ||
      !data.servers.every(s => s && typeof s.name === 'string' && s.name.length <= 90 &&
        typeof s.id === 'string' && /^(?:US|EU)-0 [0-9]{1,8}$/.test(s.id) &&
        Object.hasOwn(regions,s.region) && s.id.startsWith(prefixes[s.region]) &&
        Object.hasOwn(types, s.type) && Number.isSafeInteger(s.opened) && s.opened > 0 &&
        (s.reported===undefined || Number.isSafeInteger(s.reported)) &&
        (s.scheduled===undefined || typeof s.scheduled==='boolean') &&
        (s.occupancy === null || (Number.isInteger(s.occupancy) && levels[s.occupancy])))) {
      throw new Error('Unrecognized server list');
    }
    return data;
  }
  function duration(seconds) {
    const minutes = Math.floor(Math.max(0,seconds)/60);
    if (minutes < 1) return '<1m';
    if (minutes < 60) return minutes+'m';
    if (minutes < 1440) return Math.floor(minutes/60)+'h '+minutes%60+'m';
    return Math.floor(minutes/1440)+'d '+Math.floor(minutes/60)%24+'h';
  }
  function normalize(s) { return s.toLowerCase().replace(/[^a-z0-9]/g,''); }
  function lookup(q) {
    const input = q.toLowerCase().trim().replace(/[‐‑‒–—]/g,'-');
    const match = input.match(/^(?:(na|us|eu|europe|north america|east us)(?:\s*-\s*0|0(?=\s|\d{4}$))?[\s:-]*)?(?:server\s*)?(?:id\s*)?#?\s*(\d{1,8})$/);
    if (!match) return null;
    return {region:!match[1] ? 'all' : match[1].startsWith('eu') ? 'eu' : 'na', number:match[2]};
  }
  function select(servers, state, now) {
    const all = servers.filter(s => s.opened <= now && now - s.opened < week);
    const counts = {all:all.length,na:0,eu:0};
    for(const s of all) counts[s.region]++;
    const active = !state.region || state.region==='all' ? all : all.filter(s=>s.region===state.region);
    const saved = all.filter(s => state.saved.has(key(s)));
    const term = normalize(state.q);
    const id = lookup(state.q);
    const exact = id ? all.filter(s=>s.id.slice(5)===id.number) : [];
    const match = s => {
      if (id) {
        if(id.region!=='all' && id.region!==s.region) return false;
        return (exact.length || id.number.length>=4) ? s.id.slice(5)===id.number : s.id.slice(5).includes(id.number);
      }
      return !term || normalize(s.name).includes(term) || normalize(s.id).includes(term) ||
        (term==='na' && s.region==='na');
    };
    const filtered = active.filter(s =>
      (!state.favorites || state.saved.has(key(s))) &&
      (!state.hours || now - s.opened < state.hours*3600) &&
      (state.type === 'all' || s.type === state.type) && match(s));
    // A missing match can be a filter mismatch. Offer the real ID without
    // silently returning servers from the wrong region, type or age range.
    const alternative = filtered.length ? null :
      exact.find(s=>s.region===id.region) || exact.find(s=>s.region===state.region) || exact[0] || null;
    filtered.sort((a,b) => {
      let diff = 0;
      switch (state.sort) {
        case 'age': diff = b.opened - a.opened; break;
        case 'wipe': diff = a.opened - b.opened; break;
        case 'id': diff = Number(a.id.slice(5))-Number(b.id.slice(5)); break;
        case 'type': diff = a.type.localeCompare(b.type); break;
        case 'name': diff = a.name.localeCompare(b.name); break;
        case 'occupancy':
          if (a.occupancy === null || b.occupancy === null) {
            diff = (a.occupancy === null) - (b.occupancy === null);
            if (diff) return diff;
          }
          diff = a.occupancy - b.occupancy;
      }
      return state.direction*diff || b.opened-a.opened || a.id.localeCompare(b.id);
    });
    const pages = Math.max(1,Math.ceil(filtered.length/pageSize));
    const page = Math.min(pages,Math.max(1,state.page));
    const start = (page-1)*pageSize;
    return {active:active.length, counts, count:filtered.length, saved:saved.length, alternative, id,
      fresh:active.filter(s => now-s.opened < 21600).length,
      newest:active.length ? now - Math.max(...active.map(s=>s.opened)) : null,
      pages, page, start, rows:filtered.slice(start,start+pageSize)};
  }
  // Compare sessions by region, ID and opening time. A reused ID is a different session.
  function changes(previous, next, region='all') {
    const rows = payload => new Map(payload.servers.filter(s=>region==='all' || s.region===region).map(s=>[key(s),s]));
    const before=rows(previous), after=rows(next);
    const added=[], removed=[], updated=[];
    for(const [id,server] of after) {
      const prior=before.get(id);
      if (!prior) {added.push(server);continue;}
      const fields=[];
      if (prior.name!==server.name) fields.push('Name changed');
      if (prior.type!==server.type && prior.type!=='unknown' && server.type!=='unknown')
        fields.push(types[prior.type]+' to '+types[server.type]);
      if (prior.occupancy!==null && server.occupancy!==null && prior.occupancy!==server.occupancy)
        fields.push('Population changed from '+levels[prior.occupancy]+' to '+levels[server.occupancy]);
      if (typeof prior.scheduled==='boolean' && typeof server.scheduled==='boolean' && prior.scheduled!==server.scheduled)
        fields.push('Opening details changed');
      if(fields.length) updated.push({server, fields});
    }
    for(const [id,server] of before) if(!after.has(id)) removed.push(server);
    return {added,removed,updated};
  }
  function session(data, selected, now) {
    const current=data.servers.find(s=>key(s)===key(selected));
    const expired=now >= selected.opened+week;
    return {server:current||selected, listed:!!current && !expired, expired};
  }
  function timer(seconds) {
    const left=Math.max(0,Math.floor(seconds)), days=Math.floor(left/86400);
    const pad=n=>String(n).padStart(2,'0');
    return (days?days+'d ':'')+[Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60].map(pad).join(':');
  }
  return {changes, session, timer, week, pageSize, levels, types, regions, key, duration, lookup, select, check};
})();
if (typeof module !== 'undefined') module.exports = Tracker;
