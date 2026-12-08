(function (window, document) {
  'use strict';

  const RACES = window.NEIS_PORTAL_RACES?.races || {};
  const ZONES = window.NEIS_PORTAL_RACES?.zones || [];
  const $ = id => document.getElementById(id);
  const state = {
    elections: [], election: null, races: [], raceKey: '', race: null,
    route: { level: 'overview', name: 'Nigeria' }, history: [],
    results: [], candidates: [], children: [], lgas: [], wards: [], pus: [],
    access: null, mapView: localStorage.getItem('neis:map-view') || 'map', mobilePane: 'results',
    request: 0, campaigns: [], campaignImpressions: new Set(), campaignTimer: null, allCandidates: [], baselines: {}, pageLife: null, tickerPaused: localStorage.getItem('neis:ticker-paused') === '1', routeScroll: 'top', workspaceModel: null, workspaceTrigger: null, workspaceDepth: 0, sheetTrigger: null, searchTimer: null
  };

  const schema = {
    president: { type: 'presidential', label: 'Presidential', mobileLabel: 'President', title: 'Presidential Election', overview: 'candidate', ticker: { mode: 'candidate', maxParties: 3, spreadTarget: 25 }, journey: ['overview', 'zone', 'state', 'lga', 'ward', 'pu'] },
    governor: { type: 'gubernatorial', label: 'Governorship', mobileLabel: 'Governor', title: 'Governorship Election', overview: 'contests', overviewTitle: 'Governorship race standings', unit: 'state contests', ticker: { mode: 'adaptive', familyUnit: 'states', maxParties: 3 }, journey: ['overview', 'state', 'lga', 'ward', 'pu'] },
    senate: { type: 'senatorial', label: 'Senate', mobileLabel: 'Senate', title: 'Senate Elections', overview: 'chamber', overviewTitle: 'Senate chamber standings', unit: 'seats', geographyLabel: 'States and FCT', majority: true, ticker: { mode: 'adaptive', familyUnit: 'seats', maxParties: 3, majority: true }, journey: ['overview', 'zone', 'state', 'district', 'lga', 'ward', 'pu'], seat: 'Senatorial District' },
    hor: { type: 'hor', label: 'House of Representatives', mobileLabel: 'House of Reps', title: 'House of Representatives Elections', overview: 'chamber', overviewTitle: 'House of Representatives standings', unit: 'seats', geographyLabel: 'States and FCT', majority: true, ticker: { mode: 'adaptive', familyUnit: 'seats', maxParties: 3, majority: true }, journey: ['overview', 'zone', 'state', 'district', 'lga', 'ward', 'pu'], seat: 'Federal Constituency' },
    assembly: { type: 'assembly', label: 'State House of Assembly', mobileLabel: 'State Assembly', title: 'State House of Assembly Elections', overview: 'chamber', overviewTitle: 'State Assembly seat standings', unit: 'seats', geographyLabel: 'State assemblies', majority: false, ticker: { mode: 'adaptive', familyUnit: 'seats', maxParties: 3 }, journey: ['overview', 'zone', 'state', 'district', 'lga', 'ward', 'pu'], seat: 'State Constituency' }
  };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const number = value => Number(value || 0).toLocaleString('en-NG');
  const compact = value => new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(value || 0));
  const compactPrecise = value => new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 2 }).format(Number(value || 0));
  const unwrap = payload => payload?.data !== undefined ? payload.data : payload;
  const states = () => window.NEIS_DATA?.STATES || [];
  const enrichState = item => {
    if (!item) return item;
    const source = state.races.find(r => String(r.state_code || '').toLowerCase() === String(item.code || '').toLowerCase())
      || state.races.find(r => normalize(r.state_name) === normalize(item.name));
    return { ...item, id: Number(item.id || source?.state_id || 0), code: item.code || source?.state_code };
  };
  const stateById = id => enrichState(states().find(item => Number(item.id) === Number(id)) || (() => { const row = state.races.find(r => Number(r.state_id) === Number(id)); return row ? { id: Number(id), name: row.state_name, code: row.state_code } : null; })());
  const stateByCode = code => enrichState(states().find(item => String(item.code).toLowerCase() === String(code).toLowerCase()));
  const stateByName = name => enrichState(states().find(item => normalize(item.name) === normalize(name) || normalize(item.name).includes(normalize(name))));
  const normalize = value => String(value || '').toLowerCase().replace(/nassarawa/g, 'nasarawa').replace(/fct\s*abuja|federalcapitalterritory/g, 'abuja').replace(/[^a-z0-9]/g, '');
  const normalizeGeoKey = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
    .replace(/(aiyedaade|ayeedade|ayedade|ayedaade)/g, 'ayedaade')
    .replace(/(aiyedire|ayedire)/g, 'ayedire')
    .replace(/ilesha/g, 'ilesa')
    .replace(/egbadonorth/g, 'yewanorth')
    .replace(/egbadosouth/g, 'yewasouth')
    .replace(/(gboyin|gbonyin|aiyekire|ayekire)/g, 'gbonyin')
    .replace(/nassarawaegon|nasarawaeggon|nasarawaegon/g, 'nasarawaeggon')
    .replace(/nassarawa/g, 'nasarawa')
    .replace(/(dawakikudu|dawakinkudu)/g, 'dawakikudu')
    .replace(/(dawakitofa|dawakintofa)/g, 'dawakitofa');
  const partyColor = code => ({
    APC: '#00A3E0', PDP: '#f34f54', LP: '#ff6f00', NNPP: '#ab47bc',
    APGA: '#ffc107', SDP: '#ef5350', ADC: '#66bb6a', YPP: '#26c6da',
    ADP: '#8d6e63', PRP: '#5c6bc0', A: '#008080', AA: '#4682B4',
    AAC: '#FF4500', APM: '#800080', APP: '#FF1493', BP: '#0000FF',
    NRM: '#008000', ZLP: '#9400D3', DLA: '#4B0082', NDC: '#ff5252',
    YP: '#26ab60', NDP: '#888888', OTHERS: '#78909c'
  }[String(code || '').toUpperCase()] || '#07864b');
  const partyName = code => ({ APC: 'All Progressives Congress', PDP: 'Peoples Democratic Party', LP: 'Labour Party', ADC: 'African Democratic Congress', NNPP: 'New Nigeria Peoples Party', APGA: 'All Progressives Grand Alliance', SDP: 'Social Democratic Party', AAC: 'African Action Congress', APM: 'Allied Peoples Movement', A: 'Accord', ADP: 'Action Democratic Party', BP: 'Boot Party', NRM: 'National Rescue Movement', OTHERS: 'Other political parties' }[String(code || '').toUpperCase()] || String(code || 'Political party'));
  const PARTY_FLAGS = {
    APC: 'https://apcregistration.com/assets/images/APC-logo.png',
    PDP: 'https://pdpnigeria.org/favicon.png',
    LP: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT3G2mLlzwN2Y8gr8_vy2xt8kWB7FhP9CDmzPo-cgoLtw&s',
    NNPP: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRvh1gcbMzKLFtdpxzg8ioLJerOh8VCapAo8oRMOryGzQ&s=10',
    APGA: 'https://officialapga.ng/apga-logo-new.png',
    SDP: 'https://sdpnigeria.com/_next/image?url=%2Fimages%2Flogo.png&w=128&q=75',
    ADC: 'https://adcregistration.ng/assets/adc-logo-nZLw9IFj.png',
    YPP: 'https://ohmvtkybtroemevescxk.supabase.co/storage/v1/object/public/ypp-assets/eda43526e_IMG_3014.png',
    ADP: 'https://www.adp.ng/logo.png',
    PRP: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSqjSQvgmFlnnC0lta3VrUhAcswCioNetB6IDO3LARSeQ&s=10',
    A: 'https://accordnational.com.ng/wp-content/uploads/2026/03/logo-1.jpg',
    AA: 'https://aaportal.ng/static/images/aa-logo.png',
    AAC: 'https://aacparty.com/images/logo.svg',
    APM: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTDwN8VgwwAf0pDRo0S2qU6kY6Dgbm-U4a1mMf7IU-tKQ&s=10',
    APP: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRTr8eDpWsNtg0hCHSlfhYAQIsfC0-Mpj9BtXW6SkE1&s=10',
    BP: 'https://boot.org.ng/images/boot_logo_2022_400px.png',
    NRM: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSD7vspgkXtMwiYmls1Lk59aPyBJjymNpeDqKQ1zXPrwA&s=10',
    ZLP: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRKY0zGYvsYa3gHTqP4cHNNGc3RrXnt6CLCqvKK2-SZCg&s=10',
    DLA: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQQ6GBOLBk_4pt0le06w_bayc0tbppLlsK4iIwZqXh3SQ&s=10',
    NDC: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQsghWMUS9fCL81YFhoJd7aEaPU3OSDhMz_INr5QDRA8AKIc-Z-u866ewk&s=10',
    YP: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSeYqcVSog3DrRUElwG9XL1CpPnE57AN7tQyntOEyp9Ww&s',
    NDP: 'https://www.ndpnigeria.org/logo-01.jpg'
  };
  const PARTY_CODE_BY_NAME = {
    ALLPROGRESSIVESCONGRESS: 'APC', PEOPLESDEMOCRATICPARTY: 'PDP', LABOURPARTY: 'LP',
    AFRICANDEMOCRATICCONGRESS: 'ADC', NEWNIGERIAPEOPLESPARTY: 'NNPP', ALLPROGRESSIVESGRANDALLIANCE: 'APGA',
    SOCIALDEMOCRATICPARTY: 'SDP', AFRICANACTIONCONGRESS: 'AAC', ALLIEDPEOPLESMOVEMENT: 'APM',
    ACCORD: 'A', ACTIONDEMOCRATICPARTY: 'ADP', BOOTPARTY: 'BP', NATIONALRESCUEMOVEMENT: 'NRM'
  };
  const partyLogo = code => {
    const norm = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!norm) return '';
    const key = PARTY_FLAGS[norm] ? norm : PARTY_CODE_BY_NAME[norm];
    // Unknown tokens (e.g. "Others", "Independent") have no artwork. Return '' so
    // no <img src> is emitted and the browser never fires a guaranteed-404 request.
    return key ? PARTY_FLAGS[key] : '';
  };
  // Emits an <img> only when a logo URL actually resolved, so an unknown party
  // never produces an empty src (which would request the current page) or a 404.
  const logoImgTag = url => url ? `<img src="${esc(url)}" alt="" onerror="this.remove()">` : '';
  const partyLogoImg = code => {
    const url = partyLogo(code);
    if (url) return logoImgTag(url);
    if (String(code || '').toUpperCase() === 'OTHERS') {
      return `<span class="party-logo-fallback" aria-hidden="true">···</span>`;
    }
    return '';
  };
  function partyBadgeHtml(party, logoUrl = null, color = null, solid = false) {
    if (!party || String(party).includes('—')) return '';
    const col = esc(color || partyColor(party));
    const url = logoUrl === false ? '' : (logoUrl || partyLogo(party));
    const full = partyName(party);
    const logoTag = url
      ? `<span class="party-badge-mini-wrap"><img class="party-badge-mini" src="${esc(url)}" alt="" loading="lazy" onerror="this.parentElement.remove()"></span>`
      : (String(party).toUpperCase() === 'OTHERS' && logoUrl !== false ? `<span class="party-badge-mini-wrap"><span class="party-logo-fallback" aria-hidden="true">···</span></span>` : '');
    const solidCls = solid ? ' is-solid' : '';
    return `<span class="party-badge-tag${solidCls}" style="--party:${col}" title="${esc(full || party)}">${logoTag}<span>${esc(party)}</span></span>`;
  }
  function leadingBadgeHtml(c) {
    if (!c || !c.party || String(c.party).includes('—')) return '';
    const col = esc(c.party_color || partyColor(c.party));
    const url = c.party_logo || partyLogo(c.party);
    const full = partyName(c.party);
    const logoTag = url
      ? `<span class="party-badge-mini-wrap"><img class="party-badge-mini" src="${esc(url)}" alt="" loading="lazy" onerror="this.parentElement.remove()"></span>`
      : (String(c.party).toUpperCase() === 'OTHERS' ? `<span class="party-badge-mini-wrap"><span class="party-logo-fallback" aria-hidden="true">···</span></span>` : '');
    return `<span class="leading-party-badge" style="--party:${col};background:${col}" title="${esc(full ? `Leading: ${full}` : c.party)}">${logoTag}<span>${esc(c.party)}</span></span>`;
  }
  const routeTitle = () => state.route.name || state.race?.title || 'Election results';
  const conciseDistrictName = value => String(value || '')
    .replace(/^\s*\d{4}\s+/, '')
    .replace(/\s+(?:Senatorial(?:\s+District)?|Federal\s+Constituency|State\s+Constituency)(?:\s+(?:By[-\s]?Elections?|Elections?))?\s*$/i, '')
    .replace(/\s+(?:HOR|House\s+of\s+Representatives|Assembly|State\s+House\s+of\s+Assembly)\s+By[-\s]?Elections?\s*$/i, '')
    .replace(/\s+By[-\s]?Elections?\s*$/i, '')
    .replace(/\s+Election\s*$/i, '')
    .trim() || String(value || 'Constituency');

  async function json(url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', ...options, signal: controller.signal });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.success === false) throw new Error(payload?.error || payload?.message || 'This information is temporarily unavailable.');
      return unwrap(payload);
    } finally { clearTimeout(timer); }
  }

  function lifecycle(election = state.election) {
    const raw = String(election?.status || '').toLowerCase();
    if (/declared|concluded|completed|closed/.test(raw)) return { key: 'concluded', label: 'Result Declared', copy: 'Official statutory declaration' };
    if (/collat|counting|in_progress|results/.test(raw)) return { key: 'collation', label: 'Collation in progress', copy: 'Returns update as collation centres publish' };
    if (/polls?_closed|voting_closed/.test(raw)) return { key: 'awaiting', label: 'Polls closed', copy: 'Awaiting collation returns' };
    if (/polls?_open|voting|active|live/.test(raw)) return { key: 'live', label: 'Voting in progress', copy: 'Voting under way' };
    const value = election?.date || election?.election_date || '', target = value ? new Date(`${value}T08:00:00+01:00`).getTime() : NaN;
    if (Number.isFinite(target) && Date.now() >= target) return { key: 'awaiting', label: 'Official phase update awaited', copy: 'Awaiting official confirmation' };
    return { key: 'upcoming', label: 'Pre-election', copy: '' };
  }

  function resolvedLifecycle(model, stats) {
    const base = lifecycle();
    if (base.key === 'upcoming' || base.key === 'concluded') return base;
    const electionHasResult = (state.races || []).some(race => ['reporting', 'complete', 'declared'].includes(raceStatusBucket(race)));
    const hasResult = electionHasResult || Number(stats?.reported || 0) > 0 || Number(stats?.valid || 0) > 0 || (model?.candidates || []).some(candidate => Number(candidate.votes || 0) > 0);
    if (hasResult) return { key: 'collation', label: 'Collation in progress', copy: 'Results update as collation centres publish returns.' };
    if (base.key === 'collation') return base;
    return base;
  }

  const activeLifecycle = () => state.pageLife || lifecycle();

  function raceStatusBucket(row = {}) {
    const raw = String(row.status || row.race_status || '').toLowerCase();
    const pct = Number(row.reporting_pct || row.coverage_pct || 0);
    const reported = Number(row.pus_reported || row.reported_pus || 0);
    const total = Number(row.pus_total || row.total_pu || row.total_pus || 0);

    if (/declared|concluded|completed|closed/.test(raw) || row.winner_candidate_id) return 'declared';
    if ((total > 0 && reported >= total) || pct >= 99.9) return 'complete';
    if (reported > 0 || pct > 0) return 'reporting';
    return 'awaiting';
  }

  function familyProgress(rows = scopedFamilyRaces()) {
    const counts = { declared: 0, complete: 0, reporting: 0, awaiting: 0 };
    rows.forEach(row => counts[raceStatusBucket(row)]++);
    return { ...counts, total: rows.length };
  }

  function familyCoverage(rows = scopedFamilyRaces()) {
    const stateCodes = new Set(), stateIds = new Set(); let registered = 0, pollingUnits = 0, wards = 0, lgas = 0, candidateLists = 0;
    rows.forEach(row => {
      pollingUnits += Number(row.total_pu || 0); wards += Number(row.total_wards || 0); lgas += Number(row.total_lgas || 0); if (Number(row.candidate_count || 0) > 0) candidateLists++;
      const code = String(row.state_code || '').toUpperCase(), id = Number(row.state_id || 0), key = code || String(id);
      if (!key || stateCodes.has(key) || stateIds.has(id)) return;
      if (code) stateCodes.add(code); if (id) stateIds.add(id);
      registered += Number(row.state_registered_voters || window.NEIS_DATA?.STATE_META?.[code]?.registered_voters || 0);
    });
    return { registered, pollingUnits, wards, lgas, candidateLists, states: stateCodes.size || stateIds.size, total: rows.length };
  }

  // Per-state geography, restricted to the states this race family actually contests:
  // sums each state once, so LGAs shared by two constituencies are not counted twice.
  async function nationalGeography(eid, route, stateIds) {
    const data = await json(`/api/v1/results/national/${eid}`).catch(() => null);
    const rows = (Array.isArray(data?.state_coverage) ? data.state_coverage : []).filter(row =>
      (!stateIds || stateIds.has(Number(row.state_id))) && (route?.level !== 'zone' || normalize(row.zone) === normalize(route.zoneCode)));
    if (!rows.length) return null;
    return rows.reduce((totals, row) => ({
      lgas: totals.lgas + Number(row.lgas_total || 0),
      wards: totals.wards + Number(row.wards_total || 0),
      pus: totals.pus + Number(row.pus_total || 0)
    }), { lgas: 0, wards: 0, pus: 0 });
  }

  function raceKey(type) { return ({ presidential: 'president', gubernatorial: 'governor', senatorial: 'senate', hor: 'hor', assembly: 'assembly' })[type] || type; }
  function uniqueRaces(rows) {
    const seen = new Set();
    return rows.filter(row => { const key = raceKey(row.race_type); if (!schema[key] || seen.has(key)) return false; seen.add(key); return true; });
  }

  function electionName(e) { return e?.label || e?.name || 'Election'; }
  function electionCategory(e) {
    const value = String(e?.category || e?.type || '').toLowerCase();
    if (value.includes('by')) return 'By-elections';
    if (value.includes('off') || value.includes('govern')) return 'Off-cycle elections';
    if (value.includes('general')) return 'General elections';
    return 'Other elections';
  }

  async function init() {
    bindStaticEvents();
    initHeaderStatus();
    applyTheme(localStorage.getItem('neis-theme') || localStorage.getItem('neis:theme') || 'light');
    showAppLoader('Preparing election results');
    try {
      const [payload, baselines] = await Promise.all([json('/api/v1/elections'), json('/assets/json/election_baselines.json').catch(() => ({})), loadCampaigns()]);
      state.baselines = baselines || {};
      state.elections = Array.isArray(payload) ? payload : (payload?.elections || []);
      const params = new URLSearchParams(location.search);
      const wanted = Number(params.get('election_id') || payload?.active_id || state.elections[0]?.id || 0);
      const selected = state.elections.find(e => Number(e.id) === wanted) || state.elections[0];
      if (!selected) throw new Error('No public election is available yet.');
      await selectElection(selected, false);
      restoreDeepLink(params);
      updateUrl(false);
      startLivePolling();
    } catch (error) { hideAppLoader(); renderFailure(error.message); }
  }

  function scheduleNextPoll() {
    if (state.livePollingTimer) clearTimeout(state.livePollingTimer);
    // Stagger between 27,000ms and 33,000ms (aligns with 30s Nginx/Cloudflare microcache)
    const delay = Math.floor(27000 + Math.random() * 6000);
    state.livePollingTimer = setTimeout(async () => {
      if (!document.hidden && navigator.onLine) {
        const key = lifecycle().key;
        if (['live', 'awaiting', 'collation', 'active'].includes(key)) {
          try {
            await render(true); // background silent render without disruptive full-screen spinner
          } catch (_) { }
        }
      }
      scheduleNextPoll();
    }, delay);
  }

  function startLivePolling() {
    scheduleNextPoll();

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) {
        const key = lifecycle().key;
        if (['live', 'awaiting', 'collation', 'active'].includes(key)) {
          render(true).catch(() => { });
        }
        scheduleNextPoll();
      }
    });
  }

  async function selectElection(election, push = true) {
    const loaderStarted = performance.now();
    state.election = election;
    closeWorkspace(false, false); state.route = { level: 'overview', name: 'Nigeria' }; state.history = []; state.workspaceDepth = 0; state.mobilePane = 'results'; state.routeScroll = 'top';
    $('electionLabel').textContent = electionName(election);
    closeSheets(); showAppLoader(push ? 'Preparing ' + electionName(election) : 'Preparing election results');
    try {
      const payload = await json(`/api/v1/elections/${Number(election.id)}/races`);
      state.races = Array.isArray(payload) ? payload : (payload?.races || []);
      const available = uniqueRaces(state.races);
      const params = new URLSearchParams(location.search);
      let key = params.get('race') || state.raceKey;
      if (!available.some(row => raceKey(row.race_type) === key)) key = raceKey(available[0]?.race_type || '');
      state.raceKey = key; state.race = schema[key];
      const onlyRace = state.races.length === 1 ? state.races[0] : null;
      if (onlyRace && electionCategory(election) === 'By-elections') {
        const place = stateById(onlyRace.state_id) || stateByCode(onlyRace.state_code) || {};
        state.route = ['senate', 'hor', 'assembly'].includes(key)
          ? { level: 'district', id: onlyRace.id, raceId: onlyRace.id, stateId: Number(onlyRace.state_id), name: onlyRace.label || electionName(election), stateName: place.name || election.state_name }
          : { level: 'state', id: Number(onlyRace.state_id), stateId: Number(onlyRace.state_id), code: place.code || onlyRace.state_code, name: place.name || election.state_name, raceId: onlyRace.id };
      }
      renderRaceStrip();
      window.NEISApp = { activeElection: state.election, currentRace: key, currentRaces: state.races, getActiveElectionId: () => Number(state.election?.id || 0) };
      if (push) updateUrl(true);
      const openingTime = performance.now() - loaderStarted;
      if (openingTime < 650) await new Promise(resolve => setTimeout(resolve, 650 - openingTime));
      hideAppLoader(); showLoading('Opening ' + state.race.label + ' results');
      await render();
      loadAccess();
    } catch (error) { hideAppLoader(); renderFailure(error.message); }
  }

  async function selectRace(key) {
    if (!schema[key] || key === state.raceKey) return;
    closeWorkspace(false, false); state.raceKey = key; state.race = schema[key]; state.route = { level: 'overview', name: 'Nigeria' }; state.history = []; state.workspaceDepth = 0; state.mobilePane = 'results'; state.routeScroll = 'top';
    renderRaceStrip(); updateUrl(true); showLoading(`Opening ${state.race.label} results`); await render();
  }

  function renderRaceStrip() {
    const rows = uniqueRaces(state.races);
    const strip = $('raceStrip'), single = rows.length <= 1;
    strip.hidden = single;
    strip.style.setProperty('--race-columns', Math.min(Math.max(rows.length, 1), 4));
    $('portalControls').classList.toggle('single-race', single);
    strip.innerHTML = rows.map(row => { const key = raceKey(row.race_type), item = schema[key]; return `<button class="race-pill ${key === state.raceKey ? 'active' : ''}" type="button" data-race="${key}"><span aria-hidden="true">${raceIcon(key)}</span><b data-mobile-label="${esc(item.mobileLabel || item.label)}">${esc(item.label)}</b><small>${esc(raceMeta(key))}</small></button>`; }).join('');
    syncRaceBottomNav(rows);
  }

  function syncRaceBottomNav(rows = uniqueRaces(state.races)) {
    const nav = $('raceBottomNav'); if (!nav) return;
    const keys = new Set(rows.map(row => raceKey(row.race_type)));
    nav.hidden = keys.size <= 1;
    nav.querySelectorAll('[data-mobile-race]').forEach(button => {
      const key = button.dataset.mobileRace, available = keys.has(key);
      button.hidden = !available;
      button.classList.toggle('active', available && key === state.raceKey);
      button.setAttribute('aria-current', available && key === state.raceKey ? 'page' : 'false');
    });
  }

  function raceIcon(key) {
    const icons = {
      president: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-4 3.1-6 7-6s6.2 2 7 6"/></svg>',
      governor: '<svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
      senate: '<svg viewBox="0 0 24 24"><path d="m3 9 9-5 9 5M4 20h16M6 9v8m4-8v8m4-8v8m4-8v8"/></svg>',
      hor: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.5-4 2.5-6 6-6s5.5 2 6 6m0-5c3.2 0 5 1.7 5.5 5"/></svg>',
      assembly: '<svg viewBox="0 0 24 24"><path d="m14 5 5 5m-8-2 5 5M5 19l8-8m-9 9h8M13 4l7 7"/></svg>'
    }; return icons[key] || '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>';
  }

  function raceMeta(key) {
    const count = state.races.filter(row => raceKey(row.race_type) === key).length;
    if (key === 'president') return 'National';
    if (key === 'governor') return count === 1 ? 'Statewide' : `${count} states`;
    return `${number(count)} seat${count === 1 ? '' : 's'}`;
  }

  function showLoading(label) {
    $('portalView').innerHTML = `<div class="portal-loading-shell" role="status" aria-label="${esc(label)}">
      <div class="loading-intro"><span class="loading-line short"></span><span class="loading-line title"></span><span class="loading-line medium"></span><span class="loading-meta"></span></div>
      <div class="loading-section-label"></div>
      <div class="loading-coverage">${Array(4).fill('<span class="loading-stat"></span>').join('')}</div>
      <div class="loading-columns"><div class="loading-panel">${Array(5).fill('<span class="loading-row"></span>').join('')}</div><div class="loading-panel">${Array(5).fill('<span class="loading-place"></span>').join('')}</div></div>
    </div>`;
  }

  function showAppLoader(label = 'Preparing election results') {
    const loader = $('portalAppLoader'), text = $('portalLoaderText');
    if (text) text.textContent = label;
    if (loader) { loader.classList.add('open'); loader.setAttribute('aria-hidden', 'false'); }
  }

  function hideAppLoader() {
    const loader = $('portalAppLoader');
    if (loader) { loader.classList.remove('open'); loader.setAttribute('aria-hidden', 'true'); }
  }

  function showDrillLoading(label = 'Opening result') {
    clearDrillLoading();
    const workspace = $('resultWorkspace'), panel = $('resultWorkspacePanel'), body = $('resultWorkspaceBody');
    if (isWorkspaceRoute() && workspace && panel && body && $('portalView')?.childElementCount) {
      const parent = workspaceParentContext({});
      panel.dataset.mode = 'detail';
      $('resultWorkspaceTitle').textContent = parent.title;
      $('resultWorkspaceSubtitle').textContent = parent.subtitle;
      $('resultWorkspaceBack').hidden = !workspaceHasBack();
      renderWorkspaceBreadcrumbs();
      body.innerHTML = `<div class="workspace-route-loading" role="status" aria-label="${esc(label)}"><span class="route-loading-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>`;
      body.scrollTop = 0;
      workspace.hidden = false;
      workspace.setAttribute('aria-hidden', 'false');
      setWorkspaceBackgroundInert(true);
      document.body.classList.add('workspace-open');
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => workspace.classList.add('open'));
      return;
    }
    const loader = document.createElement('div');
    loader.className = 'route-loading'; loader.id = 'routeLoading'; loader.setAttribute('role', 'status');
    loader.innerHTML = `<span class="route-loading-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(label)}</span>`;
    document.body.appendChild(loader);
  }

  function clearDrillLoading() { document.getElementById('routeLoading')?.remove(); }

  async function render() {
    const token = ++state.request;
    // The accuracy read used to begin only after the page it belongs to had been painted, which put its own
    // 0.6–1.2s behind the result payload's ~0.7s and made the card the last thing to land. It is asked for at
    // the same moment as the results now, and the route token abandons both if the citizen moves on.
    state.accuracyPrefetch = prefetchAccuracy();
    try {
      const model = await loadModel();
      if (token !== state.request) return;
      if (isWorkspaceRoute() && $('portalView')?.childElementCount) drawWorkspace(model);
      else drawPage(model);
    } catch (error) {
      if (token !== state.request) return;
      state.accuracyPrefetch = null;
      if (isWorkspaceRoute() && $('portalView')?.childElementCount) renderWorkspaceFailure(error.message);
      else renderFailure(error.message);
    }
  }

  async function loadModel() {
    const route = state.route;
    if (route.level === 'lga') return loadLgaModel();
    if (route.level === 'ward') return loadWardModel();
    if (route.level === 'pu') return loadPuModel();
    if (route.level === 'state' || route.level === 'district') return loadRaceAreaModel();
    return loadOverviewModel();
  }

  async function loadOverviewModel() {
    const eid = Number(state.election.id), key = state.raceKey, route = state.route;
    if (key === 'president') {
      const data = await json(`/api/v1/results/national/${eid}`);
      const coverageRows = Array.isArray(data?.state_coverage) ? data.state_coverage : [];
      const scopedCoverage = route.level === 'zone' ? coverageRows.filter(row => normalize(row.zone) === normalize(route.zoneCode)) : coverageRows;
      const coverage = scopedCoverage.reduce((totals, row) => ({
        registered: totals.registered + Number(row.registered_voters || 0),
        lgas: totals.lgas + Number(row.lgas_total || 0),
        wards: totals.wards + Number(row.wards_total || 0),
        pus: totals.pus + Number(row.pus_total || 0),
        states: totals.states + 1
      }), { registered: 0, lgas: 0, wards: 0, pus: 0, states: 0 });
      const coveredStateIds = new Set(scopedCoverage.map(row => Number(row.state_id)));
      if (route.level === 'zone') {
        coverage.reported = (data?.state_results || []).filter(row => coveredStateIds.has(Number(row.state_id))).reduce((sum, row) => sum + Number(row.pus_reported || 0), 0);
      } else {
        coverage.reported = Number(data?.pus_reported ?? 0);
      }
      if (coverage.pus > 0 && coverage.reported > coverage.pus) {
        coverage.reported = coverage.pus;
      }
      let candidates;
      let zoneStats = null;
      if (route.level === 'zone') {
        const zCandidates = data?.zone_candidates?.[route.zoneCode] || [];
        const natMap = new Map((data?.candidates || []).map(c => [String(c.name || '').toLowerCase(), c]));
        if (zCandidates.length) {
          candidates = normalizeCandidates(zCandidates.map(zc => {
            const nat = natMap.get(String(zc.name || '').toLowerCase()) || {};
            return {
              ...nat,
              ...zc,
              photo: zc.photo || zc.photo_url || nat.photo || nat.photo_url || '',
              photo_url: zc.photo_url || zc.photo || nat.photo_url || nat.photo || '',
              logo: zc.party_logo || zc.logo_url || nat.party_logo || nat.logo || partyLogo(zc.party),
              party_logo: zc.party_logo || zc.logo_url || nat.party_logo || nat.logo || partyLogo(zc.party),
              color: zc.party_color || nat.party_color || nat.color || partyColor(zc.party)
            };
          }));
        } else {
          // Strict hierarchical isolation: unreturned zone displays zeroed ballot slate, never national tallies
          candidates = normalizeCandidates((data?.candidates || []).map(c => ({
            ...c,
            votes: 0,
            pct: 0,
            is_leading: false,
            valid_votes: 0,
            registered_voters: 0,
            accredited_voters: 0,
            rejected_votes: 0,
            pus_reported: 0
          })));
        }
        zoneStats = (data?.zone_results || []).find(row => normalize(row.zone) === normalize(route.zoneCode) || normalize(row.zone_name) === normalize(route.name)) || null;
      } else {
        candidates = normalizeCandidates(data?.candidates || []);
      }
      const children = route.level === 'zone'
        ? zoneStates(route.zoneCode).map(item => { const scope = scopedCoverage.find(row => Number(row.state_id) === Number(item.id) || normalize(row.state_name) === normalize(item.name)) || {}, result = (data?.state_results || []).find(row => Number(row.state_id) === Number(scope.state_id || item.id) || normalize(row.state_name) === normalize(item.name)) || {}; return { ...item, id: Number(scope.state_id || item.id), code: item.code || scope.state_code, meta: Object.keys(result).length ? placeProgressLabel(result) : item.meta, statusKey: Object.keys(result).length ? placeProgressKey(result) : 'awaiting', party: result.leading_party || '', party_color: result.party_color || '', party_logo: result.party_logo || partyLogo(result.leading_party) || '', kind: 'state' }; })
        : ZONES.map(zone => { const result = (data?.zone_results || []).find(row => normalize(row.zone) === normalize(zone.code) || normalize(row.zone_name) === normalize(zone.name)) || {}; return { id: zone.code, name: zone.name, meta: Object.keys(result).length ? placeProgressLabel(result) : `${zone.states.length} states`, statusKey: Object.keys(result).length ? placeProgressKey(result) : 'awaiting', party: result.leading_party || '', party_color: result.party_color || '', party_logo: result.party_logo || partyLogo(result.leading_party) || '', kind: 'zone' }; });
      return { kind: 'race', candidates, children, raw: data, coverage, zoneStats, raceId: Number(state.races.find(row => row.race_type === 'presidential')?.id || 0), title: overviewPageTitle(route), subtitle: electionDescriptor(), childTitle: route.level === 'zone' ? `States in ${route.name}` : 'Geopolitical zones', childHint: route.level === 'zone' ? 'Choose a state to inspect its result' : 'Choose a geopolitical zone to continue' };
    }
    const geography = nationalGeography(eid, route, new Set(state.races.filter(row => raceKey(row.race_type) === key).map(row => Number(row.state_id))));
    if (['senate', 'hor', 'assembly'].includes(key)) {
      const endpoint = key === 'senate' ? 'senate' : key;
      const rows = await json(`/api/v1/results/${endpoint}/${eid}`).catch(() => []);
      const family = state.races.filter(row => raceKey(row.race_type) === key);
      const pluralityParty = subRaces => {
        const counts = {};
        subRaces.forEach(r => {
          const res = (rows || []).find(x => Number(x.race_id) === Number(r.id) || (r.senatorial_district_id && Number(x.senatorial_district_id) === Number(r.senatorial_district_id)) || (r.federal_constituency_id && Number(x.federal_constituency_id) === Number(r.federal_constituency_id)));
          const code = r.winner_party || (res && (Number(res.votes) > 0 || Number(res.pus_reported) > 0) ? (res.winner_party || res.leading_party || res.party) : '');
          if (code && !String(code).includes('—')) counts[code] = (counts[code] || 0) + 1;
        });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        return sorted.length ? sorted[0][0] : '';
      };
      const children = route.level === 'zone'
        ? zoneStates(route.zoneCode).map(item => {
          const races = family.filter(row => Number(row.state_id) === Number(item.id));
          const topParty = pluralityParty(races);
          return { ...item, meta: familyScopeMeta(races, state.race.seat), statusKey: familyScopeStatus(races), party: topParty || '', party_color: topParty ? partyColor(topParty) : '' };
        })
        : ZONES.map(zone => {
          const names = new Set((zone.states || []).map(normalize));
          const races = family.filter(row => names.has(normalize(row.state_name || stateById(row.state_id)?.name)));
          const topParty = pluralityParty(races);
          return { id: zone.code, name: zone.name, meta: familyScopeMeta(races, state.race.seat), statusKey: familyScopeStatus(races), kind: 'zone', party: topParty || '', party_color: topParty ? partyColor(topParty) : '' };
        });
      const scopeRaces = route.level === 'zone'
        ? (() => {
            const z = ZONES.find(item => item.code === route.zoneCode);
            const names = new Set((z?.states || []).map(normalize));
            return family.filter(row => names.has(normalize(row.state_name || stateById(row.state_id)?.name)));
          })()
        : family;
      const seatCounts = {};
      scopeRaces.forEach(r => {
        const res = (rows || []).find(x => Number(x.race_id) === Number(r.id) || (r.senatorial_district_id && Number(x.senatorial_district_id) === Number(r.senatorial_district_id)) || (r.federal_constituency_id && Number(x.federal_constituency_id) === Number(r.federal_constituency_id)));
        const code = r.winner_party || (res && (Number(res.votes) > 0 || Number(res.pus_reported) > 0) ? (res.winner_party || res.leading_party || res.party) : '');
        if (code && !String(code).includes('—')) seatCounts[code] = (seatCounts[code] || 0) + 1;
      });
      const totalLeadingSeats = Object.values(seatCounts).reduce((sum, n) => sum + n, 0);
      const seatStandings = Object.entries(seatCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([party, seats]) => ({
          name: window.NEIS_DATA?.PARTIES?.[party]?.full || party,
          party,
          votes: seats,
          pct: totalLeadingSeats > 0 ? Math.round((seats / totalLeadingSeats) * 1000) / 10 : 0,
          color: partyColor(party),
          photo: partyLogo(party),
        }));
      const chamberSummary = {
        projected: totalLeadingSeats,
        total: scopeRaces.length,
        majority: state.race.majority && route.level === 'overview' ? Math.floor(scopeRaces.length / 2) + 1 : 0
      };
      return { kind: 'multi-overview', overviewMode: state.race.overview, candidates: seatStandings, chamberSummary, children, raw: rows, coverage: await geography, nationalResults: key === 'assembly' ? [] : chamberStateResults(family, rows), title: overviewPageTitle(route), subtitle: electionDescriptor(), childTitle: route.level === 'zone' ? `States in ${route.name}` : 'Geopolitical zones', childHint: route.level === 'zone' ? 'Choose a state to inspect its contests' : 'Choose a geopolitical zone to continue' };
    }
    const govRaces = state.races.filter(r => r.race_type === 'gubernatorial');
    if (govRaces.length === 1) {
      const race = govRaces[0], st = stateById(race.state_id) || stateByCode(race.state_code) || { id: race.state_id, name: race.state_name || race.label };
      state.route = { level: 'state', id: st.id, stateId: st.id, code: st.code, name: st.name, raceId: race.id };
      return loadRaceAreaModel();
    }
    const rows = await json(`/api/v1/results/governor/${eid}`).catch(() => []);
    const children = govRaces.map(r => { const st = stateById(r.state_id) || stateByCode(r.state_code) || {}; const lead = (rows || []).find(x => Number(x.state_id) === Number(r.state_id)) || {}, pre = lifecycle().key === 'upcoming'; return { id: st.id || r.state_id, name: st.name || r.state_name || r.label, code: st.code || r.state_code, meta: pre ? `${number(r.total_pu)} Polling Units` : raceCardMeta(r), badge: pre ? `${number(r.candidate_count)} candidate${Number(r.candidate_count) === 1 ? '' : 's'}` : '', statusKey: raceStatusBucket(r), raceId: r.id, kind: 'state', party: lead.party }; });
    return { kind: 'multi-overview', overviewMode: state.race.overview, candidates: [], children, raw: rows, coverage: await geography, title: overviewPageTitle(), subtitle: electionDescriptor(), childTitle: 'Governorship state registry', childHint: 'Choose a state to view its candidates, election information and results' };
  }

  async function loadRaceAreaModel() {
    const route = state.route, eid = Number(state.election.id), sid = Number(route.stateId || route.id);
    const all = await json(`/api/v1/results/state/${sid}/${eid}/${state.race.type}`).catch(() => []);
    const rows = Array.isArray(all) ? all : [];
    if (route.level === 'state' && ['senate', 'hor', 'assembly'].includes(state.raceKey) && !route.raceId) {
      const races = state.races.filter(r => r.race_type === state.race.type && Number(r.state_id) === sid);
      const seatNoun = state.race.seat || 'Contest';
      const pluralSeat = seatNoun.endsWith('y') ? seatNoun.slice(0, -1) + 'ies' : seatNoun + 's';
      return {
        kind: 'selector',
        candidates: [],
        children: races.map(r => {
          const rRows = rows.filter(x => Number(x.race_id) === Number(r.id));
          const lead = rRows.find(x => x.is_leading) || rRows.slice().sort((a, b) => (Number(b.votes) || 0) - (Number(a.votes) || 0))[0] || {};
          const party = r.winner_party || ((lead.votes > 0 || lead.pus_reported > 0) ? lead.party : '');
          const candForParty = rRows.find(x => String(x.party || '').toUpperCase() === String(party).toUpperCase());
          const party_color = party ? (candForParty?.party_color || candForParty?.color_hex || partyColor(party)) : '';
          const party_logo = party ? (candForParty?.party_logo || candForParty?.logo || partyLogo(party)) : '';
          return {
            id: r.id,
            name: conciseDistrictName(r.label || r.name || `${seatNoun} ${r.id}`),
            meta: raceCardMeta(r),
            statusKey: raceStatusBucket(r),
            kind: 'district',
            raceId: r.id,
            stateId: sid,
            party: party || '',
            party_color,
            party_logo
          };
        }),
        raw: rows,
        title: route.name,
        subtitle: electionDescriptor(),
        childTitle: `${pluralSeat} in ${route.name}`,
        childHint: `Choose a ${seatNoun.toLowerCase()} to continue`
      };
    }
    const raceId = Number(route.raceId || state.races.find(r => r.race_type === state.race.type && Number(r.state_id) === sid)?.id || 0);
    const scoped = raceId ? rows.filter(r => Number(r.race_id) === raceId) : rows;
    let candidates = normalizeCandidates(scoped);
    if (!candidates.length && state.raceKey === 'president' && state.candidates?.length) {
      candidates = state.candidates.map(c => ({ ...c, votes: 0, pct: 0, is_leading: false }));
    }
    const lgas = await loadLgaIndex(sid, raceId);
    state.lgas = lgas;
    const title = route.level === 'district' ? conciseDistrictName(route.name) : route.name;
    const subtitle = electionDescriptor();
    return { kind: 'race-area', candidates, children: lgas.map(lgaChild), lgas, raw: scoped, title, subtitle, childTitle: 'Explore LGAs', childHint: 'Use the map or list to open an LGA', raceId };
  }

  async function loadLgaIndex(stateId, raceId) {
    const params = new URLSearchParams({ state_id: String(stateId), race_type: state.race.type }); if (raceId) params.set('race_id', String(raceId));
    return await json(`/api/v1/results/lga/${Number(state.election.id)}?${params}`).catch(() => []);
  }

  function lgaChild(row) { const hasVotes = Number(row.pus_reported || 0) > 0; return { id: row.lga_id || row.id, name: row.lga_name, meta: placeProgressLabel(row, 'Polling Units'), statusKey: placeProgressKey(row), party: (hasVotes && row.leading_party) ? row.leading_party : '', party_color: (hasVotes && (row.party_color || row.color_hex)) ? (row.party_color || row.color_hex) : '', party_logo: (hasVotes && row.party_logo) ? row.party_logo : '', kind: 'lga', raw: row }; }

  async function loadLgaModel() {
    const r = state.route, params = new URLSearchParams({ state_id: String(r.stateId), lga_name: r.name, race_type: state.race.type }); if (r.raceId) params.set('race_id', String(r.raceId));
    if (!(state.lgas || []).some(row => Number(row.lga_id || row.id) === Number(r.id) || normalizeGeoKey(row.lga_name) === normalizeGeoKey(r.name))) state.lgas = await loadLgaIndex(r.stateId, r.raceId);
    const rows = await json(`/api/v1/results/lga/${Number(state.election.id)}?${params}`);
    const candidates = normalizeCandidates(rows), raceId = Number(r.raceId || rows[0]?.race_id || 0);
    const directory = await loadGranularDirectory({ lgaId: r.id, raceId });
    state.wards = directory.wards;
    return { kind: 'lga', candidates, children: directory.wards.map(w => ({ id: w.ward_id, name: w.ward_name, code: w.ward_code, meta: placeProgressLabel(w, 'Polling Units'), statusKey: placeProgressKey(w), party: w.leading_party || '', party_color: w.party_color || w.color_hex || '', party_logo: w.party_logo || '', kind: 'ward', raw: w })), raw: rows, title: r.name, subtitle: electionDescriptor(), childTitle: `Wards in ${r.name}`, childHint: 'Choose a Ward to continue', raceId, locked: directory.locked };
  }

  async function loadGranularDirectory({ lgaId, raceId }) {
    if (state.access?.granular_allowed === false && state.access?.access_level !== 'public_granular') return { wards: [], locked: true };
    try {
      const q = new URLSearchParams({ election_id: String(state.election.id), lga_id: String(lgaId), race_id: String(raceId), directory: '1' });
      const payload = await json(`/api/v1/public/granular?${q}`); return { wards: Array.isArray(payload?.wards) ? payload.wards : [], locked: false };
    } catch (error) { if (/access|pass|unlock|payment/i.test(error.message)) return { wards: [], locked: true }; throw error; }
  }

  async function loadWardModel() {
    const r = state.route, q = new URLSearchParams({ election_id: String(state.election.id), ward_id: String(r.id), race_id: String(r.raceId), page: '1', per_page: '300' });
    const payload = await json(`/api/v1/public/granular?${q}`), rows = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
    state.pus = rows;
    return { kind: 'ward', candidates: normalizeCandidates(payload?.results || []), children: rows.map(p => ({ id: p.id || p.pu_id, name: p.name || p.polling_unit_name, code: p.pu_code, meta: Number(p.has_result || p.sources_count) ? 'Result published' : lifecycle().key === 'upcoming' ? 'Polling Unit' : 'Awaiting result', statusKey: Number(p.has_result || p.sources_count) ? 'complete' : 'awaiting', party: p.leading_party || '', party_color: p.party_color || p.color_hex || '', party_logo: p.party_logo || '', kind: 'pu', raw: p })), raw: payload, title: r.name, subtitle: electionDescriptor(), childTitle: `Polling Units in ${r.name}`, childHint: 'Choose a Polling Unit to continue', raceId: r.raceId };
  }

  async function loadPuModel() {
    const r = state.route, q = new URLSearchParams({ election_id: String(state.election.id), pu_id: String(r.id), race_id: String(r.raceId) }), payload = await json(`/api/v1/public/granular?${q}`);
    const rows = Array.isArray(payload?.results) ? payload.results : Array.isArray(payload) ? payload : [];
    return { kind: 'pu', candidates: normalizeCandidates(rows), children: [], raw: payload, title: r.name, subtitle: electionDescriptor(), childTitle: '', raceId: r.raceId };
  }

  function normalizeCandidates(rows) {
    const list = (Array.isArray(rows) ? rows : []).map(row => {
      const party = row.party || row.party_code || row.leading_party || '';
      return {
        name: row.name || row.full_name || row.candidate_name || row.leading_candidate || 'Candidate',
        party,
        votes: Number(row.votes || row.total_votes || row.national_votes || 0),
        pct: Number(row.pct || row.vote_pct || row.percentage || 0),
        states25: Number(row.states_25_pct || 0),
        photo: row.photo || row.photo_url || '',
        logo: row.party_logo || row.logo_url || row.logo || partyLogo(party),
        color: row.party_color || row.color_hex || partyColor(party),
        running_mate: row.running_mate || row.deputy || row.vice || '',
        is_incumbent: Boolean(row.is_incumbent || row.incumbent || Number(row.is_incumbent) === 1 || Number(row.incumbent) === 1),
        raw: row
      };
    });
    const total = list.reduce((sum, row) => sum + row.votes, 0); list.forEach(row => { if (!row.pct && total) row.pct = row.votes / total * 100; }); return list.sort((a, b) => b.votes - a.votes);
  }

  function placeProgressNumbers(row = {}) {
    const reported = Number(row.pus_reported || row.reported_pus || row.results_published || 0), total = Number(row.pus_total || row.total_pu || row.total_pus || 0);
    return { reported, total, pct: total ? Math.min(100, reported / total * 100) : Number(row.reporting_pct || 0) };
  }

  function placeProgressKey(row = {}) {
    const { reported, total } = placeProgressNumbers(row);
    if (total && reported >= total) return 'complete';
    if (reported > 0) return 'reporting';
    return 'awaiting';
  }

  function placeProgressLabel(row = {}, noun = 'Polling Units') {
    const life = lifecycle(), { reported, total, pct } = placeProgressNumbers(row);
    if (life.key === 'upcoming') return total ? `${number(total)} ${noun}` : 'Race information';
    if (life.key === 'live' && !reported) return total ? `Voting in progress · ${number(total)} ${noun}` : 'Voting in progress';
    if (total && reported >= total) return `All ${number(total)} results published`;
    if (life.key === 'concluded' && reported > 0) return `${pct.toFixed(1)}% collated · ${number(reported)} of ${number(total)}`;
    if (reported > 0) return `${pct.toFixed(1)}% reporting · ${number(reported)} of ${number(total)}`;
    return 'Results not started';
  }

  function raceCardMeta(row = {}) {
    const life = lifecycle(), bucket = raceStatusBucket(row), pct = Number(row.reporting_pct || 0);
    if (life.key === 'upcoming') return state.race.seat || 'Scheduled race';
    if (bucket === 'declared') return 'Declared';
    if (bucket === 'complete') return 'Collation complete · Declaration awaited';
    if (bucket === 'reporting') return pct ? `Results coming in · ${pct.toFixed(1)}%` : 'Results coming in';
    return life.key === 'live' ? 'Voting in progress' : 'Awaiting first result';
  }

  function pluralNoun(noun) { return /y$/i.test(noun) ? `${noun.replace(/y$/i, '')}ies` : `${noun}s`; }

  function familyScopeMeta(rows = [], noun = 'races') {
    if (!rows.length) return 'Results not published yet';
    if (lifecycle().key === 'upcoming') return `${number(rows.length)} ${rows.length === 1 ? noun : pluralNoun(noun)}`;
    const progress = familyProgress(rows);
    if (progress.declared === progress.total) return `All ${number(progress.total)} declared`;
    if (progress.declared) return `${number(progress.declared)} of ${number(progress.total)} declared`;
    if (progress.reporting || progress.complete) return `${number(progress.reporting + progress.complete)} of ${number(progress.total)} reporting`;
    return lifecycle().key === 'live' ? 'Voting in progress' : 'Awaiting first results';
  }

  function familyScopeStatus(rows = []) {
    if (!rows.length) return 'awaiting';
    const progress = familyProgress(rows);
    if (progress.declared === progress.total) return 'declared';
    if (progress.declared || progress.complete || progress.reporting) return 'reporting';
    return 'awaiting';
  }

  function year() { return state.election?.year || String(state.election?.date || state.election?.election_date || '').slice(0, 4) || '2027'; }
  function electionDescriptor() { let name = { president: 'Presidential election', governor: 'Governorship election', senate: 'Senate election', hor: 'House of Representatives election', assembly: 'State House of Assembly election' }[state.raceKey] || 'Election'; if (/by[_\s-]?election/i.test(String(state.election?.category || state.election?.type || ''))) name = name.replace(/ election$/i, ' by-election'); return `${year()} ${name}`; }
  function overviewPageTitle(route = state.route) { return route.level === 'overview' ? 'Nigeria' : route.name || 'Nigeria'; }
  function buildTickerFacts(model) {
    const life = activeLifecycle(), stats = statsFor(model), candidates = model?.candidates || [];
    const family = scopedFamilyRaces(), familyStatus = familyProgress(family), familyArea = familyCoverage(family);
    const tickerSchema = state.race?.ticker || {}, configuredMode = tickerSchema.mode || 'candidate';
    const mode = configuredMode === 'adaptive' ? (family.length > 1 ? 'family' : 'candidate') : configuredMode;
    const resultRows = scopedOverviewRows(model), baselineConfig = state.baselines?.[state.raceKey] || {};
    const baseline = baselineConfig.baseline_seats || {}, declared = {}, leading = {};
    const resultFor = race => resultRows.find(row => Number(row.race_id) === Number(race.id)) || {};
    const partyFor = (race, result, winner = false) => String(
      winner
        ? race.winner_party || result.winner_party || result.party || ''
        : race.leading_party || result.leading_party || result.party || race.winner_party || result.winner_party || ''
    ).trim().toUpperCase();
    family.forEach(race => {
      const result = resultFor(race), bucket = raceStatusBucket({ ...race, ...result });
      if (bucket === 'declared') {
        const party = partyFor(race, result, true);
        if (party && party !== '—') declared[party] = (declared[party] || 0) + 1;
      } else if (bucket === 'reporting' || bucket === 'complete') {
        const party = partyFor(race, result, false);
        if (party && party !== '—') leading[party] = (leading[party] || 0) + 1;
      }
    });
    const sortTotals = values => Object.entries(values).sort((a, b) => Number(b[1]) - Number(a[1]));
    const leaderboard = candidates.filter(candidate => candidate.party && Number(candidate.votes || 0) > 0).slice(0, Number(tickerSchema.maxParties || 3));
    const race = currentRaceRow(model), winnerName = String(race?.winner_candidate_name || race?.winner_name || '').trim();
    const winnerParty = String(race?.winner_party || '').trim().toUpperCase();
    const declaredRace = raceStatusBucket(race || {}) === 'declared';
    const topCandidate = leaderboard[0] || null, runnerUp = leaderboard[1] || null;
    const leadMargin = topCandidate && runnerUp ? Math.max(0, Number(topCandidate.votes) - Number(runnerUp.votes)) : Number(stats.leadMargin || 0);
    const electionRegistered = Number(state.election?.registered_voters || state.election?.registered || familyArea.registered || stats.totalRegistered || 0);
    const pvcs = Number(state.election?.pvcs_collected || state.election?.pvc_collected || 0);
    const candidateLists = mode === 'candidate' && candidates.length ? 1 : familyArea.candidateLists;
    const candidateListTotal = mode === 'candidate' ? 1 : family.length;
    const majorityTarget = Number(baselineConfig.majority_target || (tickerSchema.majority && family.length ? Math.floor(family.length / 2) + 1 : 0));
    return {
      life, mode, stats, family, familyStatus, familyArea, tickerSchema, baseline, majorityTarget,
      declared: sortTotals(declared), leading: sortTotals(leading), leaderboard, leadMargin,
      winner: {
        name: winnerName || (declaredRace ? topCandidate?.name || '' : ''),
        party: winnerParty || (declaredRace ? topCandidate?.party || '' : ''),
        pct: declaredRace ? Number(topCandidate?.pct || 0) : 0
      },
      electionDate: state.election?.date || state.election?.election_date || '',
      electionRegistered, pvcs, candidateLists, candidateListTotal,
      spread: state.raceKey === 'president' ? leaderboard.filter(candidate => Number(candidate.states25 || 0) > 0) : [],
      updated: lastUpdated(model?.raw)
    };
  }

  function selectTickerFacts(facts) {
    const items = [], phase = facts.life.key, unit = facts.tickerSchema.familyUnit || state.race?.unit || 'races';
    const phaseType = phase === 'concluded' ? 'declared' : phase;
    const add = (label, value, type = 'notice', color = '') => { if (value !== '' && value !== null && value !== undefined) items.push({ label, value, type, color }); };
    const addProgress = () => {
      if (facts.stats.wards > 0) add('Wards reporting', `${number(facts.stats.wardsReported)}/${number(facts.stats.wards)}`, phaseType, '');
      if (facts.stats.total > 0) add('PUs reporting', `${number(facts.stats.reported)}/${number(facts.stats.total)}`, phaseType, '');
    };
    const addLeaders = () => facts.leaderboard.forEach(candidate => add(candidate.party, `${Number(candidate.pct || 0).toFixed(1)}%`, 'party', candidate.color || partyColor(candidate.party)));
    const addFamilyTotals = (rows, label, maximum = 4) => {
      const activeRows = rows.filter(([_, seats]) => Number(seats) > 0);
      activeRows.slice(0, maximum).forEach(([party, seats]) => {
        const count = Number(seats);
        const unitName = count === 1 ? unit.replace(/s$/, '') : unit;
        add(label, `${party} · ${number(count)} ${unitName}`, 'party', partyColor(party));
      });
    };
    const addUpdated = () => { if (facts.updated) add('Updated', facts.updated, 'timestamp'); };

    if (phase === 'upcoming') {
      if (facts.electionDate) add('Election day', formatDate(facts.electionDate), 'upcoming');
      if (facts.candidateListTotal) {
        const published = facts.candidateLists;
        add('Candidate lists', published >= facts.candidateListTotal ? 'Published' : published ? `${number(published)}/${number(facts.candidateListTotal)} published` : 'Awaiting publication', published ? 'notice' : 'upcoming');
      }
      if (facts.electionRegistered) add('Registered voters', number(facts.electionRegistered), 'notice');
      if (facts.pvcs) add('PVCs collected', `${number(facts.pvcs)} · ${(facts.electionRegistered ? facts.pvcs / facts.electionRegistered * 100 : 0).toFixed(1)}%`, 'notice');
      if (facts.mode === 'family') addFamilyTotals(Object.entries(facts.baseline).sort((a, b) => Number(b[1]) - Number(a[1])), 'Current standings');
      return items.slice(0, 7);
    }

    if (phase === 'live') {
      add('Voting', 'In progress', 'live');
      if (facts.family.length > 1) add('Contests under way', `${number(facts.family.length)} ${unit}`, 'live');
      if (facts.electionRegistered) add('Registered voters', number(facts.electionRegistered), 'notice');
      add('Collation', 'Begins as verified returns are published', 'notice');
      return items;
    }

    if (phase === 'awaiting') {
      add('Polls closed', 'Awaiting first published result', 'awaiting');
      if (facts.mode === 'family' && facts.familyStatus.total) add('Races awaiting results', `${number(facts.familyStatus.awaiting)}/${number(facts.familyStatus.total)}`, 'awaiting');
      addUpdated();
      return items;
    }

    if (facts.mode === 'family') {
      const progress = facts.familyStatus;
      if (progress.total) add(phase === 'concluded' ? 'Declarations' : 'Races declared', `${number(progress.declared)}/${number(progress.total)} ${unit}`, phase === 'concluded' ? 'declared' : 'collation');
      if (phase !== 'concluded' && (progress.reporting || progress.complete)) add('Results coming in', `${number(progress.reporting + progress.complete)} ${unit}`, 'collation');
      addFamilyTotals(facts.declared, phase === 'concluded' ? 'Final composition' : 'Won');
      if (phase !== 'concluded') addFamilyTotals(facts.leading, 'Leading', 3);
      const top = facts.declared[0];
      if (facts.majorityTarget && top) {
        const gap = Math.max(0, facts.majorityTarget - Number(top[1]));
        add(gap ? 'Majority gap' : 'Majority secured', gap ? `${top[0]} needs ${number(gap)} more ${gap === 1 ? 'seat' : 'seats'}` : `${top[0]} · ${number(top[1])}/${number(facts.majorityTarget)} seats`, 'rule');
      }
      if (!items.length) add('Results', phase === 'concluded' ? 'Final declarations awaited' : 'Awaiting first published result', phase === 'concluded' ? 'declared' : 'awaiting');
      addUpdated();
      return items.slice(0, 8);
    }

    if (phase === 'concluded' && (facts.winner.name || facts.winner.party)) {
      add('Declared winner', [facts.winner.name, facts.winner.party].filter(Boolean).join(' · '), 'declared');
    }
    addProgress();
    addLeaders();
    if (phase !== 'concluded' && facts.leaderboard.length > 1 && facts.leadMargin > 0) add('Lead margin', `${facts.leaderboard[0].party} +${number(facts.leadMargin)} votes`, 'margin');
    if (state.raceKey === 'president') facts.spread.slice(0, 2).forEach(candidate => add('25% spread', `${candidate.party} · ${number(candidate.states25)}/${number(facts.tickerSchema.spreadTarget || 25)} jurisdictions`, 'rule', candidate.color || partyColor(candidate.party)));
    if (!items.length) add('Results', phase === 'concluded' ? 'Final published result' : 'Awaiting first published result', phase === 'concluded' ? 'declared' : 'awaiting');
    addUpdated();
    return items.slice(0, 8);
  }

  function tickerItems(model) {
    return selectTickerFacts(buildTickerFacts(model));
  }
  function renderTicker(model) {
    const ticker = $('electionTicker'), track = $('tickerTrack'); if (!ticker || !track) return;
    if (state.route.level !== 'overview' && !isRaceRoot()) { ticker.hidden = true; track.innerHTML = ''; return; }
    const items = tickerItems(model); if (!items.length) { ticker.hidden = true; track.innerHTML = ''; return; } const html = items.map(item => `<span class="ticker-item ticker-item-${esc(item.type)}" ${item.color ? `style="--ticker-accent:${esc(item.color)}"` : ''}><span>${esc(item.label)}</span><strong>${esc(item.value)}</strong></span>`).join('');
    track.innerHTML = `<span class="ticker-segment">${html}</span><span class="ticker-segment" aria-hidden="true">${html}</span>`;
    track.style.setProperty('--ticker-duration', `${Math.max(34, items.length * 5)}s`); ticker.hidden = false; sizeTickerSegments();
    setTickerPaused(state.tickerPaused, false); track.style.animation = 'none'; void track.offsetWidth; track.style.animation = '';
  }
  function sizeTickerSegments() { const track = $('tickerTrack'), viewport = track?.parentElement, segments = track?.querySelectorAll('.ticker-segment'); if (!track || !viewport || !segments?.length) return; segments.forEach(segment => segment.style.width = ''); const width = Math.max(Math.ceil(viewport.clientWidth * 1.15), segments[0].scrollWidth); segments.forEach(segment => segment.style.width = `${width}px`); }
  function setTickerPaused(paused, remember = true) { state.tickerPaused = paused; const ticker = $('electionTicker'), button = $('tickerToggle'); ticker?.classList.toggle('is-paused', paused); if (button) { button.setAttribute('aria-pressed', String(paused)); button.setAttribute('aria-label', paused ? 'Play election updates' : 'Pause election updates'); } if (remember) localStorage.setItem('neis:ticker-paused', paused ? '1' : '0'); }
  function zoneStates(code) { const zone = ZONES.find(z => z.code === code); return (zone?.states || []).map(name => { const st = stateByName(name) || {}; return { id: st.id, name: st.name || name, code: st.code, meta: st.id ? 'Open state results' : 'Results not published yet', kind: 'state' }; }).filter(item => item.id); }

  function isWorkspaceRoute() {
    return state.route.level !== 'overview' && !isRaceRoot();
  }

  function drawPage(model) {
    hideAppLoader(); clearDrillLoading(); document.body.classList.remove('lightbox-modal-open'); closeWorkspace(false, false);
    state.candidates = model.candidates || []; state.children = model.children || []; state.allCandidates = state.candidates;
    const stats = statsFor(model), life = resolvedLifecycle(model, stats), multiOverview = model.kind === 'multi-overview'; state.pageLife = life;
    renderTicker(model);
    $('portalView').innerHTML = `
      <section class="result-intro ${life.key === 'upcoming' ? 'has-countdown' : ''}" aria-labelledby="resultTitle"><header class="page-head"><div class="page-head-copy"><span class="kicker">${esc(scopeKicker())}</span><h1 id="resultTitle">${esc(model.title)}</h1>${model.subtitle ? `<p>${esc(model.subtitle)}</p>` : ''}</div><div class="page-social">${socialSlot(model)}</div></header>${renderCoverageMetrics(stats)}<div class="page-meta-line">${renderLifecycle(life, model, stats, lastUpdated(model.raw))}</div></section>
      ${multiOverview ? '' : renderSummaryStats(stats)}
      ${multiOverview ? '' : renderAccuracySlot(stats)}
      ${multiOverview ? '' : renderCampaignPlacement(model, 'overview')}
      ${renderPreElectionDashboard(model, stats)}
      ${multiOverview
        ? `<div class="multi-overview-layout">${renderOverviewCard(model, stats)}${renderCampaignPlacement(model, 'overview')}${['senate', 'hor'].includes(state.raceKey) && state.route.level === 'overview' ? renderNationalStateExplorer(model) : renderExplorer(model)}</div>`
        : `<div class="content-grid overview-content"><div class="results-pane">${renderCandidates(model.candidates, model)}</div><div class="explore-pane">${state.raceKey === 'president' && state.route.level === 'overview' ? renderNationalStateExplorer(model) : renderExplorer(model)}</div></div>${state.raceKey === 'president' && state.route.level === 'overview' ? renderThreshold(model) : ''}`}`;
    bindDynamic(model, $('portalView')); window.NEISResultSocial?.hydrate($('portalView')); settleRenderedRoute(); hydrateAccuracy($('portalView')); updateDocumentTitle(model);
  }

  function workspaceModeFor(model) { return model?.kind === 'selector' ? 'selector' : 'detail'; }
  function setWorkspaceBackgroundInert(value) {
    ['.app-bar', '.context-bar', '#electionTicker', '#portalView', '.portal-footer', '#raceBottomNav'].forEach(selector => { const el = document.querySelector(selector); if (el) el.inert = Boolean(value); });
  }

  function drawWorkspace(model) {
    hideAppLoader(); clearDrillLoading(); document.body.classList.remove('lightbox-modal-open');
    state.workspaceModel = model; state.candidates = model.candidates || []; state.children = model.children || []; state.allCandidates = state.candidates;
    const stats = statsFor(model), life = resolvedLifecycle(model, stats); state.pageLife = life;
    const workspace = $('resultWorkspace'), panel = $('resultWorkspacePanel'), body = $('resultWorkspaceBody'); if (!workspace || !panel || !body) return;
    const mode = workspaceModeFor(model), wasOpen = !workspace.hidden, previousMode = panel.dataset.mode || 'detail';
    if (!wasOpen) state.workspaceTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.dataset.mode = mode;
    const parent = workspaceParentContext(model);
    $('resultWorkspaceTitle').textContent = parent.title;
    $('resultWorkspaceSubtitle').textContent = parent.subtitle;
    renderWorkspaceBreadcrumbs();
    $('resultWorkspaceBack').hidden = !workspaceHasBack();
    const identity = renderWorkspaceIdentity(model);
    const intro = renderWorkspaceIntro(model, stats, life);
    body.innerHTML = mode === 'selector'
      ? `${identity}${renderExplorer(model)}`
      : model.kind === 'multi-overview'
        ? `${intro}<div class="workspace-overview-layout">${renderOverviewCard(model, stats)}${renderExplorer(model)}</div>${renderCampaignPlacement(model, 'detail')}`
        : `${intro}${renderSummaryStats(stats)}${renderAccuracySlot(stats)}<div class="workspace-content ${model.kind === 'pu' ? 'workspace-pu' : ''}"><div class="workspace-results">${renderCandidates(model.candidates, model)}</div><div class="workspace-explore">${renderExplorer(model)}</div></div>${renderCampaignPlacement(model, 'detail')}`;
    workspace.hidden = false; workspace.setAttribute('aria-hidden', 'false'); setWorkspaceBackgroundInert(true); document.body.classList.add('workspace-open'); document.body.style.overflow = 'hidden';
    bindDynamic(model, body); window.NEISResultSocial?.hydrate(body); hydrateAccuracy(body); updateDocumentTitle(model);
    requestAnimationFrame(() => { workspace.classList.add('open'); if (!wasOpen || previousMode !== mode) $('resultWorkspaceTitle')?.focus?.(); if (!wasOpen) body.scrollTop = 0; });
  }

  function workspaceParentContext(model) {
    const race = currentRaceRow(model) || {}, route = state.route;
    const place = stateById(route.stateId || race.state_id) || stateByCode(route.code || race.state_code) || {};
    const stateName = route.stateName || place.name || race.state_name || (route.level === 'state' ? route.name : '');
    const stateCode = place.code || race.state_code || '';
    const zone = ZONES.find(item => item.code === (route.zoneCode || place.zone) || (item.states || []).some(name => normalize(name) === normalize(stateName)));
    if (state.raceKey === 'governor' && stateName) {
      const family = state.races.filter(row => raceKey(row.race_type) === 'governor');
      if (route.level === 'state' && family.length > 1) {
        return { title: `${year()} Governorship Elections`, subtitle: electionName(state.election) };
      }
      const geography = [`${zone?.code || route.zoneCode || ''}${zone || route.zoneCode ? ' Zone' : ''}`, stateCode].filter(Boolean);
      return { title: `${stateName} State Governorship`, subtitle: geography.join(' · ') || electionDescriptor() };
    }

    if (['senate', 'hor', 'assembly'].includes(state.raceKey)) {
      const familyTitle = {
        senate: 'Senate Races',
        hor: 'House of Representatives Races',
        assembly: 'State Assembly Races'
      }[state.raceKey];
      if (route.level === 'district') {
        return { title: [stateName, familyTitle].filter(Boolean).join(' '), subtitle: electionName(state.election) };
      }
      const contest = route.parentName || race.label || race.name;
      if (contest) {
        const title = `${conciseDistrictName(contest)} ${state.race.seat}`.replace(new RegExp(`\\s+${state.race.seat}\\s+${state.race.seat}$`, 'i'), ` ${state.race.seat}`);
        return { title, subtitle: stateName || electionDescriptor() };
      }
      return { title: `${year()} ${state.race.title}`, subtitle: electionName(state.election) };
    }

    if (state.raceKey === 'president') return { title: 'Nigeria Presidential Election', subtitle: `${year()} national result` };
    return { title: `${year()} ${state.race.title}`, subtitle: electionName(state.election) };
  }

  function formatTitle(str) {
    if (!str) return '';
    return String(str).replace(/\/([^\s])/g, '/\u200B$1');
  }

  function renderWorkspaceIdentity(model) {
    const rawTitle = model.title || routeTitle(), title = formatTitle(rawTitle), subtitle = model.subtitle || electionDescriptor();
    return `<section class="workspace-identity" aria-labelledby="workspaceCurrentTitle"><span class="kicker">${esc(scopeKicker())}</span><h1 id="workspaceCurrentTitle">${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</section>`;
  }

  function renderWorkspaceIntro(model, stats, life) {
    const updated = lastUpdated(model.raw), social = socialSlot(model);
    const rawTitle = model.title || routeTitle(), title = formatTitle(rawTitle), subtitle = model.subtitle || electionDescriptor();
    return `<section class="result-intro workspace-result-intro ${life?.key === 'upcoming' ? 'has-countdown' : ''}" aria-labelledby="workspaceCurrentTitle"><header class="page-head"><div class="page-head-copy"><span class="kicker">${esc(scopeKicker())}</span><h1 id="workspaceCurrentTitle">${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>${social ? `<div class="page-social">${social}</div>` : ''}</header>${renderCoverageMetrics(stats)}<div class="page-meta-line">${renderLifecycle(life, model, stats, updated)}</div></section>`;
  }

  function workspaceHasBack() { return state.history.length > 0 || isWorkspaceRoute(); }

  function renderWorkspaceBreadcrumbs() {
    const nav = $('resultWorkspaceBreadcrumbs'); if (!nav) return;
    const current = state.route.level === 'district' ? conciseDistrictName(state.route.name) : state.route.name;
    const crumbs = crumbsFor().filter((crumb, index, list) => index < list.length - 1 || normalize(crumb.name) !== normalize(current));
    nav.innerHTML = crumbs.map((c, i) => `${i ? '<span aria-hidden="true">›</span>' : ''}<button type="button" data-workspace-crumb="${i}">${esc(c.route?.level === 'district' ? conciseDistrictName(c.name) : c.name)}</button>`).join('');
    nav.closest('.result-workspace-path')?.toggleAttribute('hidden', !crumbs.length);
    nav.querySelectorAll('[data-workspace-crumb]').forEach(button => button.onclick = () => navigateCrumb(Number(button.dataset.workspaceCrumb)));
    requestAnimationFrame(() => { nav.scrollLeft = nav.scrollWidth; });
  }

  function rootRouteForCurrentRace() {
    const family = state.races.filter(row => raceKey(row.race_type) === state.raceKey);
    if (state.raceKey === 'governor' && family.length === 1) { const race = family[0], place = stateById(race.state_id) || stateByCode(race.state_code) || {}; return { level: 'state', id: Number(race.state_id), stateId: Number(race.state_id), code: place.code || race.state_code, name: place.name || race.state_name || race.label, raceId: race.id }; }
    if (['senate', 'hor', 'assembly'].includes(state.raceKey) && family.length === 1 && electionCategory(state.election) === 'By-elections') { const race = family[0]; return { level: 'district', id: race.id, raceId: race.id, stateId: Number(race.state_id), name: race.label || electionName(state.election), stateName: race.state_name || stateById(race.state_id)?.name || '' }; }
    return { level: 'overview', name: 'Nigeria' };
  }

  function closeWorkspace(update = true, restoreFocus = true) {
    const workspace = $('resultWorkspace'); if (!workspace) return;
    workspace.classList.remove('open'); workspace.hidden = true; workspace.setAttribute('aria-hidden', 'true'); setWorkspaceBackgroundInert(false); document.body.classList.remove('workspace-open'); document.body.style.overflow = ''; state.workspaceModel = null;
    if (update) {
      const depth = Math.max(0, Number(state.workspaceDepth || 0));
      state.route = rootRouteForCurrentRace(); state.history = []; state.workspaceDepth = 0; state.routeScroll = 'preserve';
      if (depth > 0) history.go(-depth);
      // A shared link that opened straight into a drill has no depth to unwind, so nothing re-renders
      // the page underneath it and its accuracy section was never asked for. Ask for it now.
      else { updateUrl(false); hydrateAccuracy($('portalView')); }
    }
    const trigger = state.workspaceTrigger; state.workspaceTrigger = null;
    if (restoreFocus && trigger?.isConnected) requestAnimationFrame(() => trigger.focus());
  }

  function renderWorkspaceFailure(message) {
    const body = $('resultWorkspaceBody'); if (!body) return;
    body.innerHTML = `<div class="workspace-error"><strong>We could not load this result</strong><p>${esc(message)}</p><div><button class="primary-btn" type="button" data-workspace-retry>Retry</button><button class="text-btn" type="button" data-workspace-close>Close</button></div></div>`;
    $('resultWorkspace').hidden = false; $('resultWorkspace').classList.add('open'); $('resultWorkspace').setAttribute('aria-hidden', 'false'); setWorkspaceBackgroundInert(true); document.body.classList.add('workspace-open'); document.body.style.overflow = 'hidden';
    body.querySelector('[data-workspace-retry]')?.addEventListener('click', () => render()); body.querySelector('[data-workspace-close]')?.addEventListener('click', () => closeWorkspace());
  }

  function trapFocus(container, event) {
    if (event.key !== 'Tab' || !container || container.hidden) return;
    const items = [...container.querySelectorAll('a[href],button:not([disabled]):not([hidden]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null);
    if (!items.length) return; const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  function settleRenderedRoute() {
    const mode = state.routeScroll; state.routeScroll = 'preserve';
    if (mode === 'preserve') return;
    if (mode === 'top' || state.route.level === 'overview' || isRaceRoot()) { jumpScroll(0); return; }
    const target = document.querySelector('[data-route-focus]') || document.querySelector('.result-intro'); if (!target) return;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!target.isConnected) return; const appBar = document.querySelector('.app-bar'), offset = (appBar?.offsetHeight || 0), top = Math.max(0, documentOffsetTop(target) - offset); jumpScroll(top); }));
  }

  function documentOffsetTop(element) { let top = 0, node = element; while (node) { top += node.offsetTop || 0; node = node.offsetParent; } return top; }
  function jumpScroll(top) { const root = document.documentElement, previous = root.style.scrollBehavior; root.style.scrollBehavior = 'auto'; window.scrollTo(0, top); root.style.scrollBehavior = previous; }

  function isRaceRoot() {
    const oneRace = state.races.length === 1;
    if (state.raceKey === 'governor' && state.route.level === 'state' && oneRace) return true;
    return state.route.level === 'district' && oneRace;
  }

  function crumbsFor() { return [{ name: 'Nigeria', route: { level: 'overview', name: 'Nigeria' } }, ...state.history.map(item => ({ name: item.name, route: item }))].filter((item, i, a) => item.name && a.findIndex(x => x.name === item.name) === i); }
  function scopeKicker() { const level = state.route.level, code = state.route.code; const label = level === 'overview' ? 'NATIONAL' : level === 'district' ? (state.race.seat || 'RACE').toUpperCase() : level.toUpperCase(); return code && ['ward', 'pu'].includes(level) ? `${label} · ${code}` : label; }
  function snapshotScopeLabel() {
    return ({
      overview: 'NATIONAL',
      zone: 'GEOPOLITICAL ZONE',
      state: 'STATE',
      district: String(state.race.seat || 'CONSTITUENCY').toUpperCase(),
      lga: 'LOCAL GOVERNMENT AREA',
      ward: 'WARD',
      pu: 'POLLING UNIT'
    })[state.route.level] || 'ELECTION';
  }
  function lastUpdated(raw) { const rows = Array.isArray(raw) ? raw : (raw?.candidates || raw?.results || []), value = raw?.last_updated || rows?.[0]?.last_updated || raw?.generated_at; if (!value) return ''; const d = new Date(Number(value) > 1e10 ? Number(value) : Number(value) > 1e9 ? Number(value) * 1000 : value); return isNaN(d) ? '' : d.toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  function socialSlot(model) {
    const routeLevel = state.route.level, raceId = Number(model.raceId || state.route.raceId || state.races.find(row => raceKey(row.race_type) === state.raceKey)?.id || 0);
    let level = ['lga', 'ward', 'pu', 'zone', 'state'].includes(routeLevel) ? routeLevel : 'race';
    if (routeLevel === 'overview' || routeLevel === 'district' || (routeLevel === 'state' && state.raceKey === 'governor')) level = 'race';
    const scopeId = level === 'race' ? raceId : (state.route.id || state.route.zoneCode || state.raceKey);
    const currentName = normalize(state.route.name);
    const geographyNames = crumbsFor().map(item => item.name).filter(name => name && normalize(name) !== currentName);
    if (!['overview', 'zone'].includes(routeLevel)) {
      const place = stateById(state.route.stateId || (routeLevel === 'state' ? state.route.id : 0)) || stateByCode(state.route.code) || {};
      const zone = ZONES.find(item => item.code === (state.route.zoneCode || place.zone) || (item.states || []).some(name => normalize(name) === normalize(place.name || state.route.stateName)));
      if (zone && !geographyNames.some(name => normalize(name) === normalize(zone.name))) geographyNames.splice(1, 0, zone.name);
    }
    const geography = geographyNames.filter((name, index, list) => list.findIndex(item => normalize(item) === normalize(name)) === index).join(' · ');
    const stats = statsFor(model);
    const life = activeLifecycle(), resultState = contextResultState(model, stats, life);
    const raceDeclared = life.key === 'concluded' && raceStatusBucket(currentRaceRow(model) || {}) === 'declared';
    const shareStatus = raceDeclared || resultState?.key === 'declared' ? 'declared'
      : resultState?.key === 'complete' ? 'complete'
        : (resultState?.key === 'reporting' || (model?.kind === 'multi-overview' && Array.isArray(model.candidates) && model.candidates.length > 0)) ? 'collation'
          : life.key;
    return window.NEISResultSocial?.slot({ level, scopeId, raceId, raceType: state.race.type, isSeatSummary: model?.kind === 'multi-overview', chamberSummary: model?.chamberSummary || null, scopeLabel: snapshotScopeLabel(), title: model.title, subtitle: model.subtitle, geography, raceName: electionDescriptor(), electionName: electionName(state.election), electionYear: year(), reportingPct: stats.reportingPct, totalVotes: stats.valid, coverage: { registered: stats.totalRegistered, lgas: stats.lgas, wards: stats.wards, pus: stats.total }, candidates: model.candidates, status: shareStatus }) || '';
  }

  function currentRaceRow(model) {
    const id = Number(model?.raceId || state.route.raceId || 0), family = state.races.filter(row => raceKey(row.race_type) === state.raceKey);
    if (id) return family.find(row => Number(row.id) === id) || null;
    if (state.raceKey === 'governor' && state.route.stateId) return family.find(row => Number(row.state_id) === Number(state.route.stateId)) || null;
    return family.length === 1 ? family[0] : null;
  }

  function contextResultState(model, stats, life) {
    if (life.key === 'upcoming' || model?.kind === 'multi-overview' || model?.kind === 'selector' || model?.kind === 'pu' || state.route.level === 'pu') return null;
    const race = currentRaceRow(model), raceRoot = (state.raceKey === 'president' && state.route.level === 'overview') || (state.raceKey === 'governor' && state.route.level === 'state') || state.route.level === 'district', total = stats.total || Number(race?.total_pu || 0), reported = stats.reported || (total ? Math.round(total * Number(race?.reporting_pct || 0) / 100) : 0), reportingPct = total ? reported / total * 100 : stats.reportingPct;
    const pct = Math.max(0, Math.min(100, reportingPct));
    const count = (reported > 0 && total > 0) ? `(${number(reported)}/${number(total)})` : '';
    if (life.key === 'concluded') {
      if (total && reported >= total) return { key: 'complete', label: 'Collation complete', count, active: false, pct: 100 };
      if (reported > 0) return { key: 'declared', label: `${pct.toFixed(1)}% PUs collated`, count, active: false, pct };
      return { key: 'declared', label: 'Declared', active: false, pct: 0 };
    }
    if (total && reported >= total) return { key: 'complete', label: raceRoot ? 'Collation complete' : 'Results complete', count, active: false, pct: 100 };
    if (reported > 0) return { key: 'reporting', label: `${pct.toFixed(1)}% PUs reporting`, count, active: true, pct };
    if (life.key === 'live') return { key: 'awaiting', label: 'Collation starts soon', active: false, pct: 0 };
    return { key: 'awaiting', label: 'Awaiting first result', active: false, pct: 0 };
  }

  function renderReportingCrescendo(pct, isActive) {
    const safePct = Math.max(0, Math.min(100, Number(pct) || 0));
    const currentDecile = Math.min(9, Math.floor(safePct / 10));
    const bars = [];
    for (let i = 0; i < 10; i++) {
      let cls = '';
      if (safePct >= 100) {
        cls = 'is-filled';
      } else if (i < currentDecile) {
        cls = 'is-filled';
      } else if (i === currentDecile) {
        cls = isActive ? 'is-pulsing' : (safePct >= (i + 1) * 10 ? 'is-filled' : '');
      }
      bars.push(`<i class="${cls}"></i>`);
    }
    return `<span class="reporting-crescendo" aria-label="${safePct.toFixed(1)}% reporting" aria-hidden="true">${bars.join('')}</span>`;
  }

  function renderResultState(result) {
    if (!result) return '';
    const hasProgress = result.active || (result.pct !== undefined && result.pct > 0);
    const indicator = hasProgress ? renderReportingCrescendo(result.pct, result.active) : '';
    const count = result.count ? `<span class="result-state-count">${esc(result.count)}</span>` : '';
    return `<span class="result-state ${result.key}">${indicator}<strong>${esc(result.label)}</strong>${count}</span>`;
  }

  function renderLifecycle(life, model, stats, updated = '') {
    const date = state.election?.date || state.election?.election_date || '';
    if (life.key !== 'upcoming' || !date) {
      const result = contextResultState(model, stats, life);
      return `<div class="lifecycle-line ${life.key}"><span class="phase-copy"><i></i><strong>${life.label}</strong>${life.copy ? `<span class="lifecycle-copy">${life.copy}</span>` : ''}${updated ? `<span class="updated-badge">Updated ${esc(updated)}</span>` : ''}</span>${renderResultState(result)}</div>`;
    }
    const countdown = `<div class="countdown" data-election-date="${esc(date)}" aria-label="Time until polls open"><span class="countdown-label">Polls open in</span>${['days', 'hours', 'minutes', 'seconds'].map(unit => `<span class="countdown-part"><b data-countdown-${unit}>--</b><small>${unit}</small></span>`).join('')}</div>`;
    const phase = `<div class="phase-copy"><i></i><strong>${life.label}</strong>${updated ? `<span class="updated-badge">Updated ${esc(updated)}</span>` : ''}</div>`;
    if (state.route.level !== 'overview' && !isRaceRoot()) return `<div class="lifecycle-line upcoming lifecycle-detail lifecycle-compact">${phase}${countdown}</div>`;
    return `<div class="lifecycle-line upcoming">${phase}<span class="pre-election-status">Official preparations before voting begins</span></div>`;
    /* Legacy inline overview retained temporarily as a data-reference fallback.
    const family = state.races.filter(row => raceKey(row.race_type) === state.raceKey), coverage = familyCoverage(family), candidateLists = coverage.candidateLists, allLists = family.length > 0 && candidateLists === family.length, registered = Number(state.election?.registered_voters || state.election?.registered || coverage.registered || stats.registered || 0), pvcs = Number(state.election?.pvcs_collected || state.election?.pvc_collected || 0);
    const candidateValue = allLists ? 'Published' : candidateLists ? `${number(candidateLists)} of ${number(family.length)} published` : 'Awaiting';
    const milestones = [['Official candidate lists', candidateValue, allLists, candidateLists > 0 && !allLists], ['Registered voters', registered ? `${compactPrecise(registered)} voters` : 'Awaiting', !!registered, false], ['PVC figures', pvcs ? `${compactPrecise(pvcs)} collected` : 'Awaiting', !!pvcs, false], ['Voting', formatDate(date), false, false]];
    return `<div class="lifecycle-line upcoming lifecycle-detail">${phase}${countdown}<div class="lifecycle-milestones">${milestones.map(item => `<span class="milestone ${item[2] ? 'complete' : item[3] ? 'partial' : ''}"><i>${item[2] ? '✓' : item[3] ? '◐' : '○'}</i><span><small>${item[0]}</small><strong>${esc(item[1])}</strong></span></span>`).join('')}</div></div>`;
    */
  }
  function renderPreElectionDashboard(model, stats) {
    const life = activeLifecycle(), date = state.election?.date || state.election?.election_date || '';
    if (life.key !== 'upcoming' || !date || (state.route.level !== 'overview' && !isRaceRoot())) return '';
    const family = state.races.filter(row => raceKey(row.race_type) === state.raceKey), coverage = familyCoverage(family), candidateLists = coverage.candidateLists, allLists = family.length > 0 && candidateLists === family.length;
    const registered = Number(state.election?.registered_voters || state.election?.registered || coverage.registered || stats.registered || 0), pvcs = Number(state.election?.pvcs_collected || state.election?.pvc_collected || 0);
    const candidateValue = allLists ? 'Published' : candidateLists ? `${number(candidateLists)} of ${number(family.length)} published` : 'Awaiting publication';
    const milestones = [
      ['Official candidate lists', candidateValue, allLists, candidateLists > 0 && !allLists],
      ['Registered voters', registered ? `${compactPrecise(registered)} · Pending update` : 'Awaiting official data', false, false],
      ['PVC figures', pvcs ? `${compactPrecise(pvcs)} collected` : 'Awaiting official update', !!pvcs, false],
      ['Live collation', 'Activates after polls close', false, false]
    ];
    const countdown = `<div class="pre-election-countdown" data-election-date="${esc(date)}" aria-label="Time until polls open">${['days', 'hours', 'minutes', 'seconds'].map(unit => `<span><b data-countdown-${unit}>--</b><small>${unit === 'minutes' ? 'mins' : unit === 'seconds' ? 'secs' : unit}</small></span>`).join('')}</div>`;
    const readiness = milestones.map(item => `<span class="readiness-step ${item[2] ? 'complete' : item[3] ? 'partial' : ''}"><i>${item[2] ? '✓' : item[3] ? '◐' : '○'}</i><span><small>${esc(item[0])}</small><strong>${esc(item[1])}</strong></span></span>`).join('');
    return `<section class="pre-election-dashboard" aria-label="Pre-election information"><article class="pre-election-panel countdown-panel"><header><div><h2>Until election day</h2><p>Time remaining before polling opens</p></div><span>Pre-election</span></header>${countdown}</article><article class="pre-election-panel readiness-panel"><header><div><h2>Election readiness</h2><p>Official preparation milestones</p></div></header><div class="readiness-steps">${readiness}</div></article></section>`;
  }

  function statsFor(model) {
    const rows = model.candidates || [], raw = Array.isArray(model.raw) ? (model.raw[0] || {}) : model.raw || {}, first = rows[0]?.raw || raw?.candidates?.[0] || {};
    const puRows = model.kind === 'ward' ? (model.children || []).map(child => child.raw || {}) : [];
    const lgaWardRows = model.kind === 'lga' ? (model.children || []).map(child => child.raw || {}) : [];
    const scopeLga = model.kind === 'lga' ? (state.lgas || []).find(row => Number(row.lga_id || row.id) === Number(state.route.id) || normalizeGeoKey(row.lga_name) === normalizeGeoKey(state.route.name)) || {} : {};
    const directoryLgas = Array.isArray(model.lgas) ? model.lgas : [];
    const directoryWardTotal = directoryLgas.reduce((sum, row) => sum + Number(row.ward_count || row.wards_total || row.total_wards || 0), 0);
    const directoryPuTotal = directoryLgas.reduce((sum, row) => sum + Number(row.pus_total || row.total_pu || row.total_pus || 0), 0);
    const directoryRegistered = directoryLgas.reduce((sum, row) => sum + Number(row.total_registered_voters || 0), 0);
    const isMultiOverview = model.kind === 'multi-overview';
    const famRaces = scopedFamilyRaces();
    const famCov = isMultiOverview ? familyCoverage(famRaces) : null;
    const scopedCoverage = model.coverage || {};
    const hasScopedReported = Object.prototype.hasOwnProperty.call(scopedCoverage, 'reported');
    const hasLgaReported = model.kind === 'lga' && (Object.prototype.hasOwnProperty.call(scopeLga, 'pus_reported') || Object.prototype.hasOwnProperty.call(scopeLga, 'reported_pus'));
    const isZoneLevel = state.route.level === 'zone';
    const zoneSt = model.zoneStats || (isZoneLevel ? (raw?.zone_results || []).find(z => normalize(z.zone) === normalize(state.route.zoneCode) || normalize(z.zone_name) === normalize(state.route.name)) : null) || null;
    const wardTotal = model.kind === 'lga' ? Number(lgaWardRows.length || scopeLga.ward_count || scopeLga.wards_total || 0) : Number(famCov?.wards || scopedCoverage.wards || raw.wards_total || first.wards_total || first.total_wards || first.ward_count || directoryWardTotal || 0);
    const wardReported = model.kind === 'lga' ? lgaWardRows.filter(row => Number(row.pus_reported || row.reported_pus || 0) > 0).length : isZoneLevel ? Number(zoneSt?.wards_reported || 0) : Number(raw.wards_reported || first.wards_reported || 0);
    const valid = isZoneLevel
      ? Number(zoneSt?.valid_votes || 0)
      : Number(zoneSt?.valid_votes || first.valid_votes || raw?.stats?.valid_votes || raw.valid_votes || raw.total_votes || rows.reduce((s, r) => s + r.votes, 0));
    const reg = isZoneLevel
      ? Number(zoneSt?.registered_voters || model.coverage?.registered || 0)
      : Number(zoneSt?.registered_voters || raw?.stats?.registered_voters || raw?.reconciliation?.registered_voters || raw?.polling_unit?.registered_voters || first.registered_voters || raw.registered_voters || 0);
    const acc = isZoneLevel
      ? Number(zoneSt?.accredited_voters || 0)
      : Number(zoneSt?.accredited_voters || raw?.stats?.accredited_voters || raw?.reconciliation?.accredited_voters || first.accredited_voters || raw.accredited_voters || 0);
    const rej = isZoneLevel
      ? Number(zoneSt?.rejected_votes || 0)
      : Number(zoneSt?.rejected_votes || raw?.stats?.rejected_votes || raw?.reconciliation?.rejected_votes || first.rejected_votes || raw.rejected_votes || 0);
    const reported = Number(hasLgaReported ? (scopeLga.pus_reported ?? scopeLga.reported_pus) : hasScopedReported ? scopedCoverage.reported : (model.kind === 'ward' ? puRows.filter(row => Number(row.has_result || row.sources_count) > 0).length : Number(first.pus_reported || raw.pus_reported || 0)));
    const isStateLevel = state.route.level === 'state';
    const scopeState = isStateLevel ? (stateById(state.route.stateId) || stateByName(state.route.name) || {}) : null;
    const scopeStateCode = String(scopeState?.code || '').toUpperCase();
    const stateMeta = scopeStateCode ? window.NEIS_DATA?.STATE_META?.[scopeStateCode] : null;

    const stateFixedPus = isStateLevel ? (directoryPuTotal || Number(stateMeta?.pus_total || 0)) : 0;
    const stateFixedLgas = isStateLevel ? (directoryLgas.length || Number(stateMeta?.lgas || 0)) : 0;
    const stateFixedWards = isStateLevel ? (directoryWardTotal || Number(stateMeta?.wards || 0)) : 0;

    const apiPuTotal = Number(first.pus_total || raw.pus_total || 0);
    const total = Number(
      scopedCoverage.pus ||
      famCov?.pollingUnits ||
      (model.kind === 'ward' ? Number(raw?.pagination?.total || puRows.length || 0) :
        model.kind === 'lga' ? Number(scopeLga.pus_total || scopeLga.total_pu || scopeLga.total_pus || apiPuTotal || lgaWardRows.reduce((sum, row) => sum + Number(row.pus_total || 0), 0) || 0) :
          isStateLevel ? (stateFixedPus || apiPuTotal || 0) :
            (apiPuTotal || directoryPuTotal || 0))
    );

    const leadMargin = Math.max(0, Number(rows[0]?.votes || 0) - Number(rows[1]?.votes || 0));
    const wardRegistered = model.kind === 'ward' ? puRows.reduce((sum, p) => sum + Number(p.registered_voters || 0), 0) : 0;
    const apiRegistered = Number(first.total_registered_voters || raw.total_registered_voters || scopeLga.total_registered_voters || first.registered_voters || raw.registered_voters || reg || 0);
    let totalRegistered = Number(
      famCov?.registered ||
      scopedCoverage.registered ||
      (isStateLevel ? (directoryRegistered || Number(stateMeta?.registered_voters || 0) || apiRegistered) : (apiRegistered || directoryRegistered || wardRegistered || 0))
    );
    if (!totalRegistered && isStateLevel && stateMeta) {
      totalRegistered = Number(stateMeta.registered_voters || 0);
    }
    if (!totalRegistered && state.route.level === 'overview') totalRegistered = Number(state.election?.registered_voters || state.election?.registered || familyCoverage(state.races.filter(row => raceKey(row.race_type) === state.raceKey)).registered || 0);
    const puCode = String(raw?.polling_unit?.pu_code || raw?.pu_code || model.code || '');

    const apiLgasTotal = Number(first.lgas_total || first.total_lgas || raw.lgas_total || 0);
    const resolvedLgas = Number(
      scopedCoverage.lgas ||
      famCov?.lgas ||
      (isStateLevel ? (stateFixedLgas || apiLgasTotal || 0) : (apiLgasTotal || model.lgas?.length || 0))
    );

    const apiWardsTotal = Number(raw.wards_total || first.wards_total || first.total_wards || first.ward_count || 0);
    const resolvedWards = Number(
      scopedCoverage.wards ||
      famCov?.wards ||
      (model.kind === 'lga' ? Number(lgaWardRows.length || scopeLga.ward_count || scopeLga.wards_total || 0) :
        isStateLevel ? (stateFixedWards || apiWardsTotal || 0) :
          (apiWardsTotal || directoryWardTotal || 0))
    );

    return { valid, registered: reg || wardRegistered, totalRegistered, accredited: acc, rejected: rej, turnout: (reg || wardRegistered) ? acc / (reg || wardRegistered) * 100 : 0, reported, total, leadMargin, lgas: resolvedLgas, lgasReported: isZoneLevel ? Number(zoneSt?.lgas_reported || 0) : Number(first.lgas_reported || raw.lgas_reported || 0), wards: resolvedWards, wardsReported: wardReported, states: Number(famCov?.states || scopedCoverage.states || raw.states_total || 0), reportingPct: Number(total ? reported / total * 100 : first.reporting_pct || raw.coverage_pct || 0), candidates: rows.length, puCode };
  }
  function renderStats(s) { const live = activeLifecycle().key !== 'upcoming'; let items; if (live) { items = [['Counted votes', compact(s.valid), number(s.valid) + ' valid votes'], ['PUs with results', number(s.reported), s.total ? `of ${number(s.total)} Polling Units` : 'Published results'], ['Reporting', `${s.reportingPct.toFixed(1)}%`, 'Current coverage'], ['Turnout', s.registered ? `${s.turnout.toFixed(1)}%` : '—', s.registered ? `${number(s.accredited)} accredited` : 'Awaiting voter figures']]; } else { items = [['Registered voters', s.registered ? number(s.registered) : 'Awaiting', 'Published electorate'], ['Polling Units', s.total ? number(s.total) : 'Awaiting', 'Race coverage']]; if (state.route.level === 'overview' && state.raceKey === 'president') items.push(['States and FCT', s.states ? number(s.states) : '36 + FCT', 'National coverage']); else { if (s.lgas) items.push(['LGAs', number(s.lgas), 'In this race']); if (s.wards) items.push(['Wards', number(s.wards), 'In this race']); } if (items.length < 3) items.push(['Election area', state.route.level === 'overview' ? 'Nationwide' : routeTitle(), 'Where this race is decided']); } return `<section class="stats-grid">${items.map(x => `<div class="stat-card"><small>${x[0]}</small><strong>${x[1]}</strong><em>${x[2]}</em></div>`).join('')}</section>`; }
  function renderCoverageMetrics(s) {
    if (!s) return '';
    const isPu = state.route.level === 'pu';
    const items = [];
    if (!isPu && s.totalRegistered) {
      items.push(`<span title="${number(s.totalRegistered)} registered voters"><strong>${compact(s.totalRegistered)}</strong> <small>Voters</small></span>`);
    }
    if (!isPu && s.lgas && state.route.level !== 'lga') {
      items.push(`<span title="${number(s.lgas)} Local Government Areas"><strong>${number(s.lgas)}</strong> <small>LGAs</small></span>`);
    }
    if (!isPu && s.wards) {
      items.push(`<span title="${number(s.wards)} Registration Areas / Wards"><strong>${number(s.wards)}</strong> <small>Wards</small></span>`);
    }
    if (!isPu && s.total) {
      items.push(`<span title="${number(s.total)} Polling Units"><strong>${number(s.total)}</strong> <small>Polling Units</small></span>`);
    }
    if (!items.length) return '';
    return `<div class="coverage-inline-strip">${items.join('<i class="dot" aria-hidden="true">·</i>')}</div>`;
  }

  // ── Result accuracy check ─────────────────────────────────────────────────────
  // `district` is a page, not a scope the band answers: there is no `district_id` to ask with. Its read is the race
  // inside the state it sits in, and the scan narrows that to the constituency's own units — which is only true
  // because the endpoint filters a constituency race by its district (14.7x). Ask it before that lands and a
  // 446-unit federal constituency would be counted against 11,222.
  const ACC_LEVELS = ['state', 'lga', 'ward', 'pu', 'district'];

  // A one-line bar sits under Result statistics; the reading itself opens in a sheet — a side panel on
  // desktop, a bottom sheet on a phone — so the accuracy read never stands between a citizen and the
  // candidates. Counts are free at every level because they name nobody; the list of which units, with
  // the two figures at each one, is what a viewing pass buys.
  // The read sits under its own heading, the same bare label Result statistics wears, so the two blocks
  // are one family: heading outside, figures in the box. The heading used to arrive with the read, which
  // meant the box arrived with it too — and an empty slot that grows to 99.4px on a phone pushes the whole
  // page down the moment the counts land. So the slot paints its heading and the card's own box, empty and
  // shimmering, and the read replaces that box without moving anything under it. A heading over a loading
  // box is a promise the page is keeping; a heading over nothing was the defect.
  function hasActiveResults(s) {
    if (!s) return false;
    const isPu = state.route.level === 'pu';
    return isPu
      ? (Number(s.accredited || 0) > 0 || Number(s.valid || 0) > 0 || Number(s.rejected || 0) > 0)
      : (Number(s.valid || 0) > 0 || Number(s.reported || 0) > 0);
  }

  function renderAccuracySlot(stats) {
    if (!ACC_LEVELS.includes(state.route.level)) return '';
    if (activeLifecycle().key === 'upcoming') return '';
    if (stats && !hasActiveResults(stats)) return '';
    const pu = state.route.level === 'pu' ? ' is-pu' : '';
    return `<div class="stat-group acc-group${pu}" data-accuracy>`
      + `<div class="stat-group-header"><h2>Result accuracy check</h2></div>`
      + `<div class="acc-skeleton" aria-hidden="true"></div></div>`;
  }

  function accuracyQueryFor(level, id) {
    const key = { state: 'state_id', lga: 'lga_id', ward: 'ward_id', pu: 'pu_id' }[level];
    const raceId = Number(state.route.raceId || state.race?.id || 0);
    if (!key || !id) return '';
    return `election_id=${encodeURIComponent(state.election.id)}` + (raceId ? `&race_id=${raceId}` : '') + `&${key}=${id}`;
  }

  function accuracyQuery() {
    const r = state.route;
    if (r.level === 'district') return accuracyQueryFor('state', r.stateId);
    if (r.level === 'state') return accuracyQueryFor('state', r.stateId || r.id);
    return accuracyQueryFor(r.level, r.id);
  }

  const ACC_FOOT = '<b>What this is not.</b> It is not a recount, and it decides no dispute. No published figure is changed here; the question asked is only whether the figures already published fit each other.';

  // A row is the check's name and what the check found, in that order. The name never states a problem —
  // "Accreditation" is the comparison, not an accusation — and the finding is the number's own sentence,
  // so a clean read cannot contradict its title the way a title phrased as a defect did. Three states are
  // possible and each is said: found (the count), clean (the tick), and never-asked (no tick, because a
  // tick would claim a pass we did not get to prove). The names use Form EC8A's own figures.
  // Three states print in the figure's slot: how many were found, the word for a check that passed, or the
  // gap where a comparison could not be made. A passing check wears the tick disc; an empty field channel
  // wears nothing, because nothing filed is not a clean read. The gap has two causes and each is named:
  // nothing has arrived through the post, or it has and the figures it would be put beside are not published.
  // "Match" is reserved for the one check that is an equality — re-adding the sheets against the published
  // total; the other three ask whether a figure stayed inside a limit, which is not a match but a clear read.
  const accTick = () => '<svg class="acc-tick" viewBox="0 0 24 24" aria-hidden="true">'
    + '<circle cx="12" cy="12" r="12"></circle>'
    + '<path d="M6.8 12.4l3.5 3.5 6.9-7.5"></path></svg>';

  function accCount(o) {
    if (o.value) return `<b>${number(o.value)}</b><em>${esc(o.found)}</em>`;
    if (o.askable === false) return `<b class="acc-na">${esc(o.na || '—')}</b><em>${esc(o.gap)}</em>`;
    return `<b${o.badge === false ? '' : ' class="acc-ok"'}>${o.badge === false ? '' : accTick()}${esc(o.clean)}</b><em>${esc(o.outcome)}</em>`;
  }

  function accuracyRow(tone, name, value, denom, count, sub) {
    const width = denom > 0 ? Math.min(100, Math.max(value > 0 ? 3 : 0, (value / denom) * 100)) : 0;
    return `<div class="acc-row acc-${tone}${value ? '' : ' is-clear'}">`
      + `<span class="acc-q">${esc(name)}</span>`
      + `<span class="acc-cnt">${count}</span>`
      + `<span class="acc-meter" aria-hidden="true"><i style="width:${width.toFixed(1)}%"></i></span>`
      + `<span class="acc-sub">${esc(sub)}</span></div>`;
  }

  // Who filed the form, in the words the field actually uses. An attribution that is not in the record is
  // left unattributed rather than guessed: a party agent's disagreement shown as NEIS's own is the first
  // sentence a rival would quote back.
  function agentFiler(f) {
    return f === 'platform' ? 'A NEIS civic agent'
      : f === 'party' ? 'A party agent'
        : f === 'aspirant' ? 'A candidate agent'
          : 'An agent';
  }

  // A difference is a size, and a size needs the band it sits in. These are the platform's own thresholds,
  // so the reader is not left judging a percentage against nothing.
  const AG_SEVERITY = { LOW: 'under 5% apart', MEDIUM: '5% and up apart', HIGH: '15% and up apart', CRITICAL: '30% and up apart' };

  // What became of the difference. The staff record is the only thing that may say a figure was kept, and
  // until anyone writes one the row says the state and nothing more.
  const AG_STATUS = {
    open: 'Still open', under_review: 'Being looked at', escalated: 'Escalated for a decision',
    resolved: 'Closed', dismissed: 'Closed as nothing to answer'
  };
  const AG_ACTION = {
    reviewed: 'examined', approved_agent: 'the filed figures were kept', approved_irev: 'the published figures were kept',
    requested_resubmit: 'a fresh form was asked for', escalated: 'escalated', dismissed: 'dismissed'
  };

  // Which of the two figures moved, since the check knows. The rule file returns one of three kinds and the
  // unit row says which one it found: a swapped set of candidate figures inside a matching total is a
  // different finding from a votes-cast total that does not match, and one word for both would tell the
  // reader nothing they could act on. The area levels count units rather than name one, so their cell and
  // this row share the differ/match vocabulary and never a third word for the same finding.
  const AG_OUTCOME = { votes: 'Totals differ', split: 'Figures differ', both: 'Totals and figures differ', swap: 'Figures swapped' };

  // `candidate_swap` in the ledger is raised by the first unequal line and says nothing about the rest, so it
  // covers both a vote leaving one column and entering another and a count that simply comes out different.
  // Only the lines themselves may be called a swap: gained equals lost, inside a matching total.
  function agWord(r) {
    if (!r) return AG_OUTCOME.split;
    return AG_OUTCOME[r.kind === 'split' && r.swapped ? 'swap' : r.kind] || AG_OUTCOME.split;
  }

  // The sixth comparison, read off the counts the scope returns. `asked` is the denominator and not a
  // second figure: the endpoint only counts a unit where the sheet published for it names candidate
  // figures, so a filed form beside a total with nothing under it is filed and never compared.
  // `comparable` is the one condition on which a tick may be printed — every asked unit must have been put
  // through the comparison, or a clean count would be a claim about forms nobody has read yet.
  // `noFigures` separates the two ways this check cannot answer: forms with nothing published beside them,
  // and nothing filed at all. The first is a fact about what INEC has published, the second about the field,
  // and a reader told only "cannot say" cannot tell which of the two to chase.
  function accuracyAgents(band) {
    const filed = Number(band.agents_filed || 0), asked = Number(band.agents_asked || 0);
    const run = Number(band.agents_run || 0), diverge = Number(band.agents_diverge || 0);
    const votes = Number(band.agents_votes || 0), split = Number(band.agents_split || 0);
    return {
      filed, asked, run, diverge, votes, split,
      comparable: asked > 0 && run >= asked,
      noFigures: filed > 0 && asked === 0,
      word: () => (filed > 0 && asked === 0) ? 'No figures' : '—',
      tone: diverge ? (votes ? 'red' : 'amber') : 'green',
      gapReason: () => !asked
        ? (filed ? 'IReV has published no candidate figures for the units where forms were filed'
          : 'nothing has been filed at these units by an agent yet')
        : `${number(asked - run)} of ${number(asked)} units have a form whose figures have not been put to IReV yet`,
      explain: () => 'A NEIS civic agent, a party agent or a candidate agent recorded the figures at the unit itself. '
        + 'This asks whether what they recorded and what IReV published for the same unit can both be true — the votes '
        + 'cast, and the figure named for each candidate. A difference says the two do not both hold; it does not say '
        + 'which of them is wrong.'
        + (filed && asked !== filed ? ` ${number(filed)} unit${filed === 1 ? ' has' : 's'} a filed form here, and the `
          + `comparison can be made at ${number(asked)} of them.` : '')
    };
  }

  // The thorough half of the sixth check: not a count, the disagreements themselves — who filed, which of
  // the two figures moved, by how much against the platform's own bands, and what has become of it. This
  // is the part a display reading one source has no way to produce, because at a unit like this one the
  // two sets of figures add up to the same total.
  function accuracyDiverge(d) {
    const rows = Array.isArray(d.divergences) ? d.divergences : [];
    if (!rows.length) return '';
    const here = d.level === 'pu';
    const items = rows.map(r => {
      const tone = (r.kind === 'votes' || r.kind === 'both') ? 'is-red' : 'is-amber';
      // The figures, named for the candidate they belong to: what the form said, then what was published.
      // The totals are on the row above, so they are not said again here.
      const chips = (r.lines || []).map(l => `<span class="acc-div-line">${esc(l.party)}`
        + ` <b>${number(l.filed)}</b> → <b>${number(l.irev)}</b></span>`).join('');
      // A sheet that publishes no candidate figures is not a sheet that published noughts. `movedLines()` is
      // never run against that row — the endpoint gates it — so this is where the reader learns the movement
      // exists but cannot be shown, rather than being handed four filed figures over an empty space.
      const shown = chips ? `<span class="acc-div-lines">${chips}</span>`
        : Number(r.irev_figures) === 0
          ? `<span class="acc-div-lines"><span>${esc(here
            ? 'IReV publishes no candidate figures for this unit, so which figure moved cannot be shown.'
            : 'IReV publishes no candidate figures for this unit')}</span></span>`
          : '';
      const kept = (r.actions || []).map(a => AG_ACTION[a] || a);
      const state = (AG_STATUS[r.status] || 'Still open') + (kept.length ? ` — ${kept.join(', ')}` : '');
      const side = `<span class="acc-div-side">`
        + `<span class="acc-div-amt">${number(Number(r.variance_pct).toFixed(2))}% — ${esc(AG_SEVERITY[r.severity] || '')}</span>`
        + `<span class="acc-div-state">${esc(state)}</span>`
        + `</span>`;
      // At the unit itself the check row above already names who filed, the two totals and the finding, and
      // an arrow here would open the page the reader is standing on. What that row cannot carry — the
      // candidate lines the difference is made of, and how big and how old it is — is all this prints.
      if (here) return `<div class="acc-div-row is-own"><span class="acc-div-main">${shown}</span>${side}</div>`;
      return `<button type="button" class="acc-div-row" data-acc-go data-level="pu" data-id="${esc(r.pu_id)}" data-name="${esc(r.pu_name || r.pu_code)}">`
        + `<span class="acc-div-main">`
        + `<span class="acc-div-unit"><span class="place-code">${esc(r.pu_code)}</span> ${esc(r.pu_name || '')}</span>`
        + `<span class="acc-div-who">${esc(agentFiler(r.filer))} recorded this unit</span>`
        + `<span class="acc-div-word ${tone}">${esc(agWord(r))}</span>${shown}`
        + `</span>${side}`
        + `<i class="acc-go" aria-hidden="true">›</i></button>`;
    }).join('');
    return `<div class="acc-div"><h4>Where the figures disagree<em>filed → IReV</em></h4>`
      + `<div class="acc-div-list">${items}</div>`
      + `<p class="acc-note">Filed forms are a second pair of eyes on the same unit, not a verdict on anybody. `
      + `A difference says two sets of figures published for one unit cannot both be right; it does not say which is. `
      + `Nothing here changes a published figure.</p></div>`;
  }

  // The funnel answers one level at a time: a state names the LGAs holding flagged units, an LGA names the
  // wards, a ward names the units. Which units sit under a state is the ward's answer to give, so a
  // parent that printed them would flatten the levels it exists to drill through.
  function accuracyWhere(children, level) {
    const named = new Map((state.children || []).map(c => [String(c.id), c]));
    const next = { state: 'lga', lga: 'ward' }[level];
    if (!next) return '';
    const rows = (children || [])
      .map(c => ({
        id: String(c.child_id),
        name: c.name || (named.get(String(c.child_id)) || {}).name || 'Area',
        flag: Number(c.flagged_any || 0),
        counted: Number(c.counted || 0)
      }))
      .filter(c => c.flag > 0).sort((a, b) => b.flag - a.flag || String(a.name).localeCompare(String(b.name)));
    if (!rows.length) return '';
    const noun = next === 'lga' ? 'LGAs' : 'wards';
    const capped = rows.length > ACC_CAP;
    const top = rows[0].flag;
    const items = rows.map(row => `<button type="button" class="acc-where-row" data-acc-go data-level="${next}" data-id="${esc(row.id)}" data-name="${esc(row.name)}">`
      + `<span class="acc-where-name">${esc(row.name)}</span>`
      // One figure per row, in one place: the count and the number it sits inside, then the bar that
      // ranks it, then the same › every other row in this app uses to say "this opens".
      + `<em class="acc-where-sub"><b>${number(row.flag)}</b> of ${number(row.counted)} polling units</em>`
      + `<span class="acc-bar" aria-hidden="true"><i style="width:${((row.flag / top) * 100).toFixed(1)}%"></i></span>`
      + `<i class="acc-go" aria-hidden="true">›</i></button>`).join('');
    const more = capped
      ? `<button class="text-btn" type="button" data-acc-more data-more="Show all ${number(rows.length)} ${noun}" data-less="Show fewer">Show all ${number(rows.length)} ${noun}</button>`
      : '';
    return `<div class="acc-where"><h4>Which ${noun} are flagged</h4>`
      + `<div class="acc-where-list${capped ? ' is-capped' : ''}">${items}</div>${more}`
      + `<p class="acc-note">Open an area for its own read${next === 'ward' ? ' — its units are named there' : ''}.</p></div>`;
  }

  // Eight rows is the ceiling for any one list, at any level, the same way. The rows are already in
  // the read, so asking for the rest costs nothing but the space it takes to show them.
  const ACC_CAP = 8;

  function accuracyUnits(units, divergences) {
    if (!units?.length) return '';
    // One check, one word. The list's own count says only that a candidate figure differs; where the same
    // response already carries the lines behind that unit's row, the chip says what those lines add up to.
    const byId = new Map((divergences || []).map(r => [Number(r.pu_id), r]));
    const capped = units.length > ACC_CAP;
    const rows = units.map(u => {
      const answers = [];
      if (Number(u.impossible_accredited)) answers.push(['red', `${number(u.acc)} accredited, ${number(u.inec_reg)} on the register`]);
      if (Number(u.impossible_ballots)) answers.push(['red', `${number(u.ballots)} votes cast, ${number(u.acc)} accredited`]);
      if (Number(u.register_far)) answers.push(['amber', `sheet ${number(u.doc_reg)}, register ${number(u.inec_reg)}`]);
      if (Number(u.witnessed)) answers.push(['green', `${number(u.witnessed)} agent form${Number(u.witnessed) > 1 ? 's' : ''}`]);
      if (Number(u.ag_live) && (Number(u.ag_votes) || Number(u.ag_split))) {
        const kind = Number(u.ag_votes) && Number(u.ag_split) ? 'both' : Number(u.ag_votes) ? 'votes' : 'split';
        const row = byId.get(Number(u.id));
        answers.push([Number(u.ag_votes) ? 'red' : 'amber', `filed form: ${(row ? agWord(row) : AG_OUTCOME[kind]).toLowerCase()}`]);
      }
      return `<button type="button" class="acc-unit-row" data-acc-go data-level="pu" data-id="${esc(u.id)}" data-name="${esc(u.name || u.pu_code)}">`
        + `<span class="acc-unit-name"><span class="place-code">${esc(u.pu_code)}</span> ${esc(u.name || '')}</span>`
        + `<span class="acc-unit-answers">${answers.map(a => `<i class="acc-ans acc-${a[0]}">${esc(a[1])}</i>`).join('')}</span>`
        + `<i class="acc-go" aria-hidden="true">›</i></button>`;
    }).join('');
    const more = capped
      ? `<button class="text-btn" type="button" data-acc-more data-more="Show all ${number(units.length)} units" data-less="Show fewer">Show all ${number(units.length)} units</button>`
      : '';
    const first = units.length >= 60 ? '<p class="acc-note">The first 60 units of this ward are listed here.</p>' : '';
    return `<div class="acc-units"><h4>Which polling units are flagged</h4>`
      + `<div class="acc-units-list${capped ? ' is-capped' : ''}">${rows}</div>${more}${first}</div>`;
  }

  function accuracyUpsell() {
    return `<div class="acc-units acc-units-locked"><h4>Which polling units are flagged</h4>`
      + `<p class="acc-note">The counts above are free, and so is the ward list. The units behind a ward — which ones, with the two figures at each — come with a viewing pass.</p>`
      + `<button class="primary-btn" type="button" data-accuracy-access>View access options</button></div>`;
  }

  function accuracyFooter(band) {
    const known = Number(band.register_known || 0), total = Number(band.units_total || 0);
    const register = known >= total ? 'the register is published for every unit in this area'
      : `the register is published for ${number(known)} of ${number(total)} units`;
    return `<div class="acc-foot"><p>${ACC_FOOT}</p><p class="acc-foot-scope">${number(band.sheets_in)} result sheets read here · ${register}</p></div>`;
  }

  // The verdict is a count of areas, in the register the statistics block above it already uses: a
  // label and a figure, not a sentence. A unit is counted against every check that can trip it, and the
  // filed form put beside IReV is one of them: a unit can be clean on all three of its own figures and
  // still have two accounts of it that cannot both be true, so a card that said Clear would be wrong.
  // The verdict is kept in two shapes: `label` is the sentence the panel pill wears, and `num` + `lab` are
  // the same fact split so a phone can put the figure over its name the way the statistics cards do.
  function accuracyVerdict(d) {
    const band = d.band || {};
    if (d.level === 'pu') {
      const n = [Number(band.accreditation_flag || 0), Number(band.overvote_flag || 0),
      Number(band.register_flag || 0), Number(band.agents_diverge || 0)].filter(Boolean).length;
      return { count: n, num: n ? `${n} of 4` : 'Clear', lab: n ? 'checks flagged at this unit' : 'no check flagged at this unit', label: n ? `Flagged on ${n} of 4 checks` : 'No check flagged here', clear: !n };
    }
    const flagged = Number(band.flagged_any || 0);
    const labHtml = flagged
      ? '<span class="acc-pu-full">polling units flagged</span><span class="acc-pu-short">PUs flagged</span>'
      : '<span class="acc-pu-full">no polling unit flagged</span><span class="acc-pu-short">no PU flagged</span>';
    const labelHtml = flagged
      ? `<span class="acc-pu-full">${number(flagged)} polling units flagged</span><span class="acc-pu-short">${number(flagged)} PUs flagged</span>`
      : '<span class="acc-pu-full">No polling unit flagged</span><span class="acc-pu-short">No PU flagged</span>';
    return { count: flagged, num: flagged ? number(flagged) : 'Clear', lab: flagged ? 'polling units flagged' : 'no polling unit flagged', labHtml, label: flagged ? `${number(flagged)} polling units flagged` : 'No polling unit flagged', labelHtml, clear: !flagged };
  }

  // The checks, named for the figures they compare and ordered by how certain the arithmetic is.
  // Nothing sits over them but their own names: a heading that only restates the colour of the dot is a
  // riddle, and the finding is already in the number's sentence.
  function accuracyAggregateBody(d) {
    const band = d.band || {}, counted = Number(band.counted || 0), flagged = Number(band.flagged_any || 0);
    const known = Number(band.register_known || 0), totals = d.totals || {};
    const ag = accuracyAgents(band);
    const method = 'Every result sheet is read against the voters\' register published for its unit, every figure published for this area against the sheets beneath it, and every form an agent filed against the figures published for the same unit on IReV. ';
    const accBad = Number(band.accreditation_flag || 0), votesBad = Number(band.overvote_flag || 0);
    const totalBad = Number(totals.disagree || 0), candN = Number(totals.candidates_tier || 0), regBad = Number(band.register_flag || 0);
    const rows = [
      accuracyRow('red', 'Accreditation', accBad, counted,
        accCount({
          value: accBad, found: `of ${number(counted)} units exceed their register`,
          clean: 'Clear', outcome: `${number(counted)} units checked, none exceed their register`,
          gap: 'the register is not published for these units yet', askable: known > 0
        }),
        known ? 'This compares the voters accredited on each unit\'s EC8A with the voters on the register published for that unit. Both figures are on the form, so it is a comparison — not a guess.'
          : 'The register is not published for these units, so this comparison could not be made.'),
      accuracyRow('red', 'Votes cast', votesBad, counted,
        accCount({
          value: votesBad, found: `of ${number(counted)} units cast more votes than were accredited`,
          clean: 'Clear', outcome: `${number(counted)} units checked, none cast more votes than voters accredited`
        }),
        'Valid votes plus rejected votes on the sheet, against the voters accredited there. Under section 51(2) of the Electoral Act, the votes cast at a unit cannot pass the voters accredited at it.'),
      accuracyRow('amber', 'Published totals', totalBad, candN,
        accCount({
          value: totalBad, found: `of ${number(candN)} candidates\' totals differ from their sheets`,
          clean: 'Match', outcome: `${number(candN)} totals re-added, none differ from their sheets`
        }),
        'Every candidate total published for this area was re-added from the units beneath it, candidate by candidate.'),
      accuracyRow('faint', 'Register figure', regBad, counted,
        accCount({
          value: regBad, found: `of ${number(counted)} units write over double their register`,
          clean: 'Clear', outcome: `${number(counted)} units checked, none write over double their register`,
          gap: 'the register is not published for these units yet', askable: known > 0
        }),
        'The voters on the register written on the sheet, against the figure published for the unit. A gap this wide is most times a box read wrongly rather than a wrong count, which is why it sits apart from the two above and cannot inflate them.'),
      accuracyRow(ag.tone, 'Agents\' EC8As against the figures on IReV', ag.diverge, ag.asked,
        accCount({
          value: ag.diverge, found: `of ${number(ag.asked)} units where a form was filed`,
          clean: 'All match', outcome: `${number(ag.asked)} filed form${ag.asked === 1 ? '' : 's'} put beside the published figures, none differ`,
          gap: ag.gapReason(), askable: ag.comparable, na: ag.word()
        }),
        ag.explain()),
    ];
    return `<p class="acc-intro">${method}${flagged ? 'Nobody has been judged: these are arithmetic questions the papers have not answered.'
      : `<b>Every figure counted here fits the others.</b>`}</p>`
      + `<div class="acc-groups">${rows.join('')}</div>`
      + accuracyDiverge(d)
      + accuracyWhere(d.children, d.level)
      + (d.level === 'ward' ? (d.units_locked ? accuracyUpsell() : accuracyUnits(d.units, d.divergences)) : '')
      + accuracyFooter(band);
  }

  function accuracyUnitRow(question, verdict, tone, detail) {
    return `<div class="acc-urow"><span class="acc-q">${esc(question)}</span>`
      + `<span class="acc-uv ${tone}">${esc(verdict)}</span><span class="acc-sub">${esc(detail)}</span></div>`;
  }

  function accuracyUnitBody(d) {
    const u = d.unit || {}, band = d.band || {};
    if (!Number(u.counted || 0)) {
      const note = Number(u.has_sheet || 0)
        ? 'A result sheet is filed for this unit, but no count has been published from it yet, so there is nothing to compare.'
        : 'No result sheet has reached this unit yet, so there is nothing to compare.';
      return `<p class="acc-intro">${esc(note)}</p><div class="acc-foot"><p>${ACC_FOOT}</p></div>`;
    }
    const known = Number(band.register_known || 0) === 1 && u.inec_reg != null;
    const accBad = Number(band.accreditation_flag || 0) > 0;
    const votesBad = Number(band.overvote_flag || 0) > 0;
    const regBad = Number(band.register_flag || 0) > 0;
    const ag = accuracyAgents(band);
    const first = (d.divergences || [])[0] || null;
    const agentVerdict = ag.diverge ? agWord(first) : ag.comparable ? 'Figures match'
      : ag.noFigures ? 'No IReV figures' : '—';
    // The row carries the two totals; the lines under it, in the block below, carry the candidates. Neither
    // says what the other has already said, and the finding word is one word, not a sentence about it.
    // Where the sheet publishes no candidate figures the totals are the ledger's record of the comparison, not
    // a reading of IReV today, and the sentence says so in the past tense — the present tense would claim a
    // figure INEC has not published. That the figures are gone is said once, under the row, with the lines it
    // explains; the row itself keeps only what it alone can carry: the two totals and when they were read.
    const stale = first && Number(first.irev_figures) === 0;
    const agentDetail = ag.diverge && stale
      ? `${agentFiler(first.filer)} recorded ${number(first.agent_total)} votes cast here; when this check was `
      + `made, IReV's figure for it was ${number(first.irev_total)}.`
      : ag.diverge && first
        ? `${agentFiler(first.filer)} recorded ${number(first.agent_total)} votes cast here; IReV publishes ${number(first.irev_total)} for the same unit.`
        : ag.diverge
          ? `A filed form here does not match the figures IReV publishes for this unit.`
          : ag.comparable
            ? `A NEIS civic agent, a party agent or a candidate agent recorded the figures at this unit, and what they recorded is what IReV publishes here as well.`
            : ag.noFigures
              ? 'A form was filed at this unit; no candidate figures have been published for it on IReV, so there is nothing to put beside it.'
              : ag.gapReason()[0].toUpperCase() + ag.gapReason().slice(1) + '.';
    const answers = [
      accuracyUnitRow('Accreditation',
        known ? (accBad ? 'Exceeds its register' : 'Within its register') : 'No register', accBad ? 'is-yes' : (known ? 'is-no' : 'is-na'),
        known ? `The sheet records ${number(u.acc)} accredited voters against ${number(u.inec_reg)} voters on the register for this unit.`
          : 'No register has been published for this unit yet.'),
      accuracyUnitRow('Votes cast',
        votesBad ? 'Past the voters accredited' : 'Within the voters accredited', votesBad ? 'is-yes' : 'is-no',
        votesBad ? `${number(u.ballots)} votes cast for ${number(u.acc)} accredited voters — more than the law allows (s.51(2)).`
          : `${number(u.ballots)} votes cast for ${number(u.acc)} accredited voters — within the limit.`),
      accuracyUnitRow('Register figure',
        known ? (regBad ? 'Over double' : 'Not over double') : 'No register', regBad ? 'is-yes' : (known ? 'is-no' : 'is-na'),
        known ? `The sheet writes ${number(u.doc_reg)} voters on the register against ${number(u.inec_reg)} published for this unit${regBad ? ' — a gap we cannot explain.' : ' — close enough to agree.'}`
          : 'No published register to read the sheet against.'),
      accuracyUnitRow('Agents\' EC8As against IReV',
        agentVerdict, ag.diverge ? 'is-yes' : ag.comparable ? 'is-no' : 'is-na', agentDetail),
    ];
    return `<p class="acc-intro">Four checks were put to this unit: three to the figures recorded on its own sheet, and one to what an agent filed here against what IReV published for it.</p>`
      + `<div class="acc-groups">${answers.join('')}</div>`
      + accuracyDiverge(d)
      + `<div class="acc-foot"><p>${ACC_FOOT}</p></div>`;
  }

  // The heading wears the same class as Result statistics, so the two labels are one label. The bar is the
  // drill, not a strip with a button on it: the same › the LGA, ward and unit cards use sits at the right end,
  // because every other row that opens something in this app asks the question that way. One line, six cells —
  // the verdict first, then the five free counts in columns the width the window gives them, all six figures on
  // one bottom line — because the card is an entry point, not a paragraph, and vertical space on a phone is the
  // scarcest thing on the page.
  function accuracyBar(d) {
    const v = accuracyVerdict(d), band = d.band || {}, totals = d.totals || {};
    const askable = Number(band.register_known || 0) > 0;
    const ag = accuracyAgents(band);
    const stats = d.level === 'pu' ? [] : [
      ['red', 'accreditation', Number(band.accreditation_flag || 0), askable, 'Clear'],
      ['red', 'votes cast', Number(band.overvote_flag || 0), true, 'Clear'],
      ['amber', 'published totals', Number(totals.disagree || 0), true, 'Match'],
      ['faint', 'register figure', Number(band.register_flag || 0), askable, 'Clear'],
      // The sixth check takes the field channel's cell, and the cell stays one figure: what the filed
      // forms say against what IReV published. Presence is the denominator inside the sheet row, never a
      // second number on the card. Where forms exist but IReV names no candidate for them, the cell says so
      // — the gap has two causes and only one of them is the field not having filed.
      [ag.tone, 'agents vs IReV', ag.diverge, ag.comparable, 'All match', ag.word()]
    ];
    // The word, not a nought: a clean check says what it was clean at, and the empty field channel says
    // None in the colour of a gap with no disc, because nothing coming through the post is not a pass.
    const chip = s => `<span class="acc-vstat acc-v-${s[0]}${s[2] === 0 ? ' is-zero' : ''}">`
      + `<small>${esc(s[1])}</small><b>${s[2] ? number(s[2]) : (s[3] === false ? esc(s[5] || '—')
        : s[4] === 'None' ? 'None' : `${accTick()}${s[4]}`)}</b></span>`;
    const num = v.clear ? `${accTick()}Clear` : esc(v.num);
    return `<div class="stat-group-header"><h2>Result accuracy check</h2></div>`
      + `<button type="button" class="acc-verdict-bar${v.clear ? ' is-clear' : ' is-flagged'}${stats.length ? ' has-rail' : ' rail-less'}" data-acc-open>`
      + `<span class="acc-vcol">`
      + `<span class="acc-vverdict"><small>${v.labHtml || esc(v.lab)}</small><b>${num}</b></span>`
      + (stats.length ? `<span class="acc-vstats">${stats.map(chip).join('')}</span>` : '')
      + `</span><span class="acc-varrow" aria-hidden="true">›</span></button>`;
  }

  function ensureAccuracySheet() {
    let sheet = $('accuracySheet');
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.id = 'accuracySheet';
    sheet.className = 'sheet acc-sheet';
    sheet.innerHTML = `<button class="sheet-shade" data-close-sheet type="button" aria-label="Close"></button>`
      + `<section class="sheet-card acc-sheet-card" role="dialog" aria-modal="true" aria-labelledby="accSheetTitle">`
      + `<div class="sheet-grab" aria-hidden="true"></div>`
      + `<header><div><span class="kicker">Result accuracy check</span><h2 id="accSheetTitle">Do these numbers add up?</h2></div>`
      + `<button class="close-btn" data-close-sheet type="button" aria-label="Close">×</button></header>`
      + `<div class="acc-crumb" id="accSheetCrumb"></div><div id="accSheetBody"><div class="skeleton"></div></div></section>`;
    document.body.appendChild(sheet);
    sheet.querySelectorAll('[data-close-sheet]').forEach(b => b.onclick = closeSheets);
    return sheet;
  }

  function accuracyCrumb() {
    const trail = state.accTrail || [];
    const parts = trail.map((hop, i) => i === trail.length - 1
      ? `<span class="acc-crumb-here">${esc(hop.name)}</span>`
      : `<button type="button" class="acc-crumb-hop" data-acc-back="${i}">${esc(hop.name)}</button><i aria-hidden="true">›</i>`);
    return `<nav class="acc-crumb-trail">${parts.join('')}</nav>`;
  }

  function bindAccuracySheet(host) {
    host.querySelectorAll('[data-acc-go]').forEach(b => b.addEventListener('click', () => {
      const scope = { level: b.dataset.level, id: Number(b.dataset.id), name: b.dataset.name || '' };
      state.accTrail = [...(state.accTrail || []), scope];
      paintAccuracySheet(scope);
    }));
    host.querySelectorAll('[data-acc-back]').forEach(b => b.addEventListener('click', () => {
      state.accTrail = state.accTrail.slice(0, Number(b.dataset.accBack) + 1);
      paintAccuracySheet(state.accTrail[state.accTrail.length - 1]);
    }));
    host.querySelectorAll('[data-accuracy-access]').forEach(b => b.addEventListener('click', openAccessSheet));
    host.querySelectorAll('[data-acc-more]').forEach(b => b.addEventListener('click', () => {
      const open = b.previousElementSibling?.classList.toggle('is-capped');
      b.textContent = open ? (b.dataset.more || 'Show all') : (b.dataset.less || 'Show fewer');
    }));
  }

  async function paintAccuracySheet(scope, preloaded) {
    const q = accuracyQueryFor(scope.level, scope.id);
    const body = $('accSheetBody'), crumb = $('accSheetCrumb');
    if (!q || !body) return;
    state.accSheetToken = q;
    if (!preloaded) body.innerHTML = '<div class="skeleton"></div>';
    try {
      const d = preloaded || await json(`/api/v1/public/verification?${q}`);
      if (!d || d.locked || state.accSheetToken !== q) return;
      $('accSheetTitle').textContent = d.level === 'pu' ? 'This unit\'s own figures' : 'Do these numbers add up?';
      const v = accuracyVerdict(d);
      if (crumb) {
        crumb.innerHTML = `${accuracyCrumb()}<span class="acc-pill${v.clear ? ' is-clear' : ''}">${v.labelHtml || esc(v.label)}</span>`;
        bindAccuracySheet(crumb);
      }
      body.innerHTML = d.level === 'pu' ? accuracyUnitBody(d) : accuracyAggregateBody(d);
      bindAccuracySheet(body);
    } catch (e) {
      body.innerHTML = `<p class="acc-note">${esc(e?.message || 'This information is temporarily unavailable.')}</p>`;
    }
  }

  function openAccuracySheet(d) {
    ensureAccuracySheet();
    // A constituency page is read through the state it sits in, so the answer arrives naming that state while
    // the citizen is looking at a constituency. The figures are the constituency's, because the scan filters
    // them by the race — so the crumb takes the page's own name instead of the response's, and never claims to
    // be counting all of Kano.
    const here = state.route.level === 'district'
      ? conciseDistrictName(state.route.name)
      : (d.scope && d.scope.name) || 'This area';
    state.accTrail = [{ level: d.level, id: Number(d.scope.id), name: here || 'This area' }];
    openSheet('accuracySheet');
    paintAccuracySheet(state.accTrail[0], d);
  }

  // The placeholder is a promise the page can break. Where no read is coming — this level has no scope, a
  // shared link has not settled on its drill yet, the race is locked, or the request simply failed — the slot
  // goes away rather than shimmer at a citizen forever. The bar is still additive: losing it costs a page its
  // extra read, never its results.
  function clearAccuracySlot(host) {
    if (host) {
      host.innerHTML = '';
      host.hidden = true;
      host.style.display = 'none';
    }
  }

  // The scope the band is asked for, without the contest: on a shared deep link the route is known a beat before
  // its race is, so the question sent beside the results carries no race_id while the one painted after them does.
  // They are the same question about the same place, and the answer names the race it measured, so the read is
  // reused only when that race is the one now being shown.
  function accuracyScopeKey(q) {
    const m = q.match(/(?:election_id|state_id|lga_id|ward_id|pu_id)=[^&]+/g) || [];
    return m.sort().join('&');
  }

  // The same question hydrateAccuracy asks, sent as soon as the route is known — so the band travels beside the
  // results instead of behind them. It refuses the scopes that have no slot, and a shared deep link whose drill
  // has not opened yet, for the reason 14.7o already states: do not scan thousands of units for a page nobody is
  // looking at. A rejected prefetch is not a failure — the read simply happens when its own render comes.
  function prefetchAccuracy() {
    if (!ACC_LEVELS.includes(state.route.level)) return null;
    if (activeLifecycle().key === 'upcoming') return null;
    const q = accuracyQuery();
    if (!q) return null;
    const asked = new URLSearchParams(location.search).get('level');
    if (asked && asked !== state.route.level) return null;
    return { q, key: accuracyScopeKey(q), p: json(`/api/v1/public/verification?${q}`).catch(() => null) };
  }

  async function hydrateAccuracy(root) {
    const host = (root || document).querySelector('[data-accuracy]');
    const q = accuracyQuery();
    if (!host) return;
    if (!q) { clearAccuracySlot(host); return; }
    // A shared deep link paints the race root first and opens the drill a moment later; reading the
    // root's scope meanwhile would scan thousands of units for a page nobody is looking at. The root's own
    // box then goes, because the read it was reserving space for is the drill's to make.
    const asked = new URLSearchParams(location.search).get('level');
    if (asked && asked !== state.route.level) { clearAccuracySlot(host); return; }
    state.accuracyToken = q;
    // Whichever render owns this scope takes the request that is already flying. It accepts that read when it
    // asks about the same place — and, when the page now names a contest, when the answer is about that contest.
    const key = accuracyScopeKey(q);
    const pre = state.accuracyPrefetch && state.accuracyPrefetch.key === key ? state.accuracyPrefetch : null;
    if (pre) state.accuracyPrefetch = null;
    const wantRace = Number((q.match(/race_id=(\d+)/) || [0, 0])[1]);
    try {
      let d = null;
      if (pre) {
        d = await pre.p;
        if (!d || (wantRace && Number(d.race_id) !== wantRace)) d = null;
      }
      if (!d) d = await json(`/api/v1/public/verification?${q}`);
      // A superseded read leaves the box to whichever request now owns it; only a read that says there is
      // nothing to show removes it.
      if (state.accuracyToken !== q) return;
      if (!d || d.locked) { clearAccuracySlot(host); return; }
      const band = d.band || {};
      const hasAuditedUnits = d.level === 'pu'
        ? Boolean(d.unit && (d.unit.counted || d.unit.has_sheet))
        : (Number(band.counted || 0) > 0 || Number(band.sheets_in || 0) > 0);
      if (!hasAuditedUnits) {
        clearAccuracySlot(host);
        return;
      }
      host.innerHTML = accuracyBar(d);
      host.hidden = false;
      host.style.display = '';
      host.querySelector('[data-acc-open]')?.addEventListener('click', () => openAccuracySheet(d));
    } catch (_) { clearAccuracySlot(host); }
  }

  function renderSummaryStats(s) {
    if (!s) return '';
    if (hasActiveResults(s)) {
      const results = [];
      if (s.registered) results.push({ key: 'registered', label: 'Registered', value: number(s.registered) });
      if (s.accredited) results.push({ key: 'accredited', label: 'Accredited', value: number(s.accredited) });
      if (s.registered && s.accredited) results.push({ key: 'turnout', label: 'Turnout', value: `${s.turnout.toFixed(1)}%` });
      if (s.valid) results.push({ key: 'valid', label: 'Valid votes', value: number(s.valid) });
      if (s.rejected || s.valid) results.push({ key: 'rejected', label: 'Rejected', value: number(s.rejected) });
      if (s.leadMargin) results.push({ key: 'margin', label: 'Lead margin', value: `+${number(s.leadMargin)}` });
      const card = item => `<div class="stat-card${item.key ? ' stat-' + item.key : ''}"><small>${esc(item.label)}</small><strong>${esc(item.value)}</strong></div>`;
      return `
        <div class="stats-section">
          <section class="stat-group result-statistics">
            <div class="stat-group-header">
              <h2>Result statistics</h2>
            </div>
            <div class="stats-grid count-${results.length} dense">${results.map(card).join('')}</div>
          </section>
        </div>
      `;
    }

    return renderAwaitingLifecycleStats(s);
  }

  function renderAwaitingLifecycleStats(s) {
    const life = activeLifecycle();
    const lvl = state.route.level || 'overview';
    const scopeName = state.route.name || (lvl === 'overview' ? 'Nigeria' : 'Scope');
    const isPu = lvl === 'pu';
    const isWard = lvl === 'ward';
    const isLga = lvl === 'lga';
    const isZone = lvl === 'zone';
    const isState = lvl === 'state';

    let phase = life.key || 'awaiting';

    let eyebrow = isPu ? 'Polling unit election centre' : (isWard ? 'Ward election centre' : (isLga ? 'LGA election centre' : (isZone ? `${scopeName} zonal election centre` : (lvl === 'overview' ? 'National election centre' : (isState ? `${scopeName} state election centre` : 'National election centre')))));
    let phaseLabel = 'Polls closed';
    let phaseColor = 'var(--amber)';
    let currentStageLabel = 'Current Stage';
    let currentStageVal = 'Ballot counting';
    let currentStageFoot = 'Public tallying at stations';
    let nextMilestoneLabel = 'Next Milestone';
    let nextMilestoneVal = 'Station returns';
    let nextMilestoneFoot = 'Submission to collation';
    let syncLabel = 'Scoreboard Status';
    let syncVal = 'Awaiting returns';
    let syncFoot = '<span class="mini-positive">●</span> Auto-refreshes live';
    let phaseFoot = 'Collation starts next';

    if (phase === 'concluded') {
      phaseLabel = 'Election concluded';
      phaseColor = 'var(--text)';
      eyebrow = isPu ? 'Polling unit result record' : (isWard ? `${scopeName} ward record` : (isLga ? `${scopeName} LGA record` : (isZone ? `${scopeName} zonal record` : (lvl === 'overview' ? 'National election record' : `${scopeName} election record`))));
      currentStageLabel = isPu ? 'Polling unit return' : 'Jurisdiction returns';
      currentStageVal = isPu ? 'No return filed' : `0 of ${number(s?.total || 0)} reported`;
      currentStageFoot = isPu ? (s?.registered ? `${number(s.registered)} registered voters` : 'Zero votes recorded') : 'No returns received';
      nextMilestoneLabel = 'Election outcome';
      nextMilestoneVal = 'Race concluded';
      nextMilestoneFoot = 'Official winner declared';
      syncLabel = 'Scoreboard status';
      syncVal = 'Archived';
      syncFoot = '<span class="mini-positive">●</span> Final certified tally';
      phaseFoot = 'Official tally closed';
    } else if (phase === 'live') {
      phaseLabel = 'Voting in progress';
      phaseColor = 'var(--green)';
      currentStageLabel = 'Current Stage';
      currentStageVal = 'Voting active';
      currentStageFoot = 'Citizens casting ballots';
      nextMilestoneLabel = 'Next Milestone';
      nextMilestoneVal = 'Polls close';
      nextMilestoneFoot = 'Ballot counting commences';
      syncLabel = 'Scoreboard Status';
      syncVal = 'Standby';
      syncFoot = '<span class="mini-positive">●</span> Monitoring stations';
      phaseFoot = 'In progress today';
    } else if (phase === 'collation') {
      phaseLabel = 'Collation underway';
      phaseColor = '#2563eb';
      eyebrow = isPu ? 'Polling unit collation' : (isZone ? `${scopeName} zonal collation centre` : (lvl === 'overview' ? 'National collation centre' : `${scopeName} collation centre`));
      currentStageLabel = 'Current Stage';
      currentStageVal = 'Collation active';
      currentStageFoot = 'Centres receiving returns';
      nextMilestoneLabel = 'Next Milestone';
      nextMilestoneVal = 'First declaration';
      nextMilestoneFoot = 'Certified result on board';
      syncLabel = 'Scoreboard Status';
      syncVal = 'Live feed';
      syncFoot = '<span class="mini-positive">●</span> Auto-refreshes live';
      phaseFoot = 'Underway across centres';
    } else if (phase === 'upcoming') {
      phaseLabel = 'Pre-election';
      phaseColor = 'var(--amber)';
      eyebrow = isPu ? 'Scheduled polling station' : (isZone ? `${scopeName} zonal election centre` : (lvl === 'overview' ? 'National election centre' : `${scopeName} election centre`));
      currentStageLabel = 'Current Stage';
      currentStageVal = 'Readiness';
      currentStageFoot = 'Logistics & deployment';
      nextMilestoneLabel = 'Next Milestone';
      nextMilestoneVal = 'Polls open';
      nextMilestoneFoot = '8:30 AM on election day';
      syncLabel = 'Data Pipeline';
      syncVal = 'Scheduled';
      syncFoot = '<span class="mini-positive">●</span> Standing by';
      phaseFoot = 'Election day upcoming';
    } else {
      phaseLabel = 'Polls closed';
      phaseColor = 'var(--amber)';
      eyebrow = isPu ? 'Polling station counting' : (isZone ? `${scopeName} zonal counting centre` : (lvl === 'overview' ? 'National counting centre' : `${scopeName} counting centre`));
      currentStageLabel = 'Current Stage';
      currentStageVal = 'Ballot counting';
      currentStageFoot = 'Public tallying in progress';
      nextMilestoneLabel = 'Next Milestone';
      nextMilestoneVal = 'Station returns';
      nextMilestoneFoot = 'Submission to collation';
      syncLabel = 'Scoreboard Status';
      syncVal = 'Awaiting returns';
      syncFoot = '<span class="mini-positive">●</span> Auto-refreshes live';
      phaseFoot = 'Collation starts next';
    }

    return `
      <div class="stats-section awaiting-lifecycle-section">
        <section class="panel hero-main awaiting-lifecycle-panel">
          <div class="headline-row">
            <div class="eyebrow">${esc(eyebrow)}</div>
          </div>

          <div class="metric-grid">
            <div class="metric">
              <div class="metric-label">${esc(currentStageLabel)}</div>
              <div class="metric-value">${esc(currentStageVal)}</div>
              <div class="metric-foot">${esc(currentStageFoot)}</div>
            </div>
            <div class="metric">
              <div class="metric-label">${esc(nextMilestoneLabel)}</div>
              <div class="metric-value">${esc(nextMilestoneVal)}</div>
              <div class="metric-foot">${esc(nextMilestoneFoot)}</div>
            </div>
            <div class="metric">
              <div class="metric-label">${esc(syncLabel)}</div>
              <div class="metric-value">${esc(syncVal)}</div>
              <div class="metric-foot">${syncFoot}</div>
            </div>
            <div class="metric">
              <div class="metric-label">Election phase</div>
              <div class="metric-value" style="color:${phaseColor}">${esc(phaseLabel)}</div>
              <div class="metric-foot">${esc(phaseFoot)}</div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  function formatDate(value) { if (!value) return 'Awaiting'; const d = new Date(value); return isNaN(d) ? String(value) : d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }); }

  function renderCandidates(candidates, model) {
    if (!candidates.length) return `<section class="section-card"><div class="section-head"><div><span class="kicker">CANDIDATES</span><h2>Candidate information</h2></div></div><div class="empty"><strong>${activeLifecycle().key === 'upcoming' ? 'Official candidate list pending' : 'No candidate results yet'}</strong>${activeLifecycle().key === 'upcoming' ? 'Published here when released by INEC.' : 'Candidate results will appear here when published.'}</div></section>`;
    const hasVotes = candidates.some(c => c.votes > 0), roster = activeLifecycle().key === 'upcoming' || !hasVotes, remaining = Math.max(0, candidates.length - 5);
    return `<section class="section-card candidate-section"><div class="section-head"><div><span class="kicker">${roster ? 'OFFICIAL CANDIDATES' : 'STANDINGS'}</span><h2>${roster ? 'Candidates' : 'Candidate results'}</h2></div></div><div class="candidate-list ${roster ? 'pre-election-list' : ''}">${candidates.map((c, i) => candidateRow(c, i, roster, i >= 5)).join('')}</div>${remaining ? `<button class="candidate-expand-btn" type="button" data-toggle-candidates aria-expanded="false"><span>View ${remaining} more candidate${remaining === 1 ? '' : 's'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>` : ''}</section>`;
  }
  function candidateRow(c, i, roster = false, extra = false) {
    const isDeclared = raceStatusBucket(currentRaceRow() || {}) === 'declared';
    const leadLabel = isDeclared ? 'Winner' : 'Leading';
    const isFirst = !roster && i === 0 && c.votes > 0;
    const highlightCls = isFirst ? (isDeclared ? ' is-winner' : ' is-leading') : '';
    const logoUrl = c.logo || partyLogo(c.party);
    const avatarBadge = logoUrl
      ? `<span class="avatar-party-badge" title="${esc(c.party)}"><img src="${esc(logoUrl)}" alt="" loading="lazy" onerror="this.remove()"></span>`
      : '';
    const runningMateHtml = c.running_mate
      ? `<span class="running-mate-text">Running Mate: <span>${esc(c.running_mate)}</span></span>`
      : '';
    return `<div class="candidate-row${highlightCls}" style="--party:${esc(c.color)}" ${extra ? 'data-extra-candidate hidden' : ''}>`
      + `<span class="candidate-rank">${i + 1}</span>`
      + `<span class="candidate-photo"><span class="candidate-photo-img">${c.photo ? `<img src="${esc(c.photo)}" alt="" loading="lazy" onerror="this.remove()">` : esc(c.name.slice(0, 1))}</span>${avatarBadge}</span>`
      + `<span class="candidate-copy">`
      + `<span class="candidate-title-line">`
      + `<strong>${esc(c.name)}</strong>`
      + `${c.is_incumbent ? `<span class="incumbent-tag">★ Incumbent</span>` : ''}`
      + `${isFirst ? `<span class="leader-tag">${leadLabel}</span>` : ''}`
      + `</span>`
      + `<span class="party-line">`
      + `${partyBadgeHtml(c.party, false, c.color)}`
      + `${runningMateHtml}`
      + `</span>`
      + `</span>`
      + (roster ? '' : `<span class="candidate-score"><strong>${number(c.votes)}</strong><small>${c.pct.toFixed(1)}%</small></span><span class="candidate-bar"><i style="width:${Math.min(100, c.pct)}%"></i></span>`)
      + `</div>`;
  }

  function scopedFamilyRaces() {
    let races = state.races.filter(row => raceKey(row.race_type) === state.raceKey);
    if (state.route.level === 'zone') {
      const ids = new Set(zoneStates(state.route.zoneCode).map(item => Number(item.id)));
      races = races.filter(row => ids.has(Number(row.state_id)));
    }
    return races;
  }

  function scopedOverviewRows(model) {
    let rows = Array.isArray(model.raw) ? model.raw : [];
    if (state.route.level === 'zone') {
      const ids = new Set(zoneStates(state.route.zoneCode).map(item => Number(item.id)));
      rows = rows.filter(row => ids.has(Number(row.state_id)) || normalize(row.zone) === normalize(state.route.zoneCode) || normalize(row.zone) === normalize(state.route.name));
    }
    return rows;
  }

  // Rolls a chamber family (Senate/HoR races) up to one row per state so the
  // national map can colour each state by the party leading its seats.
  function chamberStateResults(family, rows) {
    const byState = new Map();
    (family || []).forEach(race => {
      const sid = Number(race.state_id || 0);
      if (!sid) return;
      let entry = byState.get(sid);
      if (!entry) { entry = { state_id: sid, state_name: race.state_name || stateById(sid)?.name || '', seats_total: 0, seats_decided: 0, leading_seats: 0, parties: {} }; byState.set(sid, entry); }
      entry.seats_total++;
      const result = (rows || []).find(row => Number(row.race_id) === Number(race.id)) || {};
      const bucket = raceStatusBucket({ ...race, ...result });
      if (bucket === 'declared' || bucket === 'complete') entry.seats_decided++;
      const code = race.winner_party || result.winner_party || result.leading_party || result.party;
      if (!code || String(code).includes('—')) return;
      entry.leading_seats++;
      const p = entry.parties[code] || (entry.parties[code] = { code, seats: 0, color: result.color_hex || result.party_color || partyColor(code) });
      p.seats++;
    });
    return [...byState.values()].map(entry => {
      const sorted = Object.values(entry.parties).sort((a, b) => b.seats - a.seats), top = sorted[0], second = sorted[1];
      const clear = top && (!second || top.seats > second.seats);
      const map_status = entry.leading_seats === 0 ? 'awaiting' : (clear ? 'leader' : 'tie');
      return {
        state_id: entry.state_id,
        state_name: entry.state_name,
        seats_total: entry.seats_total,
        seats_decided: entry.seats_decided,
        leading_seats: entry.leading_seats,
        reporting_pct: entry.seats_total ? Math.round(entry.leading_seats / entry.seats_total * 100) : 0,
        leading_party: clear ? top.code : '',
        party_color: clear ? top.color : '',
        top_party_seats: top ? top.seats : 0,
        map_status
      };
    });
  }

  function renderMultiRaceOverview(model, stats) {
    const races = scopedFamilyRaces(), rows = scopedOverviewRows(model), total = races.length, progress = familyProgress(races), coverage = familyCoverage(races), life = activeLifecycle(), parties = {};
    const national = state.route.level === 'overview';
    const isGovernor = model.overviewMode === 'contests';
    const baselineMap = state.baselines?.[state.raceKey]?.baseline_seats || {};
    let totalDeclared = 0, totalLeading = 0;
    races.forEach(race => {
      const result = rows.find(row => Number(row.race_id) === Number(race.id)) || {};
      const bucket = raceStatusBucket({ ...race, ...result });
      if (!['declared', 'complete', 'reporting'].includes(bucket)) return;
      const code = race.winner_party || result.winner_party || result.leading_party || result.party;
      if (!code || String(code).includes('—')) return;
      const p = (parties[code] ||= { code, seats: 0, declaredSeats: 0, leadingSeats: 0, color: result.color_hex || result.party_color || partyColor(code) });
      p.seats++;
      if (bucket === 'declared') {
        p.declaredSeats++;
        totalDeclared++;
      } else {
        p.leadingSeats++;
        totalLeading++;
      }
    });

    const hasFirstResults = totalDeclared > 0 || totalLeading > 0 || Number(progress.complete || 0) > 0 || Number(progress.reporting || 0) > 0;
    if (!hasFirstResults) {
      return renderAwaitingLifecycleStats(stats || statsFor(model));
    }
    if (national && baselineMap) {
      Object.keys(baselineMap).forEach(code => {
        if (!parties[code]) {
          parties[code] = { code, seats: 0, declaredSeats: 0, leadingSeats: 0, color: partyColor(code) };
        }
      });
    }
    const standings = Object.values(parties).sort((a, b) => b.seats - a.seats || (baselineMap[b.code] || 0) - (baselineMap[a.code] || 0)), statesCount = new Set(races.map(row => Number(row.state_id)).filter(Boolean)).size;
    const projectedSeats = standings.reduce((sum, p) => sum + p.seats, 0);
    const majority = national && state.race.majority ? Math.floor(total / 2) + 1 : state.raceKey === 'assembly' && state.route.level === 'state' ? Math.floor(total / 2) + 1 : 0;
    const heading = state.race.overviewTitle || `${state.race.label} overview`;
    const unit = state.race.unit || 'seats';
    let totalGains = 0;
    let totalLosses = 0;
    const gainers = [];
    const losers = [];
    standings.forEach(p => {
      const base = baselineMap[p.code] !== undefined ? baselineMap[p.code] : 0;
      const diff = p.seats - base;
      if (diff > 0) {
        totalGains += diff;
        gainers.push(`${p.code} (+${diff})`);
      } else if (diff < 0) {
        totalLosses += Math.abs(diff);
        losers.push(`${p.code} (−${Math.abs(diff)})`);
      }
    });
    const gainSummary = gainers.length ? gainers.slice(0, 2).join(', ') : 'Pending flips';
    const lossSummary = losers.length ? losers.slice(0, 2).join(', ') : 'Pending flips';

    const leader = standings[0];
    const leaderMajorityAchieved = majority && leader && leader.seats >= majority;
    const leaderMargin = majority && leader ? Math.max(0, majority - leader.seats) : 0;
    const undeclared = Math.max(0, total - projectedSeats);
    const projectedDetail = totalDeclared > 0
      ? `${number(totalDeclared)} declared · ${number(totalLeading)} leading`
      : (projectedSeats > 0 ? `${number(totalLeading)} collation in progress` : (life.key === 'upcoming' ? 'Awaiting election day' : 'Awaiting returns'));

    const chamberFacts = isGovernor
      ? [
        ['Contests projected', `${number(projectedSeats)} <small>/ ${number(total)}</small>`, projectedDetail],
        ['Leading party', leader ? leader.code : 'Awaiting', leader ? `${number(leader.seats)} contest${leader.seats === 1 ? '' : 's'} won/leading` : 'Pending returns'],
        ['Contests undecided', number(undeclared), `${((undeclared / (total || 1)) * 100).toFixed(1)}% remaining`],
        ['State turnover', totalGains > 0 ? `+${number(totalGains)}` : '0', totalGains > 0 ? gainSummary : 'No shifts vs baseline']
      ]
      : [
        ['Seats projected', `${number(projectedSeats)} <small>/ ${number(total)}</small>`, projectedDetail],
        ['Majority needed', majority ? `${number(majority)}` : 'Plurality', majority ? (leaderMajorityAchieved ? `${leader.code} majority attained` : (leader ? `${leader.code} needs ${leaderMargin} more` : '50% + 1 threshold')) : 'Most seats declared'],
        ['Seats gained', totalGains > 0 ? `+${number(totalGains)}` : '0', totalGains > 0 ? gainSummary : 'No seat gains yet'],
        ['Seats lost', totalLosses > 0 ? `−${number(totalLosses)}` : '0', totalLosses > 0 ? lossSummary : 'No seat losses yet']
      ];

    const barSegments = [];
    standings.filter(p => p.seats > 0).forEach(p => {
      if (p.declaredSeats > 0) {
        const pct = total ? p.declaredSeats / total * 100 : 0;
        const label = pct >= 7 ? `${p.code} ${number(p.declaredSeats)}` : pct >= 4 ? number(p.declaredSeats) : '';
        const title = `${p.code}: ${number(p.declaredSeats)} ${unit} officially declared won`;
        barSegments.push(`<span class="bar-seg is-declared" style="width:${pct}%;background:${esc(p.color)}" title="${esc(title)}">${label ? `<b>${esc(label)}</b>` : ''}</span>`);
      }
      if (p.leadingSeats > 0) {
        const pct = total ? p.leadingSeats / total * 100 : 0;
        const isSole = p.declaredSeats === 0;
        const label = pct >= 8 ? `${p.code} ${number(p.leadingSeats)}${isSole ? '' : ' lead'}` : pct >= 4 ? number(p.leadingSeats) : '';
        const title = `${p.code}: ${number(p.leadingSeats)} ${unit} currently leading in collation`;
        barSegments.push(`<span class="bar-seg is-leading" style="width:${pct}%;background:${esc(p.color)}" title="${esc(title)}">${label ? `<b>${esc(label)}</b>` : ''}</span>`);
      }
    });
    const segments = barSegments.join('');
    const waitingPct = total ? undeclared / total * 100 : 100;
    const waitingLabel = life.key === 'upcoming' ? `Awaiting results · ${number(total)} ${esc(unit)}` : `Undecided (${number(undeclared)})`;
    const bar = `<div class="overview-seat-bar" aria-label="${esc(`${heading}: ${projectedSeats} of ${total} ${unit} projected`)}">${segments}${undeclared || !total ? `<span class="undecided" style="width:${waitingPct}%" title="${number(undeclared)} ${unit} undecided">${waitingPct >= 12 ? `<b>${esc(waitingLabel)}</b>` : ''}</span>` : ''}${majority && total ? `<i style="left:${majority / total * 100}%"><b>Majority</b></i>` : ''}</div>`;
    const progressLine = life.key === 'upcoming'
      ? `<div class="gov-status-line"><span class="status-dot awaiting"></span><span>Awaiting election day · All ${number(total)} ${esc(unit)} scheduled</span></div>`
      : `<div class="race-progress-summary" aria-label="Current result progress"><span class="complete"><i></i><b>${number(progress.complete)}</b> complete, awaiting declaration</span><span class="reporting"><i></i><b>${number(progress.reporting)}</b> results coming in</span><span class="awaiting"><i></i><b>${number(progress.awaiting)}</b> awaiting first result</span></div>`;
    const subtitle = life.key === 'upcoming'
      ? (national ? `Starting party balance of power and scheduled races across ${state.race.seat ? pluralNoun(state.race.seat.toLowerCase()) : 'races'}.` : `Scheduled ${state.race.seat ? pluralNoun(state.race.seat.toLowerCase()) : 'races'} across member states.`)
      : (isGovernor
        ? 'Live declaration returns and candidate leads across state government houses.'
        : 'Party balance of power from constituency declarations and active collation results.');
    const partyCards = standings.length ? `<div class="party-seat-list overview-party-list">${standings.map(p => {
      const pct = total ? p.seats / total * 100 : 0;
      const base = baselineMap[p.code];
      let diffBadge = '';
      if (national && (base !== undefined || p.seats > 0) && (projectedSeats > 0 || progress.complete > 0)) {
        const baseCount = base !== undefined ? base : 0;
        const diff = p.seats - baseCount;
        if (diff > 0) {
          diffBadge = `<span class="seat-diff gain" title="${p.code} gained +${diff} ${unit} vs 10th Assembly">▲ +${diff}</span>`;
        } else if (diff < 0) {
          diffBadge = `<span class="seat-diff loss" title="${p.code} lost ${Math.abs(diff)} ${unit} vs 10th Assembly">▼ −${Math.abs(diff)}</span>`;
        } else {
          diffBadge = `<span class="seat-diff hold" title="${p.code} held all seats vs 10th Assembly">±0</span>`;
        }
      }
      const baselineNote = base !== undefined && base > 0 && p.seats === 0 ? (life.key === 'upcoming' ? '' : ` (was ${base})`) : '';
      let statusDetail = '';
      if (p.seats > 0) {
        if (p.declaredSeats > 0 && p.leadingSeats > 0) {
          statusDetail = `${number(p.declaredSeats)} won · ${number(p.leadingSeats)} lead (${pct.toFixed(1)}%)`;
        } else if (p.declaredSeats > 0) {
          statusDetail = `${pct.toFixed(1)}% · declared`;
        } else {
          statusDetail = `${pct.toFixed(1)}% · leading`;
        }
      } else {
        statusDetail = base !== undefined && base > 0 ? (life.key === 'upcoming' ? `${number(base)} defending` : `0 seats${baselineNote}`) : '0 seats';
      }
      return `<div class="party-seat" style="--party:${esc(p.color)}">${partyLogoImg(p.code)}<span><strong>${esc(p.code)}</strong><small>${esc(partyName(p.code))}</small></span><span class="party-total"><span class="party-count-line"><b>${number(p.seats)}</b>${diffBadge}</span><em>${statusDetail}</em></span></div>`;
    }).join('')}</div>` : `<div class="overview-awaiting"><strong>${isGovernor ? 'No state contest declared yet' : 'No seats declared yet'}</strong><p>${isGovernor ? 'State totals will appear here as winners are declared.' : 'Party seat totals will appear here as constituencies are declared.'}</p></div>`;
    return `<section class="section-card multi-race-overview"><div class="section-head"><div><span class="kicker">${national ? 'NATIONAL OVERVIEW' : 'ZONE OVERVIEW'}</span><h2>${esc(heading)}</h2><p>${esc(subtitle)}</p></div></div><div class="overview-facts chamber-facts count-${chamberFacts.length}">${chamberFacts.map(item => `<div><small>${item[0]}</small><strong>${item[1]}</strong><span>${item[2]}</span></div>`).join('')}</div>${progressLine}${bar}${partyCards}</section>`;
  }

  function renderGovernorshipOverview(model) {
    const races = scopedFamilyRaces(), rows = scopedOverviewRows(model), total = races.length || 1;
    const progress = familyProgress(races), life = activeLifecycle();
    const national = state.route.level === 'overview';
    const baselineMap = state.baselines?.governor?.baseline_seats || {};
    const parties = {};
    let totalDeclared = 0, totalLeading = 0;

    races.forEach(race => {
      const bucket = raceStatusBucket(race);
      if (!['declared', 'complete', 'reporting'].includes(bucket)) return;
      const result = rows.find(row => Number(row.race_id) === Number(race.id)) || {};
      const code = race.winner_party || result.winner_party || result.leading_party || result.party;
      if (!code || String(code).includes('—')) return;
      const p = (parties[code] ||= { code, seats: 0, declaredSeats: 0, leadingSeats: 0, color: result.color_hex || result.party_color || partyColor(code) });
      p.seats++;
      if (bucket === 'declared') {
        p.declaredSeats++;
        totalDeclared++;
      } else {
        p.leadingSeats++;
        totalLeading++;
      }
    });

    const activeStandings = Object.values(parties).filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats);
    const projectedSeats = totalDeclared + totalLeading;
    const undeclared = Math.max(0, total - projectedSeats);
    const waitingPct = (undeclared / total) * 100;

    const decidedLabel = totalDeclared > 0
      ? (totalLeading > 0 ? `${number(totalDeclared)} won · ${number(totalLeading)} lead` : 'Decided')
      : (totalLeading > 0 ? 'Leading' : 'Decided');

    const metricsStrip = `<div class="gov-metrics-strip">
      <div class="gov-metric-chip">
        <span class="chip-num">${number(total)}</span>
        <span class="chip-label">${national ? 'Total States' : 'Zone States'}</span>
      </div>
      <div class="gov-metric-chip">
        <span class="chip-num">${number(projectedSeats)}</span>
        <span class="chip-label">${decidedLabel}</span>
      </div>
      <div class="gov-metric-chip">
        <span class="chip-num">${number(undeclared)}</span>
        <span class="chip-label">Awaiting</span>
      </div>
    </div>`;

    let barSegments = '';
    if (projectedSeats > 0) {
      activeStandings.forEach(p => {
        const pct = (p.seats / total) * 100;
        const label = pct >= 8 ? `${p.code} ${number(p.seats)}` : pct >= 4 ? number(p.seats) : '';
        const title = `${p.code}: ${number(p.seats)} states (${number(p.declaredSeats)} declared won, ${number(p.leadingSeats)} leading in collation)`;
        barSegments += `<span class="bar-seg" style="width:${pct}%;background:${esc(p.color)}" title="${esc(title)}">${label ? `<b>${esc(label)}</b>` : ''}</span>`;
      });
      if (undeclared > 0) {
        barSegments += `<span class="undecided" style="width:${waitingPct}%" title="${number(undeclared)} awaiting returns">${waitingPct >= 14 ? `<b>Awaiting (${number(undeclared)})</b>` : ''}</span>`;
      }
    } else {
      const barLabel = life.key === 'live'
        ? 'Voting in progress'
        : (life.key === 'upcoming'
          ? 'Scheduled contests'
          : (life.key === 'awaiting' ? 'Awaiting first returns' : 'Awaiting results'));
      barSegments = `<span class="undecided" style="width:100%" title="${esc(barLabel)}"><b>${esc(barLabel)}</b></span>`;
    }

    const bar = `<div class="overview-seat-bar gov-seat-bar" aria-label="Governorship progress">${barSegments}</div>`;

    let progressLine = '';
    if (undeclared === 0 && totalDeclared === total) {
      progressLine = `<div class="gov-status-line"><span class="status-dot complete"></span><span>All contests officially concluded and declared</span></div>`;
    } else if (projectedSeats > 0) {
      progressLine = `<div class="gov-status-line">
        <span class="status-metric"><i class="status-dot reporting"></i><b>${number(progress.reporting + progress.complete)}</b> in collation</span>
        <span class="status-sep">·</span>
        <span class="status-metric"><i class="status-dot complete"></i><b>${number(progress.declared)}</b> declared won</span>
        <span class="status-sep">·</span>
        <span class="status-metric"><i class="status-dot awaiting"></i><b>${number(progress.awaiting)}</b> awaiting returns</span>
      </div>`;
    } else if (life.key === 'upcoming') {
      progressLine = `<div class="gov-status-line"><span class="status-dot awaiting"></span><span>Awaiting election day</span></div>`;
    } else if (life.key === 'live') {
      progressLine = `<div class="gov-status-line"><span class="status-dot live"></span><span>Accreditation and voting active</span></div>`;
    } else if (life.key === 'awaiting') {
      progressLine = `<div class="gov-status-line"><span class="status-dot awaiting"></span><span>Polls closed</span></div>`;
    } else {
      progressLine = `<div class="gov-status-line"><span class="status-dot complete"></span><span>All contests officially concluded and declared</span></div>`;
    }

    let partyCards = '';
    if (activeStandings.length > 0) {
      partyCards = `<div class="party-seat-list overview-party-list gov-party-list">${activeStandings.map(p => {
        const base = baselineMap[p.code];
        let diffBadge = '';
        if (base !== undefined) {
          const diff = p.seats - base;
          if (diff > 0) {
            diffBadge = `<span class="seat-diff gain" title="${p.code} gained +${diff} vs baseline">▲ +${diff} gained</span>`;
          } else if (diff < 0) {
            diffBadge = `<span class="seat-diff loss" title="${p.code} lost ${Math.abs(diff)} vs baseline">▼ −${Math.abs(diff)} lost</span>`;
          } else {
            diffBadge = `<span class="seat-diff hold" title="${p.code} held vs baseline">±0 held</span>`;
          }
        }
        let statusDetail = '';
        if (p.declaredSeats > 0 && p.leadingSeats > 0) {
          statusDetail = `${number(p.leadingSeats)} in collation · ${number(p.declaredSeats)} declared`;
        } else if (p.declaredSeats > 0) {
          statusDetail = `${number(p.declaredSeats)} declared won`;
        } else {
          statusDetail = `${number(p.leadingSeats)} in collation`;
        }
        return `<div class="party-seat" style="--party:${esc(p.color)}">${partyLogoImg(p.code)}<span><strong>${esc(p.code)}</strong><small>${esc(partyName(p.code))}</small></span><span class="party-total"><span class="party-count-line"><b>${number(p.seats)}</b><small class="party-seat-unit">${p.seats === 1 ? 'state' : 'states'}</small>${diffBadge}</span><em>${statusDetail}</em></span></div>`;
      }).join('')}</div>`;
    } else if (life.key === 'upcoming' || Object.keys(baselineMap).length > 0) {
      const baselineParties = Object.entries(baselineMap).filter(([_, count]) => count >= 0).sort((a, b) => b[1] - a[1]);
      partyCards = `<div class="party-seat-list overview-party-list gov-party-list">${baselineParties.map(([code, count]) => {
        const color = partyColor(code);
        return `<div class="party-seat" style="--party:${esc(color)}">${partyLogoImg(code)}<span><strong>${esc(code)}</strong><small>${esc(partyName(code))}</small></span><span class="party-total"><span class="party-count-line"><b>0</b><small class="party-seat-unit">states</small></span><em>${number(count)} defending</em></span></div>`;
      }).join('')}</div>`;
    } else {
      partyCards = `<div class="overview-awaiting"><strong>Awaiting first returns</strong><p>Party standings and leads will populate as collation centres publish results.</p></div>`;
    }

    return `<section class="section-card multi-race-overview gov-overview">
      <div class="section-head">
        <div>
          <span class="kicker">${national ? 'NATIONAL OVERVIEW' : 'ZONE OVERVIEW'}</span>
          <h2>Governorship</h2>
          <p>State government houses decided in the 2027 General Elections.</p>
        </div>
      </div>
      ${metricsStrip}
      ${bar}
      ${progressLine}
      ${partyCards}
    </section>`;
  }

  function renderOverviewCard(model, stats) {
    return state.raceKey === 'governor' ? renderGovernorshipOverview(model) : renderMultiRaceOverview(model, stats);
  }
  function renderThreshold(model) {
    const target = 25, visible = 6, remaining = Math.max(0, model.candidates.length - visible), resultsStarted = model.candidates.some(c => c.votes > 0);
    const cards = model.candidates.map((c, i) => {
      const states = Number(c.states25 || 0), progress = Math.min(100, states / target * 100), qualified = states >= target;
      const status = resultsStarted ? (qualified ? 'Qualified' : `${Math.round(progress)}% of target`) : 'Awaiting state spread';
      return `<article class="threshold-card" style="--party:${esc(c.color)}" ${i >= visible ? 'data-extra-threshold hidden' : ''}><div class="threshold-candidate"><span class="threshold-avatar">${c.photo ? `<img src="${esc(c.photo)}" alt="" loading="lazy" onerror="this.remove()">` : esc(c.name.slice(0, 1))}</span><span class="threshold-candidate-copy"><strong>${esc(c.name)}</strong><span>${partyBadgeHtml(c.party, c.logo || partyLogo(c.party), c.color, true)}<small>${number(c.votes)} votes (${c.pct.toFixed(1)}%)</small></span></span></div><div class="threshold-score"><strong>${states} <small>/ ${target} states</small></strong><span class="${qualified ? 'qualified' : ''}">${qualified ? '✓ ' : ''}${esc(status)}</span></div><div class="threshold-track"><i style="width:${progress}%"></i></div></article>`;
    }).join('');
    return `<section class="section-card threshold-section"><div class="threshold-heading"><div><h2>Constitutional 25% Spread Analysis</h2><p>Section 134(2)(b) of the 1999 Constitution: a winner must secure at least 25% of valid votes in two-thirds of all 36 states and the FCT—at least 25 jurisdictions.</p></div><div class="threshold-badges"><span>${target} to qualify</span><span>${number(model.candidates.length)} candidates</span></div></div><div class="threshold-list">${cards}</div>${remaining ? `<button class="candidate-expand-btn" type="button" data-toggle-threshold aria-expanded="false"><span>Show all ${model.candidates.length} candidates</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>` : ''}</section>`;
  }

  function renderNationalStateExplorer(model) {
    const chamber = ['senate', 'hor'].includes(state.raceKey);
    const seatNoun = state.race?.seat || (state.raceKey === 'senate' ? 'Senatorial District' : 'Federal Constituency');
    const pluralSeat = seatNoun.endsWith('y') ? `${seatNoun.slice(0, -1)}ies` : `${seatNoun}s`;
    const heading = chamber ? `Open any state's ${pluralSeat.toLowerCase()}` : 'Open any state result';
    const blurb = chamber
      ? `Each state is shaded by the party leading its ${seatNoun.toLowerCase()} seats. Select a state for a summary, or continue through a geopolitical zone.`
      : 'Select a state to inspect it, or continue through a geopolitical zone.';
    const legend = chamber
      ? `<div class="national-map-legend"><span><i class="swatch lead" aria-hidden="true"></i>Party leading the state's seats</span><span><i class="swatch no-lead" aria-hidden="true"></i>No clear lead</span><span><i class="swatch awaiting" aria-hidden="true"></i>Awaiting results</span></div>`
      : '';
    return `<section class="section-card explorer-card national-map-card"><div class="section-head"><div><span class="kicker">EXPLORE NIGERIA</span><h2>${esc(heading)}</h2><p>${esc(blurb)}</p></div></div><div class="national-zone-links">${model.children.map(c => `<button type="button" data-child="zone" data-id="${esc(c.id)}" data-name="${esc(c.name)}"><span class="zone-name">${esc(c.name)}</span><small>${esc(c.meta || '')}</small><span class="child-card-end">${leadingBadgeHtml(c)}<b aria-hidden="true">›</b></span></button>`).join('')}</div><div class="national-map-wrap"><div class="national-map-instruction">Select a state to see its result summary</div><div class="national-map-canvas"><div class="skeleton"></div></div>${legend}<div class="map-selection national-map-selection" hidden></div></div></section>`;
  }

  function renderExplorer(model) { if (model.kind === 'pu') return renderEvidence(model); const mapEligible = ['state', 'district'].includes(state.route.level) && model.lgas?.length, registry = model.kind === 'multi-overview', locked = model.locked, searchLabel = registry && state.raceKey === 'governor' ? 'Search states' : `Find ${childNoun()}`; return `<section class="section-card explorer-card ${registry ? 'multi-directory' : ''}"><div class="section-head"><div><span class="kicker">EXPLORE</span><h2>${esc(model.childTitle || 'Next place')}</h2><p>${esc(model.childHint || 'Choose where to go next')}</p></div>${model.children?.length ? `<div class="explorer-tools">${mapEligible ? `<div class="view-toggle"><button class="${state.mapView === 'map' ? 'active' : ''}" data-view="map" type="button">Map</button><button class="${state.mapView === 'list' ? 'active' : ''}" data-view="list" type="button">List</button></div>` : ''}<input class="mini-search" data-child-search type="search" placeholder="${esc(searchLabel)}" aria-label="${esc(searchLabel)}"></div>` : ''}</div>${locked ? renderAccess() : mapEligible && state.mapView === 'map' ? renderMap(model.lgas) : renderChildren(model.children)}</section>`; }
  function childNoun() { return state.route.level === 'lga' ? 'a Ward' : state.route.level === 'ward' ? 'a Polling Unit' : state.route.level === 'state' && state.race.seat ? state.race.seat : 'a place'; }
  function renderChildren(children) { if (!children?.length) return `<div class="empty"><strong>Nothing published here yet</strong>Check again when more information is available.</div>`; const cls = state.route.level === 'lga' ? 'ward-list' : state.route.level === 'ward' ? 'pu-list' : 'child-grid'; if (cls !== 'child-grid') return `<div class="${cls}">${children.map(c => `<button class="${c.kind === 'ward' ? 'ward-card' : 'pu-card'} status-${esc(c.statusKey || 'neutral')}" type="button" data-child="${esc(c.kind)}" data-id="${esc(c.id)}" data-name="${esc(c.name)}" data-code="${esc(c.code || '')}"><span><strong>${c.code ? `<span class="place-code">${esc(c.code)}</span> ` : ''}${esc(c.name)}</strong><small><i class="result-dot"></i>${esc(c.meta || '')}</small></span><span class="child-card-end">${leadingBadgeHtml(c)}<span class="arrow" aria-hidden="true">›</span></span></button>`).join('')}</div>`; return `<div class="child-grid">${children.map(c => `<button class="child-card ${c.badge ? 'has-badge' : ''} status-${esc(c.statusKey || 'neutral')}" type="button" data-child="${esc(c.kind)}" data-id="${esc(c.id)}" data-name="${esc(c.name)}" data-code="${esc(c.code || '')}" data-race-id="${esc(c.raceId || '')}"><span class="child-card-copy"><strong>${esc(c.name)}</strong><small><i class="result-dot"></i>${esc(c.meta || 'Open results')}</small></span><span class="child-card-end">${c.party ? leadingBadgeHtml(c) : c.badge ? `<span class="child-badge">${esc(c.badge)}</span>` : ''}<span class="arrow" aria-hidden="true">›</span></span></button>`).join('')}</div>`; }

  function renderMap(lgas) { return `<div class="map-wrap"><div class="map-instruction" id="mapInstruction">Tap an LGA to see its reporting status</div><div id="lgaMap"><div class="skeleton"></div></div><div class="map-selection" id="mapSelection" hidden></div></div>`; }
  async function hydrateMap(lgas) { const box = $('lgaMap'); if (!box) return; try { const geo = await json('/assets/json/nigeria_lgas.geojson'), st = stateById(state.route.stateId || state.route.id) || stateByCode(state.route.code) || {}, canonicalState = value => { const key = normalizeGeoKey(value); return key === 'abuja' ? 'fctabuja' : key; }, wanted = canonicalState(st.name), allowed = new Set(lgas.map(x => normalizeGeoKey(x.lga_name))), stateWide = ['president', 'governor'].includes(state.raceKey), features = (geo.features || []).filter(f => { const p = f.properties || {}, sm = [p.NAME_1, p.STATE, p.state, p.name_1].filter(Boolean).some(v => canonicalState(v) === wanted), ln = normalizeGeoKey(p.LGA || p.NAME_2 || p.VARNAME_2 || p.name); return sm && (stateWide || !allowed.size || allowed.has(ln)); }); if (!features.length) throw new Error(); box.innerHTML = nativeMap(features, lgas); } catch (_) { state.mapView = 'list'; localStorage.setItem('neis:map-view', 'list'); const card = document.querySelector('.explorer-card'); if (card) { card.querySelector('.section-head p').textContent = 'The map could not be loaded. Choose an LGA from the list.'; card.querySelector('.map-wrap').outerHTML = renderChildren(lgas.map(lgaChild)); card.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === 'list')); bindChildButtons(); } } }
  async function hydrateNationalMap(model, root = document) {
    const box = root.querySelector('.national-map-canvas'); if (!box) return;
    const raceLabel = state.raceKey === 'senate' ? 'Senate' : state.raceKey === 'hor' ? 'House of Representatives' : 'Presidential';
    try {
      const geo = await json('/assets/json/nigeria_states.geojson'), coverage = Array.isArray(model.raw?.state_coverage) ? model.raw.state_coverage : [], results = Array.isArray(model.nationalResults) && model.nationalResults.length ? model.nationalResults : (Array.isArray(model.raw?.state_results) ? model.raw.state_results : []);
      box.innerHTML = nativeNationalMap(geo.features || [], coverage, results, raceLabel);
      box.querySelectorAll('[data-map-state]').forEach(shape => {
        const choose = () => selectNationalState(decodeURIComponent(shape.dataset.mapState), Number(shape.dataset.stateId || 0), model, box.closest('.national-map-wrap'));
        shape.addEventListener('click', choose); shape.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); } });
      });
    } catch (_) {
      box.innerHTML = '<div class="national-map-unavailable">State map unavailable. Use the geopolitical zones below.</div>';
    }
  }

  function nativeNationalMap(features, coverage, results, raceLabel) {
    const label = raceLabel || 'Presidential';
    const coords = []; features.forEach(feature => walkCoords(feature.geometry?.coordinates, coords));
    const xs = coords.map(point => point[0]), ys = coords.map(point => point[1]), minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys), width = 760, height = 580, pad = 12;
    const project = point => [pad + (point[0] - minX) / (maxX - minX || 1) * (width - pad * 2), height - pad - (point[1] - minY) / (maxY - minY || 1) * (height - pad * 2)];
    const coverageByName = new Map(coverage.map(row => [normalizeGeoKey(row.state_name), row])), resultByName = new Map(results.map(row => [normalizeGeoKey(row.state_name), row])), resultById = new Map(results.filter(row => Number(row.state_id)).map(row => [Number(row.state_id), row]));
    const labels = [];
    const shapes = features.flatMap((feature, index) => {
      const props = feature.properties || {}, name = props.STATE || props.NAME_1 || props.state || props.name || `State ${index + 1}`, st = stateByCode(props.CODE) || stateByName(name), coverageRow = coverageByName.get(normalizeGeoKey(name)) || {}, result = resultByName.get(normalizeGeoKey(name)) || (st?.id ? resultById.get(Number(st.id)) : null) || {}, groups = feature.geometry?.type === 'Polygon' ? [feature.geometry.coordinates] : (feature.geometry?.coordinates || []), color = result.party_color || result.color_hex || (result.leading_party ? partyColor(result.leading_party) : '#88a99a'), safe = encodeURIComponent(st?.name || name), stateId = Number(result.state_id || coverageRow.state_id || st?.id || 0);
      const mapStatus = result.map_status || (result.leading_party ? 'leader' : 'awaiting');
      const noLead = mapStatus === 'tie', shapeClass = `national-state-shape${noLead ? ' no-lead' : ''}${mapStatus === 'awaiting' ? ' is-awaiting' : ''}`;
      let detail;
      if (result.map_status) {
        if (mapStatus === 'leader') detail = `${result.leading_party} leading · ${number(result.top_party_seats)} of ${number(result.seats_total)} seats`;
        else if (mapStatus === 'tie') detail = `No clear lead · ${number(result.seats_decided)} of ${number(result.seats_total)} seats decided`;
        else detail = `Awaiting results · ${number(result.seats_total)} seats`;
      } else if (result.leading_party) {
        detail = `${result.leading_party} leading · ${Number(result.reporting_pct || 0).toFixed(1)}% reporting`;
      } else {
        detail = `${number(coverageRow.registered_voters)} registered voters`;
      }
      return groups.map((group, groupIndex) => {
        const ring = group[0] || [], points = ring.map(project); if (!points.length) return '';
        if (groupIndex === 0) { const cx = points.reduce((sum, point) => sum + point[0], 0) / points.length, cy = points.reduce((sum, point) => sum + point[1], 0) / points.length, labelText = st?.name || name, sizeClass = labelText.length > 11 ? ' is-long' : labelText.length > 8 ? ' is-medium' : ''; labels.push(`<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" class="national-state-label${sizeClass}" text-anchor="middle" dominant-baseline="middle" vector-effect="non-scaling-stroke" data-map-state-label="${safe}">${esc(labelText)}</text>`); }
        return `<polygon tabindex="0" role="button" aria-label="Open ${esc(st?.name || name)} ${esc(label)} result" class="${shapeClass}" data-map-state="${safe}" data-state-id="${stateId}" points="${points.map(point => point.join(',')).join(' ')}" style="--state-fill:${esc(color)}"><title>${esc(st?.name || name)} · ${esc(detail)}</title></polygon>`;
      });
    }).join('');
    const defs = `<defs><pattern id="neis-no-lead" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#d6ded9"/><line x1="0" y1="0" x2="0" y2="8" stroke="#9db0a6" stroke-width="3.5"/></pattern></defs>`;
    return `<svg class="national-state-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="Nigeria map. Select a state to open its ${esc(label)} result">${defs}<g>${shapes}</g><g aria-hidden="true">${labels.join('')}</g></svg>`;
  }

  function zoneForState(name) { return ZONES.find(zone => (zone.states || []).some(item => normalize(item) === normalize(name))); }
  function mapChip(label, valueHtml, valueClass) { return `<span><small>${esc(label)}</small><strong${valueClass ? ` class="${esc(valueClass)}"` : ''}>${valueHtml}</strong></span>`; }
  function buildMapSelectionCard({ name, eyebrow, chips, note, detailLabel }) {
    return `<button class="map-selection-close" type="button" aria-label="Close ${esc(name)} summary">×</button>`
      + `<div class="map-selection-head"><span class="map-selection-pin" aria-hidden="true">⌖</span><span><small>${esc(eyebrow)}</small><strong>${esc(name)}</strong></span></div>`
      + `<div class="map-selection-stats${chips.length > 2 ? ' is-quad' : ''}">${chips.join('')}</div>`
      + (note ? `<p>${note}</p>` : '')
      + `<button class="primary-btn map-detail-btn" type="button">${detailLabel} <span aria-hidden="true">→</span></button>`;
  }
  function selectNationalState(name, stateId, model, mapRoot) {
    if (!mapRoot) return;
    const key = normalizeGeoKey(name);
    mapRoot.querySelectorAll('[data-map-state]').forEach(shape => shape.classList.toggle('is-selected', normalizeGeoKey(decodeURIComponent(shape.dataset.mapState)) === key));
    mapRoot.querySelectorAll('[data-map-state-label]').forEach(label => label.classList.toggle('is-selected', normalizeGeoKey(decodeURIComponent(label.dataset.mapStateLabel)) === key));
    const box = mapRoot.querySelector('.national-map-selection'), instruction = mapRoot.querySelector('.national-map-instruction');
    if (!box) return;
    const chamber = ['senate', 'hor'].includes(state.raceKey);
    let card, onDetail;
    if (chamber) {
      const r = (model.nationalResults || []).find(row => Number(row.state_id) === Number(stateId) || normalizeGeoKey(row.state_name) === key) || {};
      const unit = state.race.unit || 'seats', seatNoun = state.race.seat || (state.raceKey === 'senate' ? 'Senatorial District' : 'Federal Constituency');
      const pluralSeat = seatNoun.endsWith('y') ? seatNoun.slice(0, -1) + 'ies' : seatNoun + 's';
      const status = r.map_status || 'awaiting';
      const leadVal = r.leading_party ? partyBadgeHtml(r.leading_party, null, r.party_color, true) : (status === 'tie' ? 'No clear lead' : 'Awaiting');
      const note = status === 'leader'
        ? `${esc(r.leading_party)} leads ${number(r.top_party_seats)} of ${number(r.seats_total)} ${esc(unit)} in ${esc(name)}.`
        : status === 'tie'
          ? `No party holds a clear lead across ${esc(name)}'s ${number(r.seats_total)} ${esc(unit)}.`
          : `No ${esc(unit)} reported yet in ${esc(name)}.`;
      card = buildMapSelectionCard({
        name,
        eyebrow: 'STATE PULSE',
        chips: [
          mapChip('LEADING', leadVal, 'map-party'),
          mapChip('SEATS LEADING', `${Number(r.reporting_pct || 0)}%`),
          mapChip('DECIDED', `${number(r.seats_decided || 0)} / ${number(r.seats_total || 0)}`),
          mapChip('LEADER SEATS', Number(r.top_party_seats) > 0 ? number(r.top_party_seats) : '—')
        ],
        note,
        detailLabel: `View ${pluralSeat.toLowerCase()}`
      });
      onDetail = () => openNationalState(name, 0, Number(stateId || r.state_id || 0));
    } else {
      const coverage = (model.raw?.state_coverage || []).find(row => Number(row.state_id) === Number(stateId) || normalizeGeoKey(row.state_name) === key) || {}, result = (model.raw?.state_results || []).find(row => Number(row.state_id) === Number(stateId) || normalizeGeoKey(row.state_name) === key) || {}, party = String(result.leading_party || '').toUpperCase(), reported = Number(result.pus_reported || 0), total = Number(result.pus_total || coverage.pus_total || 0), pct = total ? reported / total * 100 : Number(result.reporting_pct || 0);
      card = buildMapSelectionCard({
        name,
        eyebrow: 'STATE PULSE',
        chips: [
          mapChip('LEADING', party ? partyBadgeHtml(party, null, result.party_color, true) : 'Awaiting', 'map-party'),
          mapChip('REPORTING', `${pct.toFixed(pct % 1 ? 1 : 0)}%`)
        ],
        note: total ? `${number(reported)} of ${number(total)} PUs reporting` : `${number(coverage.registered_voters)} registered voters`,
        detailLabel: 'View full state details'
      });
      onDetail = () => openNationalState(name, model.raceId, Number(stateId || coverage.state_id || 0));
    }
    box.hidden = false;
    box.innerHTML = card;
    if (instruction) instruction.hidden = true;
    box.querySelector('.map-detail-btn').onclick = onDetail;
    box.querySelector('.map-selection-close').onclick = () => { box.hidden = true; mapRoot.querySelectorAll('[data-map-state].is-selected, [data-map-state-label].is-selected').forEach(node => node.classList.remove('is-selected')); if (instruction) instruction.hidden = false; };
    requestAnimationFrame(() => revealMapSelection(box));
  }
  function openNationalState(name, raceId, stateId = 0) {
    const known = stateByName(name) || {}, st = { ...known, id: Number(stateId || known.id || 0), name: known.name || name }; if (!st.id) return;
    const zone = zoneForState(st.name), national = { ...state.route };
    state.history.push(national);
    if (zone) { state.route = { level: 'zone', zoneCode: zone.code, name: zone.name }; updateUrl(true); state.history.push({ ...state.route }); }
    state.route = { level: 'state', id: Number(st.id), stateId: Number(st.id), code: st.code, zoneCode: zone?.code || '', name: st.name, raceId: Number(raceId || 0) };
    state.mobilePane = 'results'; state.routeScroll = 'preserve'; state.workspaceDepth += zone ? 2 : 1; updateUrl(true); showDrillLoading(`Opening ${st.name}`); render();
  }
  function nativeMap(features, rows) {
    const coords = []; features.forEach(f => walkCoords(f.geometry?.coordinates, coords));
    const xs = coords.map(p => p[0]), ys = coords.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = 1000, h = 700, padX = 18, padBottom = 18, padTop = 46;
    const project = p => [
      padX + (p[0] - minX) / (maxX - minX || 1) * (w - padX * 2),
      h - padBottom - (p[1] - minY) / (maxY - minY || 1) * (h - padTop - padBottom)
    ];
    const byName = new Map(rows.map(r => [normalizeGeoKey(r.lga_name), r]));
    let labels = [];
    const shapes = features.flatMap((f, index) => {
      const prop = f.properties || {}, name = prop.LGA || prop.NAME_2 || prop.VARNAME_2 || prop.name || `LGA ${index + 1}`, row = byName.get(normalizeGeoKey(name)) || {}, groups = f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : (f.geometry?.coordinates || []), color = row.party_color || row.color_hex || (row.leading_party ? partyColor(row.leading_party) : '#789587');
      return groups.map(group => {
        const ring = group[0] || [], points = ring.map(project), cx = points.reduce((s, p) => s + p[0], 0) / (points.length || 1), cy = points.reduce((s, p) => s + p[1], 0) / (points.length || 1), safe = encodeURIComponent(row.lga_name || name), label = row.lga_name || name, sizeClass = label.length > 14 ? ' is-long' : label.length > 10 ? ' is-medium' : '';
        labels.push(`<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" class="map-label${sizeClass}" text-anchor="middle" dominant-baseline="middle" vector-effect="non-scaling-stroke">${esc(label)}</text>`);
        return `<polygon tabindex="0" role="button" aria-label="${esc(row.lga_name || name)} LGA" class="map-shape" data-map-lga="${safe}" points="${points.map(p => p.join(',')).join(' ')}" fill="${color}" fill-opacity="${row.leading_party ? .75 : .38}" stroke="${color}" stroke-width="1.5"><title>${esc(row.lga_name || name)} · ${number(row.pus_reported)} of ${number(row.pus_total)} PUs reporting</title></polygon>`;
      });
    }).join('');
    return `<svg class="lga-map" viewBox="0 0 ${w} ${h}" role="img" aria-label="Interactive LGA map"><g>${shapes}</g><g>${labels.join('')}</g></svg>`;
  }
  function walkCoords(value, out) { if (!Array.isArray(value)) return; if (typeof value[0] === 'number' && typeof value[1] === 'number') out.push(value); else value.forEach(x => walkCoords(x, out)); }

  function renderAccess() { return `<div class="access-card"><h3>Continue to Ward and Polling Unit results</h3><p>Use an active viewing pass to see detailed Ward and Polling Unit returns for this election.</p>${state.access?.assigned_pu_id ? `<button class="primary-btn" type="button" data-assigned-pu>View my assigned Polling Unit</button>` : `<button class="primary-btn" type="button" data-access>View access options</button>`}</div>`; }
  function formatDateOrTime(str) {
    if (!str) return '';
    try {
      const d = new Date(String(str).replace(' ', 'T'));
      return isNaN(d.getTime()) ? str : d.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }) + ' WAT';
    } catch (_) {
      return str;
    }
  }

  function renderEvidence(model) {
    const raw = model.raw || {};
    const ev = raw.evidence || {};
    const sources = Array.isArray(ev.sources) ? ev.sources : (Array.isArray(raw.sources) ? raw.sources : []);
    const audit = raw.audit || {};
    const recon = audit.reconciliation || {};
    const discList = Array.isArray(audit.discrepancies) ? audit.discrepancies : [];
    const openDiscs = discList.filter(d => (d.status || 'open') === 'open');
    const poName = ev.presiding_officer || null;
    const poLegibility = ev.po_legibility || 'clear';

    if (!state.selectedScanId || !sources.some(s => s.id === state.selectedScanId)) {
      state.selectedScanId = sources[0]?.id || '';
    }
    const currentScan = sources.find(s => s.id === state.selectedScanId) || sources[0] || null;
    state.scanZoom = state.scanZoom || 1;
    state.scanRotation = state.scanRotation || 0;

    const tStatus = audit.triangulation_status || 'none';
    const confPct = Math.round((audit.confidence_score || 0.7) * 100);
    const civicCount = audit.civic_agents_reported ?? audit.platform_agents_reported ?? 0;
    const partyCount = audit.party_agents_reported ?? 0;
    const totalSources = audit.total_sources_reporting ?? (sources.length);
    const comparisonAvailable = audit.comparison_available ?? (totalSources >= 2);

    const isConcluded = activeLifecycle().key === 'concluded';
    const isUpcoming = activeLifecycle().key === 'upcoming';
    const assignedAgents = Array.isArray(raw.assigned_agents) ? raw.assigned_agents : [];
    const assignedCount = assignedAgents.length;
    const backupAgents = Array.isArray(raw.backup_agents) ? raw.backup_agents : [];
    const civicAgentNoun = assignedCount === 1 ? 'NEIS Civic Agent' : 'NEIS Civic Agents';

    let statusPill = '';
    if (tStatus === 'triple_corroborated' || tStatus === 'dual_corroborated') {
      statusPill = `<span class="status-badge declared"><i></i>${civicCount} of 3 NEIS Civic Agents Corroborated (${confPct}% Confidence)</span>`;
    } else if (tStatus === 'single_reported') {
      statusPill = `<span class="status-badge info"><i></i>1 NEIS Civic Agent Reported (${confPct}% Confidence)</span>`;
    } else if (tStatus === 'subscriber_only') {
      statusPill = `<span class="status-badge upcoming"><i></i>Political Party Result Sheet (${confPct}% Confidence)</span>`;
    } else if (tStatus === 'irev_only') {
      statusPill = `<span class="status-badge"><i></i>Official INEC Result Sheet Only (${confPct}% Confidence)</span>`;
    } else if (tStatus.includes('disputed') || openDiscs.length > 0) {
      statusPill = `<span class="status-badge failed"><i></i>Discrepancy Flagged (${openDiscs.length} Open)</span>`;
    } else if (totalSources === 0) {
      statusPill = `<span class="status-badge awaiting"><i></i>Awaiting Result Sheet</span>`;
    }

    let evidenceSubtitle = '';
    if (civicCount >= 1 && partyCount >= 1) {
      evidenceSubtitle = 'Form EC8A result sheet corroborated across NEIS Civic Agents and political party observers.';
    } else if (civicCount >= 1) {
      evidenceSubtitle = assignedCount === 1
        ? '1 assigned NEIS Civic Agent reported on the ground with Form EC8A evidence.'
        : `${civicCount} of 3 NEIS Civic Agents reported on the ground with Form EC8A evidence.`;
    } else if (partyCount >= 1) {
      evidenceSubtitle = isConcluded
        ? 'Form EC8A filed by political party polling agent. No NEIS Civic Agent was deployed.'
        : 'Form EC8A filed by political party polling agent. Awaiting NEIS Civic Agent corroboration.';
    } else {
      evidenceSubtitle = isConcluded
        ? 'Official INEC Form EC8A upload. Polling unit audited via certified official result sheet.'
        : 'Official INEC Form EC8A upload. Awaiting NEIS Civic Agent result sheets.';
    }

    function formatAgentName(name, fallback = 'NEIS Civic Agent') {
      if (!name) return fallback;
      return String(name).trim().toLowerCase().replace(/(^|\s+|-)([a-z])/g, (_, b, c) => b + c.toUpperCase());
    }

    function getAgentInitials(name, fallback = 'CA') {
      if (!name) return fallback;
      const parts = String(name).trim().split(/\s+/).filter(Boolean);
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    const cleanPoName = poName ? formatAgentName(poName) : 'INEC Presiding Officer';
    const poInitials = poName ? getAgentInitials(poName, 'PO') : 'PO';

    state.expandedCards = state.expandedCards || {};
    state.cardZoom = state.cardZoom || {};
    state.cardRotation = state.cardRotation || {};

    // Smart Auto-Open (Option 1): Only auto-open if exactly 1 document exists on file.
    // If multiple documents exist (or 0), keep all cards collapsed on initial load.
    const currentPuScopeId = raw.polling_unit?.id || model.id || state.route.id || 'default';
    if (state.lastExpandedPuId !== currentPuScopeId) {
      state.lastExpandedPuId = currentPuScopeId;
      state.expandedCards = sources.length === 1 ? { [sources[0].id]: true } : {};
    }

    function renderViewerBox(scan, canvasId, zoom = 1, rotation = 0) {
      const resolvedScanUrl = String(scan.image_url).replace(/^https?:\/\/127\.0\.0\.1:8089/, '');
      return `
        <div class="evidence-viewer-box" data-viewer-id="${esc(canvasId)}">
          <div class="viewer-toolbar">
            <div class="viewer-tools">
              <button type="button" class="back-btn" data-viewer-action="zoom-out" data-canvas-id="${esc(canvasId)}" title="Zoom out" aria-label="Zoom out">−</button>
              <span class="zoom-indicator" data-zoom-val="${esc(canvasId)}">${Math.round(zoom * 100)}%</span>
              <button type="button" class="back-btn" data-viewer-action="zoom-in" data-canvas-id="${esc(canvasId)}" title="Zoom in" aria-label="Zoom in">+</button>
              <button type="button" class="back-btn" data-viewer-action="rotate-left" data-canvas-id="${esc(canvasId)}" title="Rotate counter-clockwise" aria-label="Rotate counter-clockwise">↺</button>
              <button type="button" class="back-btn" data-viewer-action="rotate-right" data-canvas-id="${esc(canvasId)}" title="Rotate clockwise" aria-label="Rotate clockwise">↻</button>
              <button type="button" class="back-btn" data-viewer-action="reset" data-canvas-id="${esc(canvasId)}" title="Reset view" aria-label="Reset view">⟲</button>
              <a href="${esc(resolvedScanUrl)}" target="_blank" rel="noopener" class="back-btn" title="Open full scan in new tab" aria-label="Open full scan in new tab">↗</a>
            </div>
          </div>
          <div class="viewer-canvas-wrap">
            <div class="viewer-canvas" id="${esc(canvasId)}" style="transform: scale(${zoom}) rotate(${rotation}deg);">
              <img src="${esc(resolvedScanUrl)}" alt="Form EC8A Result Sheet" loading="lazy">
            </div>
          </div>
          <div class="viewer-footer-info">
            <div class="footer-provenance">
              ${scan.submitted_at ? `<span><b>Uploaded:</b> ${esc(formatDateOrTime(scan.submitted_at))}</span>` : ''}
              ${scan.gps_anchored ? `<span class="geo-tag">✓ GPS Geo-anchored ${scan.gps_accuracy_m ? `(±${Math.round(scan.gps_accuracy_m)}m)` : ''}</span>` : ''}
            </div>
            <div class="footer-actions">
              <a href="${esc(resolvedScanUrl)}" target="_blank" rel="noopener" class="text-btn">Download certified scan ↗</a>
            </div>
          </div>
        </div>
      `;
    }

    const irevPendingInfo = ({
      upcoming: {
        headline: 'Pending official IReV upload',
        subtext: 'Digitized automatically once published by INEC.'
      },
      awaiting: {
        headline: 'Pending official IReV upload',
        subtext: 'Digitized automatically once published by INEC.'
      },
      live: {
        headline: 'Voting in progress',
        subtext: 'Form EC8A will be digitized upon publication on IReV.'
      },
      collation: {
        headline: 'Collation in progress',
        subtext: 'Tracking INEC IReV. Will be digitized upon publication.'
      },
      concluded: {
        headline: 'Not on file in NEIS archive',
        subtext: 'No certified Form EC8A digitized for this polling unit.'
      }
    })[activeLifecycle().key] || {
      headline: 'Pending official IReV upload',
      subtext: 'Digitized automatically once published by INEC.'
    };

    const irevScan = sources.find(s => s.type === 'irev') || null;
    const isIrevExpanded = irevScan ? !!state.expandedCards[irevScan.id] : false;

    let poStatusSub = 'Statutory polling station lead';
    let poBadgeLabel = 'Awaiting';
    let poBadgeClass = 'awaiting';

    if (irevScan) {
      poBadgeLabel = (poLegibility === 'unreadable_or_missing') ? 'Omitted' : 'Attested';
      poBadgeClass = (poLegibility === 'unreadable_or_missing') ? 'awaiting' : 'declared';
      poStatusSub = (poLegibility === 'unreadable_or_missing') ? 'Section D signature unreadable on sheet' : 'Form EC8A Certified & Stamped';
    } else if (isConcluded) {
      poStatusSub = 'Statutory polling station lead';
      poBadgeLabel = 'Not on file';
      poBadgeClass = '';
    } else {
      poStatusSub = 'Statutory polling station lead';
      poBadgeLabel = 'Awaiting';
      poBadgeClass = 'awaiting';
    }

    const irevCardHtml = `
      <article class="ec8a-agent-card ${irevScan ? 'is-submitted' : 'is-pending'}">
        <div class="ec8a-card-kicker-strip">
          <small class="kicker">OFFICIAL INEC FORM EC8A · IREV</small>
        </div>
        <div class="ec8a-agent-header">
          <div class="ec8a-agent-profile">
            <div class="ec8a-agent-avatar neutral">${esc(poInitials)}</div>
            <div class="ec8a-agent-headline">
              <div class="ec8a-agent-name-row">
                <strong>${esc(cleanPoName)}</strong>
                ${(irevScan || poName) ? '<span class="ec8a-verified-mark" title="INEC Certified Attestation">✓</span>' : ''}
              </div>
              <div class="ec8a-agent-sub">
                <span>${esc(poStatusSub)}</span>
              </div>
            </div>
          </div>
          <span class="status-badge ${poBadgeClass}"><i></i>${esc(poBadgeLabel)}</span>
        </div>
        <div class="ec8a-agent-content">
          ${irevScan ? `
            <div class="ec8a-submission-status-bar">
              <div class="ec8a-agent-status-msg">
                <small class="kicker">OFFICIAL PUBLICATION STATUS</small>
                <strong>Certified Form EC8A Uploaded</strong>
                <span>Official certified result sheet published and attested by presiding officer.</span>
              </div>
              <button type="button" class="ec8a-sheet-toggle ${isIrevExpanded ? 'is-open' : ''}" data-toggle-card="${esc(irevScan.id)}">
                <span class="toggle-icon">${isIrevExpanded ? '▴' : '▾'}</span>
                <span>${isIrevExpanded ? 'Hide Sheet' : 'View Result Sheet'}</span>
              </button>
            </div>
            ${isIrevExpanded ? `
              <div class="ec8a-card-sheet-viewer">
                ${renderViewerBox(irevScan, 'canvas_' + irevScan.id, state.cardZoom[irevScan.id] || 1, state.cardRotation[irevScan.id] || 0)}
              </div>
            ` : ''}
          ` : `
            <small class="kicker">OFFICIAL PUBLICATION STATUS</small>
            <div class="ec8a-agent-status-msg">
              <strong>${esc(irevPendingInfo.headline)}</strong>
              <span>${esc(irevPendingInfo.subtext)}</span>
            </div>
          `}
        </div>
      </article>
    `;

    const ec8aPendingMessage = ({
      upcoming: "Come back on election day to view this agent's result sheet submission.",
      awaiting: 'Election day has arrived — submissions will begin at the end of voting.',
      live: 'Voting in progress — civic agent submission will be uploaded shortly after poll close.',
      collation: 'Awaiting civic agent submission.',
      concluded: 'No submission recorded from this civic agent.'
    })[activeLifecycle().key] || 'Awaiting civic agent submission.';

    const civicCardsHtml = assignedAgents.map(a => {
      const agentScan = sources.find(s => (s.agent_code && s.agent_code === a.agent_code) || (s.agent_id && s.agent_id === a.agent_id) || ((s.type === 'civic' || s.type === 'platform') && s.agent_name === a.full_name)) || null;
      const isExpanded = agentScan ? !!state.expandedCards[agentScan.id] : false;
      const cleanName = formatAgentName(a.full_name);
      const initials = getAgentInitials(a.full_name);

      let badgeLabel = 'Awaiting';
      let badgeClass = 'awaiting';
      if (agentScan) {
        badgeLabel = agentScan.gps_anchored ? 'Verified · 📍 GPS' : 'Verified';
        badgeClass = 'declared';
      } else if (isConcluded) {
        badgeLabel = 'Not submitted';
        badgeClass = 'awaiting';
      } else if (isUpcoming) {
        badgeLabel = 'Assigned';
        badgeClass = 'assigned';
      }

      const statusMain = agentScan
        ? (agentScan.submitted_at ? `Result sheet uploaded ${formatDateOrTime(agentScan.submitted_at)}` : 'Result sheet received for this polling unit')
        : 'No result sheet submitted yet';
      const statusSub = agentScan
        ? 'Verified digital submission on file with GPS & time telemetry.'
        : ec8aPendingMessage;

      return `
        <article class="ec8a-agent-card ${agentScan ? 'is-submitted' : 'is-pending'}">
          <div class="ec8a-card-kicker-strip">
            <small class="kicker">NEIS CIVIC AGENT · FORM EC8A</small>
          </div>
          <div class="ec8a-agent-header">
            <div class="ec8a-agent-profile">
              <div class="ec8a-agent-avatar civic">${esc(initials)}</div>
              <div class="ec8a-agent-headline">
                <div class="ec8a-agent-name-row">
                  <strong>${esc(cleanName)}</strong>
                  <span class="ec8a-verified-mark" title="Accredited NEIS Civic Agent">✓</span>
                </div>
                <div class="ec8a-agent-sub">
                  <span>NEIS Civic Agent</span>
                  ${a.agent_code ? `<span class="ec8a-bullet">·</span><span class="ec8a-id-tag">ID: ${esc(a.agent_code)}</span>` : ''}
                </div>
              </div>
            </div>
            <span class="status-badge ${badgeClass}"><i></i>${esc(badgeLabel)}</span>
          </div>
          <div class="ec8a-agent-content">
            ${agentScan ? `
              <div class="ec8a-submission-status-bar">
                <div class="ec8a-agent-status-msg">
                  <small class="kicker">RESULT SUBMISSION STATUS</small>
                  <strong>${esc(statusMain)}</strong>
                  <span>${esc(statusSub)}</span>
                </div>
                <button type="button" class="ec8a-sheet-toggle ${isExpanded ? 'is-open' : ''}" data-toggle-card="${esc(agentScan.id)}">
                  <span class="toggle-icon">${isExpanded ? '▴' : '▾'}</span>
                  <span>${isExpanded ? 'Hide Sheet' : 'View Result Sheet'}</span>
                </button>
              </div>
              ${isExpanded ? `
                <div class="ec8a-card-sheet-viewer">
                  ${renderViewerBox(agentScan, 'canvas_' + agentScan.id, state.cardZoom[agentScan.id] || 1, state.cardRotation[agentScan.id] || 0)}
                </div>
              ` : ''}
            ` : `
              <small class="kicker">RESULT SUBMISSION STATUS</small>
              <div class="ec8a-agent-status-msg">
                <strong>${esc(statusMain)}</strong>
                <span>${esc(statusSub)}</span>
              </div>
            `}
          </div>
        </article>
      `;
    }).join('');

    const assignedAgentCodes = new Set(assignedAgents.map(a => a.agent_code).filter(Boolean));
    const assignedAgentIds = new Set(assignedAgents.map(a => a.agent_id).filter(Boolean));
    const unassignedCivicSources = sources.filter(s => (s.type === 'civic' || s.type === 'platform') && !assignedAgentCodes.has(s.agent_code) && !assignedAgentIds.has(s.agent_id));
    const extraCivicCardsHtml = unassignedCivicSources.map(s => {
      const isExpanded = !!state.expandedCards[s.id];
      const cleanName = formatAgentName(s.agent_name || 'NEIS Civic Observer');
      const initials = getAgentInitials(cleanName, 'CA');
      const statusMain = s.submitted_at ? `Result sheet uploaded ${formatDateOrTime(s.submitted_at)}` : 'Result sheet received for this polling unit';
      const statusSub = 'Verified digital submission on file with GPS & time telemetry.';

      return `
        <article class="ec8a-agent-card is-submitted">
          <div class="ec8a-card-kicker-strip">
            <small class="kicker">NEIS CIVIC AGENT · FORM EC8A</small>
          </div>
          <div class="ec8a-agent-header">
            <div class="ec8a-agent-profile">
              <div class="ec8a-agent-avatar civic">${esc(initials)}</div>
              <div class="ec8a-agent-headline">
                <div class="ec8a-agent-name-row">
                  <strong>${esc(cleanName)}</strong>
                  <span class="ec8a-verified-mark" title="Accredited NEIS Civic Agent">✓</span>
                </div>
                <div class="ec8a-agent-sub">
                  <span>NEIS Civic Agent</span>
                  ${s.agent_code ? `<span class="ec8a-bullet">·</span><span class="ec8a-id-tag">ID: ${esc(s.agent_code)}</span>` : ''}
                </div>
              </div>
            </div>
            <span class="status-badge declared"><i></i>${s.gps_anchored ? 'Verified · 📍 GPS' : 'Verified'}</span>
          </div>
          <div class="ec8a-agent-content">
            <div class="ec8a-submission-status-bar">
              <div class="ec8a-agent-status-msg">
                <small class="kicker">RESULT SUBMISSION STATUS</small>
                <strong>${esc(statusMain)}</strong>
                <span>${esc(statusSub)}</span>
              </div>
              <button type="button" class="ec8a-sheet-toggle ${isExpanded ? 'is-open' : ''}" data-toggle-card="${esc(s.id)}">
                <span class="toggle-icon">${isExpanded ? '▴' : '▾'}</span>
                <span>${isExpanded ? 'Hide Sheet' : 'View Result Sheet'}</span>
              </button>
            </div>
            ${isExpanded ? `
              <div class="ec8a-card-sheet-viewer">
                ${renderViewerBox(s, 'canvas_' + s.id, state.cardZoom[s.id] || 1, state.cardRotation[s.id] || 0)}
              </div>
            ` : ''}
          </div>
        </article>
      `;
    }).join('');

    const partySources = sources.filter(s => s.type === 'party' || s.type === 'subscriber');
    const partyCardsHtml = partySources.map(s => {
      const isExpanded = !!state.expandedCards[s.id];
      const cleanName = formatAgentName(s.agent_name || 'Party Polling Agent');
      const partyCode = s.party_code || '';
      const avatarText = partyCode ? partyCode.slice(0, 3) : 'PA';

      const statusMain = s.submitted_at
        ? `Form EC8A filed ${formatDateOrTime(s.submitted_at)}`
        : 'Form EC8A filed by party polling agent';
      const statusSub = `Submission on file from accredited ${partyCode ? esc(partyCode) + ' ' : ''}party observer.`;

      return `
        <article class="ec8a-agent-card is-submitted party-ec8a-card">
          <div class="ec8a-card-kicker-strip">
            <small class="kicker">POLITICAL PARTY OBSERVER · FORM EC8A</small>
          </div>
          <div class="ec8a-agent-header">
            <div class="ec8a-agent-profile">
              <div class="ec8a-agent-avatar party">${esc(avatarText)}</div>
              <div class="ec8a-agent-headline">
                <div class="ec8a-agent-name-row">
                  <strong>${esc(cleanName)}</strong>
                  <span class="ec8a-verified-mark" title="Accredited Party Agent">✓</span>
                </div>
                <div class="ec8a-agent-sub">
                  <span>${partyCode ? `${esc(partyCode)} Polling Agent` : 'Political Party Observer'}</span>
                  ${s.agent_code ? `<span class="ec8a-bullet">·</span><span class="ec8a-id-tag">ID: ${esc(s.agent_code)}</span>` : ''}
                </div>
              </div>
            </div>
            <span class="status-badge upcoming"><i></i>Party Filing</span>
          </div>
          <div class="ec8a-agent-content">
            <div class="ec8a-submission-status-bar">
              <div class="ec8a-agent-status-msg">
                <small class="kicker">RESULT SUBMISSION STATUS</small>
                <strong>${esc(statusMain)}</strong>
                <span>${esc(statusSub)}</span>
              </div>
              <button type="button" class="ec8a-sheet-toggle ${isExpanded ? 'is-open' : ''}" data-toggle-card="${esc(s.id)}">
                <span class="toggle-icon">${isExpanded ? '▴' : '▾'}</span>
                <span>${isExpanded ? 'Hide Sheet' : 'View Result Sheet'}</span>
              </button>
            </div>
            ${isExpanded ? `
              <div class="ec8a-card-sheet-viewer">
                ${renderViewerBox(s, 'canvas_' + s.id, state.cardZoom[s.id] || 1, state.cardRotation[s.id] || 0)}
              </div>
            ` : ''}
          </div>
        </article>
      `;
    }).join('');

    let compareBtnHtml = '';
    if (sources.length >= 2) {
      compareBtnHtml = `
        <button type="button" class="btn-compare-forensic" id="btnOpenForensicLightbox" title="Side-by-side forensic comparison across verified result sheets">
          <span class="compare-icon">⛶</span>
          <span>Compare Side-by-Side</span>
          <span class="compare-count-pill">${sources.length} Verified</span>
        </button>
      `;
    } else if (sources.length === 1) {
      compareBtnHtml = `
        <button type="button" class="btn-compare-forensic single-inspect" id="btnOpenForensicLightbox" title="Fullscreen forensic inspection">
          <span class="compare-icon">⛶</span>
          <span>Fullscreen Inspect</span>
        </button>
      `;
    }

    state.lightboxDocA = state.lightboxDocA || sources[0]?.id || '';
    state.lightboxDocB = state.lightboxDocB || (sources[1]?.id || sources[0]?.id || '');
    state.lightboxMobileActive = state.lightboxMobileActive || sources[0]?.id || '';

    const docA = sources.find(s => s.id === state.lightboxDocA) || sources[0] || null;
    const docB = sources.find(s => s.id === state.lightboxDocB) || sources[1] || sources[0] || null;
    const mobileDoc = sources.find(s => s.id === state.lightboxMobileActive) || sources[0] || null;

    const renderLightboxPane = (scan, paneId, selectId) => {
      if (!scan) return '';
      const resolvedScanUrl = String(scan.image_url).replace(/^https?:\/\/127\.0\.0\.1:8089/, '');
      const isIrev = scan.type === 'irev';
      const isParty = scan.type === 'party' || scan.type === 'subscriber';
      const authorTitle = isIrev ? cleanPoName : formatAgentName(scan.agent_name || scan.author);
      const roleTitle = isIrev ? 'Official INEC Form EC8A' : (isParty ? `${scan.party_code || 'Party'} Observer` : 'NEIS Civic Agent');

      return `
        <div class="forensic-pane ${paneId}">
          <div class="forensic-pane-toolbar">
            <div class="forensic-pane-doc-select-wrap">
              <select class="forensic-doc-dropdown" id="${selectId}" aria-label="Select Document for this pane">
                ${sources.map(s => {
                  const sName = s.type === 'irev' ? 'Official INEC Form EC8A' : `${s.label || formatAgentName(s.agent_name)} (${s.party_code || 'Civic'})`;
                  return `<option value="${esc(s.id)}" ${s.id === scan.id ? 'selected' : ''}>${esc(sName)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="forensic-pane-meta">
              <strong>${esc(authorTitle)}</strong>
              <small>${esc(roleTitle)}</small>
            </div>
            <div class="viewer-tools">
              <button type="button" class="back-btn" data-lightbox-action="zoom-out" data-pane="${paneId}" title="Zoom out">−</button>
              <span class="zoom-indicator" data-lightbox-zoom="${paneId}">100%</span>
              <button type="button" class="back-btn" data-lightbox-action="zoom-in" data-pane="${paneId}" title="Zoom in">+</button>
              <button type="button" class="back-btn" data-lightbox-action="rotate-left" data-pane="${paneId}" title="Rotate">↺</button>
              <button type="button" class="back-btn" data-lightbox-action="reset" data-pane="${paneId}" title="Reset">⟲</button>
              <a href="${esc(resolvedScanUrl)}" target="_blank" rel="noopener" class="back-btn" title="Open full scan in new tab">↗</a>
            </div>
          </div>
          <div class="forensic-pane-canvas-wrap">
            <div class="viewer-canvas" id="lightboxCanvas_${paneId}">
              <img src="${esc(resolvedScanUrl)}" alt="Form EC8A" loading="lazy">
            </div>
          </div>
          <div class="forensic-pane-footer">
            <span><b>Author:</b> ${esc(authorTitle)} (${esc(roleTitle)})</span>
            ${scan.submitted_at ? `<span><b>Uploaded:</b> ${esc(formatDateOrTime(scan.submitted_at))}</span>` : ''}
            ${scan.gps_anchored ? `<span class="geo-tag">✓ GPS Geo-anchored ${scan.gps_accuracy_m ? `(±${Math.round(scan.gps_accuracy_m)}m)` : ''}</span>` : ''}
          </div>
        </div>
      `;
    };

    const renderMobileCompareCanvas = (scan) => {
      if (!scan) return '';
      const resolvedScanUrl = String(scan.image_url).replace(/^https?:\/\/127\.0\.0\.1:8089/, '');
      const isIrev = scan.type === 'irev';
      const isParty = scan.type === 'party' || scan.type === 'subscriber';
      const authorTitle = isIrev ? cleanPoName : formatAgentName(scan.agent_name || scan.author);
      const roleTitle = isIrev ? 'Official INEC Form EC8A' : (isParty ? `${scan.party_code || 'Party'} Observer` : 'NEIS Civic Agent');

      return `
        <div class="forensic-mobile-view">
          <div class="forensic-mobile-meta-bar">
            <div class="mobile-meta-copy">
              <strong>${esc(authorTitle)}</strong>
              <small>${esc(roleTitle)}</small>
            </div>
            <div class="viewer-tools">
              <button type="button" class="back-btn" data-lightbox-action="zoom-out" data-pane="mobile" title="Zoom out">−</button>
              <span class="zoom-indicator" data-lightbox-zoom="mobile">100%</span>
              <button type="button" class="back-btn" data-lightbox-action="zoom-in" data-pane="mobile" title="Zoom in">+</button>
              <button type="button" class="back-btn" data-lightbox-action="reset" data-pane="mobile" title="Reset">⟲</button>
            </div>
          </div>
          <div class="forensic-mobile-canvas-wrap">
            <div class="viewer-canvas" id="lightboxCanvas_mobile">
              <img src="${esc(resolvedScanUrl)}" alt="Form EC8A Result Sheet" loading="lazy">
            </div>
          </div>
        </div>
      `;
    };

    const lightboxModalHtml = sources.length > 0 ? `
      <div class="forensic-lightbox-modal" id="forensicLightboxModal" role="dialog" aria-modal="true" aria-labelledby="lightboxTitle" hidden>
        <div class="forensic-lightbox-backdrop" data-close-lightbox></div>
        <div class="forensic-lightbox-shell">
          <div class="forensic-lightbox-header">
            <div class="lightbox-title-block">
              <span class="lightbox-kicker">NEIS FORENSIC SCRUTINY STUDIO</span>
              <h3 id="lightboxTitle">${esc(raw.polling_unit?.pu_code || '')} · ${esc(raw.polling_unit?.name || 'Polling Unit')}</h3>
            </div>
            <div class="lightbox-header-actions">
              <button type="button" class="lightbox-sync-btn ${state.lightboxSyncZoom ? 'is-active' : ''}" id="btnSyncZoom" title="Synchronize zoom & pan across both documents">
                <span class="sync-icon">🔗</span>
                <span>Sync Zoom</span>
              </button>
              <button type="button" class="lightbox-close-btn" data-close-lightbox aria-label="Close comparison">
                ✕ Close <small>(Esc)</small>
              </button>
            </div>
          </div>
          <div class="forensic-lightbox-body">
            <!-- Desktop Dual Pane Grid -->
            <div class="forensic-desktop-grid">
              ${renderLightboxPane(docA, 'pane_a', 'lightboxSelectA')}
              ${renderLightboxPane(docB, 'pane_b', 'lightboxSelectB')}
            </div>

            <!-- Mobile Single Fullscreen Canvas with A/B Toggle -->
            ${renderMobileCompareCanvas(mobileDoc)}

            <!-- Mobile Bottom Switcher Bar (Thumb Friendly) -->
            <div class="forensic-mobile-switcher">
              ${sources.map((s, idx) => {
                const isActive = s.id === (mobileDoc?.id || '');
                const sIcon = s.type === 'irev' ? '🏛️' : (s.type === 'party' || s.type === 'subscriber' ? '🔵' : '🟢');
                const sLabel = s.type === 'irev' ? 'IREV' : (s.party_code ? s.party_code : `Civic #${idx}`);
                return `
                  <button type="button" class="mobile-thumb-btn ${isActive ? 'is-active' : ''}" data-lightbox-mobile="${esc(s.id)}">
                    <span class="thumb-icon">${sIcon}</span>
                    <strong class="thumb-label">${esc(sLabel)}</strong>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    ` : '';

    const accCount = Number(model.raw?.stats?.accredited_voters || model.raw?.reconciliation?.accredited_voters || 0);
    const valCount = Number(model.raw?.stats?.valid_votes || model.raw?.reconciliation?.valid_votes || 0);
    const rejCount = Number(model.raw?.stats?.rejected_votes || model.raw?.reconciliation?.rejected_votes || 0);
    const castCount = valCount + rejCount;
    const hasReturn = castCount > 0 || accCount > 0 || totalSources > 0 || Number(recon.total_votes_cast || 0) > 0;

    let sourceText = 'Official INEC Form EC8A only';
    const hasOfficialIrev = !!(irevScan && irevScan.image_url) || sources.some(s => s.type === 'irev');
    const fieldSourceCount = (civicCount + partyCount) || sources.filter(s => s.type !== 'irev').length;

    if (!hasReturn || totalSources === 0) {
      sourceText = isConcluded ? 'No verified result sheet document on file' : 'Awaiting verified result sheet document';
    } else if (hasOfficialIrev && fieldSourceCount > 0) {
      sourceText = `Official INEC Form EC8A + ${fieldSourceCount} field observer submission${fieldSourceCount > 1 ? 's' : ''}`;
    } else if (hasOfficialIrev) {
      sourceText = 'Official INEC Form EC8A only';
    } else if (fieldSourceCount > 0) {
      if (civicCount > 0 && partyCount > 0) {
        sourceText = 'NEIS Civic Agent + Political Party submission (Pending INEC upload)';
      } else if (civicCount > 0) {
        sourceText = `${civicCount} NEIS Civic Agent submission${civicCount > 1 ? 's' : ''} only (Pending INEC upload)`;
      } else if (partyCount > 0) {
        sourceText = 'Political Party submission only (Pending INEC upload)';
      } else {
        sourceText = `${fieldSourceCount} field observer submission${fieldSourceCount > 1 ? 's' : ''} only (Pending INEC upload)`;
      }
    } else if (totalSources > 1) {
      sourceText = `${totalSources} independent field submissions`;
    }

    // The arithmetic questions now live in the standalone Result accuracy check section above; what
    // stays here is provenance — which documents are on file, and any variance between them.
    const papersHtml = `
      <div class="stat-group accuracy-sources-group">
        <div class="accuracy-source-footer">
          <span class="accuracy-source-tag">SOURCE</span>
          <span class="accuracy-source-sep">·</span>
          <span class="accuracy-source-text">${esc(sourceText)}</span>
        </div>
        ${openDiscs.length > 0 ? `
          <div class="discrepancy-alert-box">
            ${openDiscs.map(d => `
              <div class="discrepancy-item severity-${esc(d.severity || 'LOW')}">
                <span class="disc-severity">${esc(d.severity || 'DISPUTE')}</span>
                <div class="disc-copy">
                  <strong>${esc(d.comparison_type || 'Cross-source variance')} (${d.variance_pct}% variance)</strong>
                  <span>Variance delta: ${d.delta_votes > 0 ? `+${d.delta_votes}` : d.delta_votes} votes · Types: ${esc(d.discrepancy_types || 'vote_count')}</span>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;

    const civicTitle = assignedCount > 0
      ? `NEIS Civic Agents (${assignedCount} of 3 Assigned)`
      : 'NEIS Civic Agents (Up to 3 Assigned)';

    let civicCoverageText = '';
    let civicBadgeLabel = '';
    let civicBadgeClass = '';

    if (isUpcoming) {
      if (assignedCount > 0) {
        civicCoverageText = `${assignedCount} of 3 civic agent slot${assignedCount === 1 ? '' : 's'} assigned · Ready for election day`;
        civicBadgeLabel = `${assignedCount} Assigned`;
        civicBadgeClass = 'declared';
      } else {
        civicCoverageText = 'No civic agents assigned to this polling unit yet';
        civicBadgeLabel = 'None assigned';
        civicBadgeClass = '';
      }
    } else if (isConcluded) {
      if (assignedCount > 0) {
        civicCoverageText = `${civicCount} of ${assignedCount} assigned civic agent${assignedCount === 1 ? '' : 's'} submitted results`;
        civicBadgeLabel = civicCount >= 1 ? `${civicCount}/${assignedCount} Reported` : 'None submitted';
        civicBadgeClass = civicCount >= 1 ? 'declared' : '';
      } else {
        civicCoverageText = 'No NEIS civic agents were deployed to this polling unit';
        civicBadgeLabel = 'None deployed';
        civicBadgeClass = '';
      }
    } else {
      if (assignedCount > 0) {
        civicCoverageText = `${civicCount} of ${assignedCount} assigned civic agent${assignedCount === 1 ? '' : 's'} submitted results`;
        civicBadgeLabel = civicCount >= 1 ? `${civicCount}/${assignedCount} Reported` : 'Awaiting';
        civicBadgeClass = civicCount >= 1 ? 'declared' : 'upcoming';
      } else {
        civicCoverageText = 'No civic agents assigned to this polling unit';
        civicBadgeLabel = 'None assigned';
        civicBadgeClass = '';
      }
    }

    const irevCoverageText = audit.irev_reported
      ? 'Form EC8A scrape and OCR digitization completed'
      : (isConcluded ? 'No official Form EC8A recorded in NEIS archive' : 'Awaiting official publication on IReV portal');

    const observersHtml = `
      <div class="stat-group observers-group">
        <div class="stat-group-header">
          <h2>Observer coverage</h2>
          <span class="status-badge">
            <i></i>${totalSources} Document${totalSources === 1 ? '' : 's'} on file
          </span>
        </div>
        <div class="observer-list">
          <div class="observer-row ${civicCount >= 1 || (isUpcoming && assignedCount > 0) ? 'is-verified' : ''}">
            <span class="observer-icon">${civicCount >= 1 || (isUpcoming && assignedCount > 0) ? '✓' : '—'}</span>
            <div class="observer-info">
              <strong>${esc(civicTitle)}</strong>
              <small>${esc(civicCoverageText)}</small>
            </div>
            <span class="status-badge ${civicBadgeClass}">
              <i></i>${esc(civicBadgeLabel)}
            </span>
          </div>
          <div class="observer-row ${partyCount >= 1 ? 'is-verified' : ''}">
            <span class="observer-icon">${partyCount >= 1 ? '✓' : '—'}</span>
            <div class="observer-info">
              <strong>Political Party Agents</strong>
              <small>${partyCount} party polling agent submission${partyCount === 1 ? '' : 's'} on record</small>
            </div>
            <span class="status-badge ${partyCount >= 1 ? 'declared' : ''}">
              <i></i>${partyCount >= 1 ? `${partyCount} Filed` : 'None filed'}
            </span>
          </div>
          <div class="observer-row ${audit.irev_reported ? 'is-verified' : ''}">
            <span class="observer-icon">${audit.irev_reported ? '✓' : '—'}</span>
            <div class="observer-info">
              <strong>Official INEC Form EC8A</strong>
              <small>${esc(irevCoverageText)}</small>
            </div>
            <span class="status-badge ${audit.irev_reported ? 'declared' : (isConcluded ? '' : 'upcoming')}">
              <i></i>${audit.irev_reported ? 'Digitized' : (isConcluded ? 'Missing' : 'Awaiting')}
            </span>
          </div>
        </div>
      </div>
    `;

    let backupStripHtml = '';
    if (backupAgents.length) {
      const namesList = backupAgents.map(b => {
        const cleanBName = formatAgentName(b.full_name, 'Standby Observer');
        const checkinDot = b.checked_in ? '<span class="backup-checkin-dot" title="Checked in on Election Day">● </span>' : '';
        return `<span class="backup-agent-item">${checkinDot}${esc(cleanBName)}</span>`;
      }).join('<span class="backup-sep">·</span>');

      backupStripHtml = `
        <div class="ec8a-backup-standby-strip">
          <div class="backup-standby-badge">
            <span class="backup-icon">🛡️</span>
            <strong>Backup Observers on Standby (${backupAgents.length}):</strong>
          </div>
          <div class="backup-standby-names">
            ${namesList}
          </div>
        </div>
      `;
    }

    return `
      <section class="section-card evidence-studio-card">
        <div class="section-head">
          <div>
            <span class="kicker">RESULT EVIDENCE</span>
            <h2>Form EC8A Result Sheet &amp; Verification</h2>
            <p>${esc(evidenceSubtitle)}</p>
          </div>
          <div class="evidence-head-actions">
            ${compareBtnHtml}
            ${statusPill}
          </div>
        </div>
        <div class="evidence-stack">
          ${irevCardHtml}
          ${civicCardsHtml}
          ${extraCivicCardsHtml}
          ${partyCardsHtml}
          ${backupStripHtml}
        </div>
        ${papersHtml}
        ${observersHtml}
        ${lightboxModalHtml}
      </section>
    `;
  }
  function campaignUrl(ad) {
    const raw = String(ad?.modal?.primaryCta?.url || ad?.href || ad?.link_url || ad?.url || '#').trim();
    if (!raw || raw === '#') return '#';
    if (raw.startsWith('/') || raw.startsWith('#')) return raw;
    if (raw.startsWith('//')) return `https:${raw}`;
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  }

  function campaignImage(ad, mobile = false) { return (mobile && ad?.mobileImage) || ad?.image || ad?.image_url || ad?.mobileImage || ''; }

  function campaignTime(value) {
    if (!value) return null;
    const time = Date.parse(String(value).trim().replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T'));
    return Number.isFinite(time) ? time : null;
  }

  function campaignMatches(ad) {
    const rules = ad?.targeting || {};
    const accepts = (values, current) => !Array.isArray(values) || !values.length || values.map(normalize).includes(normalize(current));
    return accepts(rules.election_ids, state.election?.id)
      && accepts(rules.races, state.raceKey)
      && accepts(rules.levels, state.route.level)
      && accepts(rules.lifecycle, activeLifecycle().key);
  }

  function activeCampaigns() {
    const now = Date.now();
    return state.campaigns.filter(ad => ad && ad.active !== false
      && (campaignTime(ad.startsAt) === null || campaignTime(ad.startsAt) <= now)
      && (campaignTime(ad.endsAt) === null || campaignTime(ad.endsAt) >= now)
      && campaignMatches(ad))
      .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0));
  }

  function campaignCard(ad, compactCard = false) {
    const image = campaignImage(ad), mobileImage = campaignImage(ad, true), title = ad.title || 'Platform announcement';
    return `<button class="campaign-card ${compactCard ? 'is-compact' : ''}" type="button" data-campaign-open="${esc(ad.id)}" data-campaign-impression="${esc(ad.id)}" aria-label="${esc(`${title}. Open announcement`)}">${image ? `<picture><source media="(max-width:640px)" srcset="${esc(mobileImage)}"><img src="${esc(image)}" alt="${esc(ad.alt || ad.alt_text || title)}" loading="lazy"></picture>` : ''}<span class="campaign-card-fallback"><small>${esc(ad.tag || 'ANNOUNCEMENT')}</small><strong>${esc(title)}</strong><span>${esc(ad.subtitle || 'Learn more')}</span></span></button>`;
  }

  function renderCampaignRail() {
    const campaigns = activeCampaigns(); if (!campaigns.length) return '';
    const cards = campaigns.map(ad => campaignCard(ad)).join('');
    return `<aside class="campaign-placement campaign-rail" aria-label="Platform announcements" data-campaign-rail data-campaign-count="${campaigns.length}"><div class="campaign-track" data-campaign-track>${cards}${cards}</div><div class="campaign-controls"><button type="button" data-campaign-prev aria-label="Previous announcement">&#8249;</button><button type="button" data-campaign-next aria-label="Next announcement">&#8250;</button></div><div class="campaign-dots" aria-hidden="true">${campaigns.map((_, index) => `<i class="${index ? '' : 'active'}" data-campaign-dot="${index}"></i>`).join('')}</div></aside>`;
  }

  function isExternalCampaign(ad) {
    if (ad?.is_external === true || ad?.external === true) return true;
    const destination = campaignUrl(ad);
    if (!destination || destination === '#') return false;
    try {
      const resolved = new URL(destination, location.origin);
      return resolved.origin !== location.origin && !/(^|\.)neis\.ng$/i.test(resolved.hostname);
    } catch (_) {
      return false;
    }
  }

  function renderCampaignCompact() {
    const external = activeCampaigns().filter(isExternalCampaign);
    const campaigns = external.length ? external : activeCampaigns();
    if (!campaigns.length) return '';
    const signature = `${state.election?.id || 0}:${state.raceKey}:${state.route.level}:${state.route.id || state.route.zoneCode || 0}`;
    let seed = 0; for (let index = 0; index < signature.length; index++) seed = (seed * 31 + signature.charCodeAt(index)) >>> 0;
    const ad = campaigns[seed % campaigns.length];
    return `<aside class="campaign-placement campaign-single" aria-label="Featured Partner">
      <div class="campaign-single-header">
        <span class="kicker">FEATURED PARTNER</span>
        <span class="campaign-kicker-sub">Every click helps keep NEIS live & free <b class="campaign-kicker-icon" aria-hidden="true">↗</b></span>
      </div>
      ${campaignCard(ad, true)}
    </aside>`;
  }

  function renderCampaignPlacement(model, placement) {
    if (model?.kind === 'ward' || model?.kind === 'pu' || ['ward', 'pu'].includes(state.route.level)) return '';
    if (placement === 'overview' && (state.route.level === 'overview' || isRaceRoot())) return renderCampaignRail();
    if (placement === 'detail' && ['zone', 'state', 'district', 'lga'].includes(state.route.level)) return renderCampaignCompact();
    return '';
  }

  function bindEvidenceStudio(root = document, model = null) {
    const studio = root.querySelector('.evidence-studio-card');
    if (!studio) return;

    // 1. In-Card Expand/Collapse toggles
    studio.querySelectorAll('[data-toggle-card]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const scanId = btn.dataset.toggleCard;
        state.expandedCards = state.expandedCards || {};
        state.expandedCards[scanId] = !state.expandedCards[scanId];
        const body = $('resultWorkspaceBody');
        const savedScroll = body ? body.scrollTop : window.scrollY;
        if (isWorkspaceRoute()) render();
        else if (model) drawPage(model);
        else render();
        if (body && typeof savedScroll === 'number') body.scrollTop = savedScroll;
      });
    });

    // 2. In-Card Canvas Viewer Controls (Zoom / Rotate)
    studio.querySelectorAll('[data-viewer-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.viewerAction;
        const canvasId = btn.dataset.canvasId;
        const canvasEl = studio.querySelector('#' + canvasId);
        const zoomValEl = studio.querySelector(`[data-zoom-val="${canvasId}"]`);
        state.cardZoom = state.cardZoom || {};
        state.cardRotation = state.cardRotation || {};

        let zoom = state.cardZoom[canvasId] || 1;
        let rot = state.cardRotation[canvasId] || 0;

        if (action === 'zoom-in') zoom = Math.min(4, Math.round((zoom + 0.25) * 100) / 100);
        else if (action === 'zoom-out') zoom = Math.max(0.5, Math.round((zoom - 0.25) * 100) / 100);
        else if (action === 'rotate-left') rot = ((rot - 90) + 360) % 360;
        else if (action === 'rotate-right') rot = (rot + 90) % 360;
        else if (action === 'reset') { zoom = 1; rot = 0; }

        state.cardZoom[canvasId] = zoom;
        state.cardRotation[canvasId] = rot;

        if (canvasEl) canvasEl.style.transform = `scale(${zoom}) rotate(${rot}deg)`;
        if (zoomValEl) zoomValEl.textContent = `${Math.round(zoom * 100)}%`;
      });
    });

    // 3. Forensic Lightbox Modal Setup
    const lightbox = studio.querySelector('#forensicLightboxModal');
    const openLightboxBtn = studio.querySelector('#btnOpenForensicLightbox');

    const openLightbox = () => {
      if (lightbox) {
        lightbox.hidden = false;
        document.body.classList.add('lightbox-modal-open');
      }
    };

    const closeLightbox = () => {
      if (lightbox) {
        lightbox.hidden = true;
        document.body.classList.remove('lightbox-modal-open');
      }
    };

    openLightboxBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      openLightbox();
    });

    studio.querySelectorAll('[data-close-lightbox]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        closeLightbox();
      });
    });

    const onKey = (e) => {
      if (e.key === 'Escape' && lightbox && !lightbox.hidden) {
        closeLightbox();
      }
    };
    if (window._neisLightboxKeyHandler) {
      window.removeEventListener('keydown', window._neisLightboxKeyHandler);
    }
    window._neisLightboxKeyHandler = onKey;
    window.addEventListener('keydown', onKey);

    // 4. Lightbox Dropdown Selectors (Desktop Dual Panes)
    studio.querySelector('#lightboxSelectA')?.addEventListener('change', (e) => {
      state.lightboxDocA = e.target.value;
      if (isWorkspaceRoute()) render();
      else if (model) drawPage(model);
      else render();
      openLightbox();
    });

    studio.querySelector('#lightboxSelectB')?.addEventListener('change', (e) => {
      state.lightboxDocB = e.target.value;
      if (isWorkspaceRoute()) render();
      else if (model) drawPage(model);
      else render();
      openLightbox();
    });

    // 5. Lightbox Mobile A/B Thumb Switcher
    studio.querySelectorAll('[data-lightbox-mobile]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const scanId = btn.dataset.lightboxMobile;
        state.lightboxMobileActive = scanId;
        studio.querySelectorAll('[data-lightbox-mobile]').forEach(b => b.classList.toggle('is-active', b.dataset.lightboxMobile === scanId));

        const raw = model?.raw || {};
        const sources = Array.isArray(raw.evidence?.sources) ? raw.evidence.sources : (Array.isArray(raw.sources) ? raw.sources : []);
        const targetScan = sources.find(s => s.id === scanId);
        if (targetScan) {
          const imgUrl = String(targetScan.image_url).replace(/^https?:\/\/127\.0\.0\.1:8089/, '');
          const mobileImg = studio.querySelector('#lightboxCanvas_mobile img');
          if (mobileImg) mobileImg.src = imgUrl;

          const copyEl = studio.querySelector('.forensic-mobile-meta-bar .mobile-meta-copy');
          if (copyEl) {
            const isIrev = targetScan.type === 'irev';
            const isParty = targetScan.type === 'party' || targetScan.type === 'subscriber';
            const author = isIrev ? (raw.evidence?.presiding_officer || 'INEC Presiding Officer') : (targetScan.agent_name || targetScan.author || 'Civic Agent');
            const role = isIrev ? 'Official INEC Form EC8A' : (isParty ? `${targetScan.party_code || 'Party'} Observer` : 'NEIS Civic Agent');
            copyEl.innerHTML = `<strong>${esc(author)}</strong><small>${esc(role)}</small>`;
          }
        }
      });
    });

    // 6. Lightbox Zoom / Rotate Controls (Desktop & Mobile)
    const paneZoomState = { pane_a: 1, pane_b: 1, mobile: 1 };
    const paneRotState = { pane_a: 0, pane_b: 0, mobile: 0 };

    studio.querySelectorAll('[data-lightbox-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = btn.dataset.lightboxAction;
        const pane = btn.dataset.pane;
        let z = paneZoomState[pane] || 1;
        let r = paneRotState[pane] || 0;

        if (action === 'zoom-in') z = Math.min(4, Math.round((z + 0.25) * 100) / 100);
        else if (action === 'zoom-out') z = Math.max(0.5, Math.round((z - 0.25) * 100) / 100);
        else if (action === 'rotate-left') r = ((r - 90) + 360) % 360;
        else if (action === 'reset') { z = 1; r = 0; }

        paneZoomState[pane] = z;
        paneRotState[pane] = r;

        const updatePane = (p, currentZ, currentR) => {
          const canvasEl = studio.querySelector(`#lightboxCanvas_${p}`);
          const zoomEl = studio.querySelector(`[data-lightbox-zoom="${p}"]`);
          if (canvasEl) canvasEl.style.transform = `scale(${currentZ}) rotate(${currentR}deg)`;
          if (zoomEl) zoomEl.textContent = `${Math.round(currentZ * 100)}%`;
        };

        updatePane(pane, z, r);

        // Synchronized Zoom Lock
        if (state.lightboxSyncZoom && (pane === 'pane_a' || pane === 'pane_b')) {
          const otherPane = pane === 'pane_a' ? 'pane_b' : 'pane_a';
          paneZoomState[otherPane] = z;
          paneRotState[otherPane] = r;
          updatePane(otherPane, z, r);
        }
      });
    });

    // 7. Synchronize Zoom Button Toggle
    studio.querySelector('#btnSyncZoom')?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.lightboxSyncZoom = !state.lightboxSyncZoom;
      e.currentTarget.classList.toggle('is-active', state.lightboxSyncZoom);
      if (state.lightboxSyncZoom) {
        const primaryZ = paneZoomState.pane_a || 1;
        const primaryR = paneRotState.pane_a || 0;
        paneZoomState.pane_b = primaryZ;
        paneRotState.pane_b = primaryR;
        const canvasB = studio.querySelector('#lightboxCanvas_pane_b');
        const zoomB = studio.querySelector('[data-lightbox-zoom="pane_b"]');
        if (canvasB) canvasB.style.transform = `scale(${primaryZ}) rotate(${primaryR}deg)`;
        if (zoomB) zoomB.textContent = `${Math.round(primaryZ * 100)}%`;
      }
    });
  }

  function bindDynamic(model, root = document) {
    root.querySelector('[data-back]')?.addEventListener('click', goBack); root.querySelectorAll('[data-crumb]').forEach(btn => btn.addEventListener('click', () => navigateCrumb(Number(btn.dataset.crumb))));
    root.querySelector('[data-all-candidates]')?.addEventListener('click', openCandidates); root.querySelector('[data-toggle-candidates]')?.addEventListener('click', toggleCandidates); root.querySelector('[data-toggle-threshold]')?.addEventListener('click', toggleThreshold); bindChildButtons(root);
    bindEvidenceStudio(root, model);
    root.querySelectorAll('[data-view]').forEach(btn => btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      if (state.mapView === view) return;
      state.mapView = view;
      localStorage.setItem('neis:map-view', view);
      const card = btn.closest('.explorer-card');
      if (card && model) {
        card.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
        const currentContent = card.querySelector('.map-wrap, .child-grid, .ward-list, .pu-list, .empty');
        if (currentContent) {
          if (view === 'map' && model.lgas?.length) {
            currentContent.outerHTML = renderMap(model.lgas);
            hydrateMap(model.lgas).then(() => bindMapButtons(card));
          } else {
            currentContent.outerHTML = renderChildren(model.children);
            bindChildButtons(card);
          }
          const searchInput = card.querySelector('[data-child-search]');
          if (searchInput?.value) filterChildren(searchInput.value, card);
          return;
        }
      }
      if (isWorkspaceRoute()) render();
      else drawPage(model);
    }));
    root.querySelectorAll('[data-child-search]').forEach(input => input.addEventListener('input', event => filterChildren(event.target.value, root)));
    root.querySelector('[data-access]')?.addEventListener('click', openAccessSheet); root.querySelector('[data-assigned-pu]')?.addEventListener('click', () => openAssignedPu());
    if (['state', 'district'].includes(state.route.level) && model.lgas?.length && state.mapView === 'map') hydrateMap(model.lgas).then(() => bindMapButtons(root));
    if (['president', 'senate', 'hor'].includes(state.raceKey) && state.route.level === 'overview' && root.querySelector('.national-map-canvas')) hydrateNationalMap(model, root);
    bindCampaigns(root); startCountdown(root); animateReporting();
  }
  function toggleCandidates(event) { const button = event.currentTarget, section = button.closest('.candidate-section'), rows = [...section.querySelectorAll('[data-extra-candidate]')], expanded = button.getAttribute('aria-expanded') === 'true'; rows.forEach(row => row.hidden = expanded); button.setAttribute('aria-expanded', String(!expanded)); button.classList.toggle('expanded', !expanded); button.querySelector('span').textContent = expanded ? `View ${rows.length} more candidate${rows.length === 1 ? '' : 's'}` : 'Show top 5'; if (expanded) section.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function toggleThreshold(event) { const button = event.currentTarget, section = button.closest('.threshold-section'), rows = [...section.querySelectorAll('[data-extra-threshold]')], expanded = button.getAttribute('aria-expanded') === 'true'; rows.forEach(row => row.hidden = expanded); button.setAttribute('aria-expanded', String(!expanded)); button.classList.toggle('expanded', !expanded); button.querySelector('span').textContent = expanded ? `Show all ${section.querySelectorAll('.threshold-card').length} candidates` : 'Show top 6'; if (expanded) section.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function animateReporting() { const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; document.querySelectorAll('.reporting-strip').forEach(bar => { const target = Math.max(0, Math.min(100, Number(bar.dataset.progress) || 0)), reported = Math.max(0, Number(bar.dataset.reported) || 0), value = bar.querySelector('[data-reporting-value]'), count = bar.querySelector('[data-reporting-count]'); bar.classList.remove('is-running'); if (reduce) { bar.classList.add('is-running'); return; } if (value) value.textContent = '0.0%'; if (count) count.textContent = '0'; requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('is-running'))); if (!value && !count) return; const start = performance.now(), duration = 1200, tick = now => { const t = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - t, 3); if (value) value.textContent = `${(target * eased).toFixed(1)}%`; if (count) count.textContent = number(Math.round(reported * eased)); if (t < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
  function startCountdown(root = document) {
    clearInterval(startCountdown.timer); const el = root.querySelector?.('[data-election-date]'); if (!el) return;
    const update = () => {
      const target = new Date(`${el.dataset.electionDate}T08:00:00+01:00`).getTime(), diff = target - Date.now();
      if (!Number.isFinite(target) || diff <= 0) { el.classList.add('expired'); el.innerHTML = '<span class="countdown-expired">Election day has arrived · Official phase update awaited</span>'; clearInterval(startCountdown.timer); return; }
      const values = { days: Math.floor(diff / 86400000), hours: Math.floor(diff % 86400000 / 3600000), minutes: Math.floor(diff % 3600000 / 60000), seconds: Math.floor(diff % 60000 / 1000) };
      Object.entries(values).forEach(([unit, value]) => { const node = el.querySelector(`[data-countdown-${unit}]`); if (node) node.textContent = String(value).padStart(2, '0'); });
    };
    update(); startCountdown.timer = setInterval(update, 1000);
  }
  function bindChildButtons(root = document) { root.querySelectorAll('[data-child]').forEach(btn => btn.addEventListener('click', () => openChild({ kind: btn.dataset.child, id: btn.dataset.id, name: btn.dataset.name, code: btn.dataset.code, raceId: btn.dataset.raceId }))); }
  function bindMapButtons(root = document) { root.querySelectorAll('[data-map-lga]').forEach(shape => { const choose = () => selectMapLga(decodeURIComponent(shape.dataset.mapLga), shape.closest('.map-wrap') || root); shape.addEventListener('click', choose); shape.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } }); }); }
  function selectMapLga(name, mapRoot = document) {
    const row = state.lgas.find(x => normalizeGeoKey(x.lga_name) === normalizeGeoKey(name)); if (!row) return;
    mapRoot.querySelectorAll('[data-map-lga]').forEach(shape => shape.classList.toggle('is-selected', normalize(decodeURIComponent(shape.dataset.mapLga)) === normalize(name)));
    const reported = Number(row.pus_reported || 0), total = Number(row.pus_total || 0), pct = total ? reported / total * 100 : 0, wards = Number(row.ward_count || row.wards_total || row.total_wards || 0), party = String(row.leading_party || '').toUpperCase(), box = mapRoot.querySelector('.map-selection'), instruction = mapRoot.querySelector('.map-instruction');
    if (!box) return;
    box.hidden = false; box.innerHTML = `<button class="map-selection-close" type="button" aria-label="Close ${esc(row.lga_name)} summary">×</button><div class="map-selection-head"><span class="map-selection-pin" aria-hidden="true">⌖</span><span><small>LGA PULSE</small><strong>${esc(row.lga_name)}</strong></span></div><div class="map-selection-stats"><span><small>LEADING</small><strong class="map-party">${party ? partyBadgeHtml(party, null, row.party_color, true) : 'Awaiting'}</strong></span><span><small>REPORTING</small><strong>${pct.toFixed(pct % 1 ? 1 : 0)}%</strong></span></div><p>${number(reported)} of ${number(total)} PUs reporting${wards ? ` · ${number(wards)} wards` : ''}</p><button class="primary-btn map-detail-btn" type="button">View full LGA details <span aria-hidden="true">→</span></button>`;
    if (instruction) instruction.hidden = true;
    box.querySelector('.map-detail-btn').onclick = () => openChild(lgaChild(row), 'map');
    box.querySelector('.map-selection-close').onclick = () => { box.hidden = true; mapRoot.querySelectorAll('[data-map-lga].is-selected').forEach(shape => shape.classList.remove('is-selected')); if (instruction) { instruction.hidden = false; instruction.textContent = 'Tap an LGA to see its reporting status'; } };
    requestAnimationFrame(() => revealMapSelection(box));
  }
  function revealMapSelection(box) {
    if (!box || box.hidden) return;
    const rect = box.getBoundingClientRect(), scroller = box.closest('.result-workspace-body'), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (scroller) {
      const viewport = scroller.getBoundingClientRect(), topLimit = viewport.top + 10, bottomLimit = viewport.bottom - 10;
      let delta = 0; if (rect.bottom > bottomLimit) delta = rect.bottom - bottomLimit; else if (rect.top < topLimit) delta = rect.top - topLimit;
      if (Math.abs(delta) >= 2) scroller.scrollBy({ top: delta, behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    const appBar = document.querySelector('.app-bar'), bottomNav = document.querySelector('.bottom-nav'), topLimit = (appBar?.offsetHeight || 0) + 10, bottomNavHeight = bottomNav && getComputedStyle(bottomNav).display !== 'none' ? bottomNav.offsetHeight : 0, bottomLimit = window.innerHeight - bottomNavHeight - 10;
    let delta = 0; if (rect.bottom > bottomLimit) delta = rect.bottom - bottomLimit; else if (rect.top < topLimit) delta = rect.top - topLimit;
    if (Math.abs(delta) < 2) return; if (reduce) jumpScroll(window.scrollY + delta); else window.scrollBy({ top: delta, behavior: 'smooth' });
  }
  function filterChildren(query, root = document) { const q = normalize(query); root.querySelectorAll('[data-child]').forEach(el => el.hidden = q && !normalize(`${el.dataset.name} ${el.dataset.code}`).includes(q)); }

  function openChild(child, source = 'list') {
    const current = { ...state.route }; state.history.push(current);
    const base = { id: child.id, name: child.name, code: child.code || '', zoneCode: state.route.zoneCode || '', raceId: Number(child.raceId || state.route.raceId || 0), stateId: Number(state.route.stateId || state.route.id || 0), stateName: state.route.stateName || state.route.name };
    if (child.kind === 'zone') state.route = { level: 'zone', zoneCode: child.id, name: child.name };
    else if (child.kind === 'state') state.route = { level: 'state', id: Number(child.id), stateId: Number(child.id), code: child.code, zoneCode: state.route.zoneCode || '', name: child.name, raceId: Number(child.raceId || 0) };
    else if (child.kind === 'district') state.route = { ...base, level: 'district', stateId: Number(child.stateId || state.route.stateId || state.route.id), stateName: state.route.name, raceId: Number(child.raceId || child.id) };
    else if (child.kind === 'lga') state.route = { ...base, level: 'lga', stateId: Number(state.route.stateId || state.route.id), stateName: state.route.stateName || state.route.name, parentName: state.route.level === 'district' ? state.route.name : '', parentId: state.route.level === 'district' ? state.route.raceId : 0, raceId: Number(state.route.raceId || 0) };
    else if (child.kind === 'ward') state.route = { ...base, level: 'ward', stateId: state.route.stateId, stateName: state.route.stateName, lgaId: state.route.id, lgaName: state.route.name, parentName: state.route.parentName, parentId: state.route.parentId, raceId: Number(state.route.raceId || 0) };
    else if (child.kind === 'pu') state.route = { ...base, level: 'pu', stateId: state.route.stateId, stateName: state.route.stateName, lgaId: state.route.lgaId, lgaName: state.route.lgaName, wardId: state.route.id, wardName: state.route.name, parentName: state.route.parentName, parentId: state.route.parentId, raceId: Number(state.route.raceId || 0) };
    state.mobilePane = 'results'; state.routeScroll = 'preserve'; state.workspaceDepth += 1; updateUrl(true); showDrillLoading(`Opening ${child.name}`); render();
  }
  function goBack() {
    if (state.workspaceDepth > 0) { history.back(); return; }
    if (state.history.length) { state.route = state.history.pop(); state.routeScroll = 'preserve'; updateUrl(false); if (isWorkspaceRoute()) render(); else closeWorkspace(false); return; }
    closeWorkspace();
  }
  function navigateCrumb(index) {
    const crumbs = crumbsFor(), target = crumbs[index]?.route; if (!target) return;
    const steps = Math.max(1, crumbs.length - index);
    if (Number(state.workspaceDepth || 0) >= steps) { history.go(-steps); return; }
    state.route = { ...target };
    state.history = crumbs.slice(1, index).map(item => ({ ...item.route }));
    state.workspaceDepth = Math.max(0, Number(state.workspaceDepth || 0) - steps);
    state.routeScroll = 'preserve'; updateUrl(false);
    if (isWorkspaceRoute()) render(); else closeWorkspace(false, false);
  }

  function updateDocumentTitle(model = null) {
    if (!state.election) return;
    const raceLabel = schema[state.raceKey]?.label || 'Election';
    const elName = electionName(state.election);
    const elYear = state.election.year ? ` (${state.election.year})` : '';

    let newTitle = '';
    const isWorkspace = isWorkspaceRoute();
    if (isWorkspace) {
      const rawName = model?.title || state.route?.name || '';
      const scopeName = state.route?.level === 'district' ? conciseDistrictName(rawName) : rawName;
      newTitle = scopeName ? `${scopeName} ${raceLabel} Results | NEIS` : `${raceLabel} Results — ${elName}${elYear} | NEIS`;
    } else {
      newTitle = `${raceLabel} Results — ${elName}${elYear} | NEIS`;
    }

    document.title = newTitle;

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', newTitle);
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute('content', newTitle);
  }

  function updateUrl(push = false) { const u = new URL(location.href); u.search = ''; u.searchParams.set('election_id', state.election.id); u.searchParams.set('race', state.raceKey); if (state.route.level !== 'overview') { u.searchParams.set('level', state.route.level); if (state.route.id) u.searchParams.set('scope_id', state.route.id); if (state.route.zoneCode) u.searchParams.set('zone', state.route.zoneCode); if (state.route.raceId) u.searchParams.set('race_id', state.route.raceId); if (state.route.stateId) u.searchParams.set('state_id', state.route.stateId); u.searchParams.set('scope_name', state.route.name || ''); if (state.route.code) u.searchParams.set('scope_code', state.route.code); if (state.route.stateName) u.searchParams.set('state_name', state.route.stateName); if (state.route.parentName) u.searchParams.set('parent_name', state.route.parentName); if (state.route.parentId) u.searchParams.set('parent_id', state.route.parentId); if (state.route.lgaName) u.searchParams.set('lga_name', state.route.lgaName); if (state.route.lgaId) u.searchParams.set('lga_id', state.route.lgaId); if (state.route.wardName) u.searchParams.set('ward_name', state.route.wardName); if (state.route.wardId) u.searchParams.set('ward_id', state.route.wardId); } history[push ? 'pushState' : 'replaceState']({ route: state.route, trail: state.history, mobilePane: state.mobilePane, workspaceDepth: state.workspaceDepth, raceKey: state.raceKey, electionId: state.election.id }, '', u.pathname + '?' + u.searchParams); updateDocumentTitle(); }
  function restoreDeepLink(params) { const level = params.get('level'); if (!level) return; const sid = Number(params.get('state_id') || 0), st = stateById(sid) || {}, stateName = params.get('state_name') || st.name || '', zoneCode = params.get('zone') || st.zone || '', parentName = params.get('parent_name') || '', parentId = Number(params.get('parent_id') || params.get('race_id') || 0), lgaName = params.get('lga_name') || '', lgaId = Number(params.get('lga_id') || 0), wardName = params.get('ward_name') || '', wardId = Number(params.get('ward_id') || 0); state.route = { level, id: Number(params.get('scope_id') || 0), zoneCode, raceId: Number(params.get('race_id') || 0), stateId: sid, stateName, name: params.get('scope_name') || level, code: params.get('scope_code') || '', parentName, parentId, lgaName, lgaId, wardName, wardId }; state.history = []; state.workspaceDepth = 0; state.mobilePane = 'results'; state.routeScroll = 'drill'; const zone = ZONES.find(item => item.code === zoneCode); if (zone && level !== 'zone') state.history.push({ level: 'zone', zoneCode, name: zone.name }); if (sid && level !== 'state') state.history.push({ level: 'state', id: sid, stateId: sid, code: st.code, zoneCode, name: stateName }); if (parentName && ['lga', 'ward', 'pu'].includes(level)) state.history.push({ level: 'district', id: parentId, raceId: parentId, stateId: sid, stateName, zoneCode, name: parentName }); if (lgaName && ['ward', 'pu'].includes(level)) state.history.push({ level: 'lga', id: lgaId, stateId: sid, stateName, zoneCode, name: lgaName, raceId: state.route.raceId, parentName, parentId }); if (wardName && level === 'pu') state.history.push({ level: 'ward', id: wardId, stateId: sid, stateName, zoneCode, lgaId, lgaName, name: wardName, raceId: state.route.raceId, parentName, parentId }); showDrillLoading('Opening shared result'); render(); }

  function openCandidates() { const roster = activeLifecycle().key === 'upcoming' || !state.allCandidates.some(c => c.votes > 0); $('candidateSheetTitle').textContent = `${state.allCandidates.length} candidates`; $('candidateSheetBody').innerHTML = `<div class="candidate-list ${roster ? 'pre-election-list' : ''}">${state.allCandidates.map((candidate, index) => candidateRow(candidate, index, roster)).join('')}</div>`; openSheet('candidateSheet'); }
  function openSheet(id) { const el = $(id); if (!el) return; state.sheetTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null; el.hidden = false; if ($('resultWorkspace') && !$('resultWorkspace').hidden) $('resultWorkspace').inert = true; document.body.style.overflow = 'hidden'; setTimeout(() => el.querySelector('input,button:not(.sheet-shade)')?.focus(), 20); }
  function closeSheets() {
    document.querySelectorAll('.sheet').forEach(s => s.hidden = true);
    const workspace = $('resultWorkspace');
    if (workspace) workspace.inert = false;
    if (!workspace || workspace.hidden) {
      document.body.style.overflow = '';
    }
    const trigger = state.sheetTrigger;
    state.sheetTrigger = null;
    if (trigger?.isConnected) requestAnimationFrame(() => trigger.focus());
  }
  function renderElectionChoices(query = '') { renderElectionPicker(query); }

  function renderElectionPicker(query = '') {
    const sheet = $('electionSheet');
    if (!sheet) return;
    const currentPane = sheet.querySelector('[data-ep-pane="current"]');
    const archivePane = sheet.querySelector('[data-ep-pane="archive"]');
    const elections = state.elections || [];
    const q = normalize(query || '');

    const isArchived = e => { const s = String(e?.status || '').toLowerCase(); return s === 'completed' || s === 'archived'; };

    const statusBadge = e => {
      const s = String(e?.status || '').toLowerCase();
      if (/declared|concluded|completed|closed/.test(s)) return ['done', 'Declared'];
      if (/collat|counting|in_progress|results|active|live/.test(s)) return ['live', 'Live'];
      return ['pending', 'Upcoming'];
    };

    const electionTags = e => {
      const cat = String(e?.category || e?.type || '').toLowerCase();
      if (cat.includes('general')) {
        const name = String(e?.label || e?.name || '').toLowerCase();
        return (name.includes('president') || /\b(mock|simulation|rehearsal)\b/.test(name))
          ? ['President', '109 Senate', '360 HOR']
          : ['Governor', 'State HOA'];
      }
      if (cat.includes('off') || cat.includes('govern')) {
        const tags = [];
        const d = e?.date || e?.election_date;
        if (d) tags.push(formatDate(d));
        if (e?.pus_total || e?.total_pu) tags.push(number(e.pus_total || e.total_pu) + ' PUs');
        tags.push(statusBadge(e)[1]);
        return tags;
      }
      return ['By-election'];
    };

    const mark = (e, i) => e?.state_code || (i < 9 ? '0' + (i + 1) : String(i + 1));

    const eventOptionHtml = (e, i) => {
      const isActive = Number(e.id) === Number(state.election?.id);
      const [badgeCls, badgeLabel] = statusBadge(e);
      const tags = electionTags(e);
      const subtitle = e?.subtitle || ((e?.type || 'Election') + ' · ' + (e?.state_name || 'Nigeria'));
      return `<button type="button" class="ep-event-option${isActive ? ' active' : ''}" data-election="${e.id}">` +
        `<span class="ep-event-icon">${esc(mark(e, i))}</span>` +
        `<span class="ep-event-copy">` +
        `<b>${esc(electionName(e))}</b>` +
        `<span>${esc(subtitle)}</span>` +
        `<em>${tags.map(t => `<i>${esc(t)}</i>`).join('')}</em>` +
        `</span>` +
        `<span class="ep-event-badge ${badgeCls}">${esc(badgeLabel)}</span>` +
        `</button>`;
    };

    const groupSection = (heading, meta, items, offset = 0) =>
      `<section class="ep-event-group">` +
      `<div class="ep-event-group-head"><strong>${esc(heading)}</strong><span>${esc(meta)}</span></div>` +
      items.map((e, i) => eventOptionHtml(e, i + offset)).join('') +
      `</section>`;

    const activeList = elections.filter(e => !isArchived(e));
    const archivedList = elections.filter(e => isArchived(e));
    const general = activeList.filter(e => { const c = String(e?.category || e?.type || '').toLowerCase(); return c.includes('general'); });
    const offCycle = activeList.filter(e => { const c = String(e?.category || e?.type || '').toLowerCase(); return c.includes('off') || (c.includes('govern') && !c.includes('general')); });
    const byElecs = activeList.filter(e => { const c = String(e?.category || e?.type || '').toLowerCase(); return c.includes('by') || c.includes('by-election'); });

    if (currentPane) {
      currentPane.innerHTML =
        (general.length ? groupSection('2027 General Elections', 'National election event', general) : '') +
        (offCycle.length ? groupSection('Recent off-cycle governorships', 'Statewide return & drill', offCycle) : '') +
        (byElecs.length ? groupSection('By-elections', 'Scope-specific elections', byElecs) : '') ||
        '<div class="empty">No current elections.</div>';
    }

    if (archivePane) {
      archivePane.innerHTML = archivedList.length
        ? `<section class="ep-event-group"><div class="ep-event-group-head"><strong>Election archive</strong><span>Completed events</span></div>` +
        archivedList.map(e =>
          `<div class="ep-archive-row" data-election="${e.id}">` +
          `<div class="ep-event-icon">${esc(e?.state_code || 'AR')}</div>` +
          `<b>${esc(electionName(e))}</b>` +
          `<span>Browse →</span>` +
          `</div>`
        ).join('') + `</section>`
        : `<section class="ep-event-group"><div class="ep-event-group-head"><strong>Election archive</strong><span>Completed events</span></div>` +
        `<div class="ep-archive-row"><div class="ep-event-icon">23</div><b>2023 General Elections</b><span>Browse →</span></div>` +
        `</section>`;
    }

    // Bind tab switching
    sheet.querySelectorAll('[data-ep-tab]').forEach(tab => {
      tab.onclick = () => {
        sheet.querySelectorAll('[data-ep-tab]').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
        sheet.querySelectorAll('[data-ep-pane]').forEach(p => p.classList.toggle('active', p.dataset.epPane === tab.dataset.epTab));
        tab.classList.add('active'); tab.setAttribute('aria-selected', 'true');
      };
    });

    // Bind election selection
    sheet.querySelectorAll('[data-election]').forEach(btn => {
      btn.onclick = () => {
        const id = Number(btn.dataset.election);
        sheet.querySelectorAll('.ep-event-option').forEach(opt => opt.classList.toggle('active', Number(opt.dataset.election) === id));
        const found = state.elections.find(e => Number(e.id) === id);
        if (found) selectElection(found);
      };
    });

    // Search filter
    const searchInput = $('electionSearch');
    if (searchInput) {
      searchInput.oninput = () => {
        const filter = normalize(searchInput.value);
        sheet.querySelectorAll('.ep-event-option, .ep-archive-row').forEach(row => {
          row.style.display = !filter || normalize(row.textContent).includes(filter) ? '' : 'none';
        });
      };
      if (q) {
        searchInput.value = query;
        searchInput.dispatchEvent(new Event('input'));
      }
    }
  }

  async function openSearchContest(row) {
    const key = raceKey(row.race_type);
    if (key !== state.raceKey) { await selectRace(key); }
    const stateName = row.state_name || stateById(row.state_id)?.name || '';
    state.route = { level: 'district', id: row.id, raceId: row.id, stateId: Number(row.state_id), name: row.label || row.name, stateName };
    state.history = []; if (row.state_id) state.history.push({ level: 'state', id: Number(row.state_id), stateId: Number(row.state_id), name: stateName });
    state.workspaceDepth += 1; updateUrl(true); showDrillLoading('Opening ' + (row.label || row.name)); render();
  }

  function buildSearchIndex() { const items = []; uniqueRaces(state.races).forEach(r => { const key = raceKey(r.race_type); items.push({ type: 'Race', name: schema[key].label, meta: electionName(state.election), action: () => selectRace(key) }); }); ZONES.forEach(z => items.push({ type: 'Place', name: z.name, meta: 'Geopolitical Zone', action: () => { if (state.raceKey === 'governor') return; state.route = { level: 'zone', zoneCode: z.code, name: z.name }; state.history = []; state.routeScroll = 'preserve'; state.workspaceDepth += 1; updateUrl(true); showDrillLoading('Opening ' + z.name); render(); } })); states().map(enrichState).filter(st => st.id).forEach(st => items.push({ type: 'Place', name: st.name, meta: `${st.zone || ''} · State`, action: () => openSearchState(st) })); state.races.filter(r => ['senatorial', 'hor', 'assembly'].includes(r.race_type)).forEach(r => items.push({ type: 'Constituency', name: r.label || r.name, meta: `${r.state_name || stateById(r.state_id)?.name || ''} · ${schema[raceKey(r.race_type)]?.seat}`, action: () => openSearchContest(r) })); state.allCandidates.forEach(candidate => items.push({ type: 'Candidate', name: candidate.name, meta: `${candidate.party} · ${routeTitle()}`, action: () => { document.querySelector('.result-workspace:not([hidden]) .candidate-section, #portalView .candidate-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } })); if (['state', 'district'].includes(state.route.level)) state.lgas.forEach(row => items.push({ type: 'Place', name: `${row.lga_name} LGA`, meta: `${state.route.name} · ${state.race.label}`, action: () => openChild(lgaChild(row)) })); if (state.route.level === 'lga') state.wards.forEach(row => items.push({ type: 'Place', name: row.ward_name, meta: `Ward · ${state.route.name} LGA`, action: () => openChild({ kind: 'ward', id: row.ward_id, name: row.ward_name, code: row.ward_code }) })); if (state.route.level === 'ward') state.pus.forEach(row => items.push({ type: 'Polling Unit', name: row.name || row.polling_unit_name, meta: row.pu_code || 'Polling Unit', action: () => openChild({ kind: 'pu', id: row.id || row.pu_id, name: row.name || row.polling_unit_name, code: row.pu_code }) })); return items; }
  function serverSearchAction(row) {
    if (row.type === 'State') return () => openSearchState({ id: Number(row.state_id), code: row.code, name: row.name });
    const race = state.races.find(item => Number(item.id) === Number(row.race_id));
    if (race) return async () => {
      if (race.race_type === 'gubernatorial') {
        await selectRace('governor');
        const place = stateById(race.state_id) || { id: Number(race.state_id), name: race.state_name || race.label };
        openSearchState(place);
      } else if (['senatorial', 'hor', 'assembly'].includes(race.race_type)) await openSearchContest(race);
      else await selectRace(raceKey(race.race_type));
      if (row.type === 'Candidate') setTimeout(() => document.querySelector('.result-workspace:not([hidden]) .candidate-section, #portalView .candidate-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    };
    if (row.state_id) return () => openSearchState({ id: Number(row.state_id), name: String(row.meta || '').split(' · ').pop() || row.name });
    return () => toast('Open the relevant race to continue to this place.');
  }

  async function searchPortal(value) {
    const q = normalize(value), rawQuery = String(value || '').trim();
    if (q.length < 2) { $('searchResults').innerHTML = '<div class="empty">Enter at least two letters.</div>'; return; }
    const local = buildSearchIndex().filter(item => normalize(`${item.name} ${item.meta}`).includes(q));
    let remote = [];
    try {
      const rows = await json(`/api/v1/public/election-search?election_id=${encodeURIComponent(state.election.id)}&q=${encodeURIComponent(rawQuery)}`);
      if (String($('globalSearch')?.value || '').trim() !== rawQuery) return;
      remote = (Array.isArray(rows) ? rows : []).map(row => ({ type: row.type || 'Result', name: row.name, meta: row.meta || '', action: serverSearchAction(row) }));
    } catch (_) { remote = []; }
    const seen = new Set(), items = [...local, ...remote].filter(item => { const key = `${item.type}:${normalize(item.name)}:${normalize(item.meta)}`; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 30), groups = {};
    items.forEach(item => (groups[item.type] ||= []).push(item));
    $('searchResults').innerHTML = Object.entries(groups).map(([group, list]) => `<div class="search-group-title">${esc(group)}</div>${list.map((item, index) => `<button class="search-result" type="button" data-search-group="${esc(group)}" data-search-index="${index}"><span>${esc(group.slice(0, 1))}</span><div><strong>${esc(item.name)}</strong><small>${esc(item.meta)}</small></div><b>›</b></button>`).join('')}`).join('') || '<div class="empty"><strong>No match found</strong>Try another spelling or a shorter name.</div>';
    document.querySelectorAll('[data-search-group]').forEach(button => { button.onclick = () => { closeSheets(); groups[button.dataset.searchGroup][Number(button.dataset.searchIndex)].action(); }; });
  }

  function openSearchState(st) { state.route = { level: 'state', id: st.id, stateId: st.id, code: st.code, zoneCode: st.zone || '', name: st.name }; state.history = []; state.routeScroll = 'preserve'; state.workspaceDepth += 1; updateUrl(true); showDrillLoading('Opening ' + st.name); render(); }

  async function loadAccess() { try { state.access = await json(`/api/v1/public/access-status?election_id=${state.election.id}`); } catch (_) { state.access = null; } }
  async function openAccessSheet() { let sheet = $('accessSheet'); if (!sheet) { sheet = document.createElement('div'); sheet.id = 'accessSheet'; sheet.className = 'sheet'; sheet.innerHTML = `<button class="sheet-shade" data-close-sheet type="button" aria-label="Close"></button><section class="sheet-card" role="dialog" aria-modal="true"><div class="sheet-grab"></div><header><div><span class="kicker">DETAILED RESULTS</span><h2>Choose a viewing pass</h2></div><button class="close-btn" data-close-sheet type="button">×</button></header><div id="accessProducts" class="choice-list"><div class="skeleton"></div></div><label class="search-field" style="margin-top:14px"><input id="accessEmail" type="email" placeholder="Email address"></label><button class="primary-btn" id="accessContinue" type="button" style="width:100%;margin-top:10px">Continue to secure checkout</button></section>`; document.body.appendChild(sheet); sheet.querySelectorAll('[data-close-sheet]').forEach(x => x.onclick = closeSheets); $('accessContinue').onclick = startCheckout; } openSheet('accessSheet'); try { const products = await json(`/api/v1/public/access-payment?action=products&election_id=${state.election.id}`); const list = Array.isArray(products) ? products : []; $('accessProducts').innerHTML = list.map((p, i) => `<label class="choice"><input type="radio" name="accessProduct" value="${p.id}" ${i ? '' : 'checked'}><span><strong>${esc(p.product_name)}</strong><small>${esc(`${p.duration_value} ${p.duration_unit}`)}</small></span><em>₦${number(p.price)}</em></label>`).join('') || '<div class="empty">No passes are available right now.</div>'; } catch (e) { $('accessProducts').innerHTML = `<div class="empty">${esc(e.message)}</div>`; } }
  async function startCheckout() { const product = document.querySelector('[name=accessProduct]:checked')?.value, email = $('accessEmail')?.value.trim(); if (!product || !email) { toast('Choose a pass and enter your email address.'); return; } try { const order = await json('/api/v1/public/access-payment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ election_id: state.election.id, product_id: product, email }) }); if (order.payment_url) location.href = order.payment_url; else throw new Error('Checkout is temporarily unavailable.'); } catch (e) { toast(e.message); } }
  function openAssignedPu() { if (!state.access?.assigned_pu_id) return; state.route = { level: 'pu', id: state.access.assigned_pu_id, name: 'Assigned Polling Unit', raceId: state.route.raceId }; state.routeScroll = 'drill'; state.workspaceDepth += 1; updateUrl(true); showDrillLoading('Opening assigned Polling Unit'); render(); }

  async function loadCampaigns() {
    try {
      let payload;
      try { payload = await json('/api/v1/public/campaigns.php'); }
      catch (_) { payload = await json('/assets/json/campaigns.json'); }
      state.campaigns = Array.isArray(payload) ? payload : (payload?.campaigns || []);
    } catch (_) { state.campaigns = []; }
  }

  function bindCampaigns(root = document) {
    clearInterval(state.campaignTimer); state.campaignTimer = null;
    root.querySelectorAll('.campaign-card img').forEach(image => { const failed = () => image.closest('.campaign-card')?.classList.add('image-failed'); image.addEventListener('error', failed, { once: true }); if (image.complete && !image.naturalWidth) failed(); });
    root.querySelectorAll('[data-campaign-open]').forEach(card => card.addEventListener('click', () => openCampaign(card.dataset.campaignOpen)));
    const impressionNodes = [...root.querySelectorAll('[data-campaign-impression]')];
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target.dataset.campaignImpression, key = `${location.pathname}${location.search}:${id}`;
        if (!state.campaignImpressions.has(key)) { state.campaignImpressions.add(key); sendCampaign('impression', id); }
        observer.unobserve(entry.target);
      }), { threshold: .55 });
      impressionNodes.forEach(node => observer.observe(node));
    }

    const rail = root.querySelector('[data-campaign-rail]'), track = rail?.querySelector('[data-campaign-track]'), cards = track ? [...track.children] : [];
    if (!rail || !track || cards.length < 2) return;
    const campaignCount = Math.max(1, Number(rail.dataset.campaignCount || cards.length / 2));
    let index = 0, paused = false, scrollFrame = 0, resetting = false;
    const dots = [...rail.querySelectorAll('[data-campaign-dot]')];
    const setActive = next => { index = next; const active = ((index % campaignCount) + campaignCount) % campaignCount; dots.forEach((dot, dotIndex) => dot.classList.toggle('active', dotIndex === active)); };
    const jump = next => { resetting = true; setActive(next); track.scrollTo({ left: cards[index].offsetLeft - track.offsetLeft, behavior: 'auto' }); requestAnimationFrame(() => { resetting = false; }); };
    const go = next => {
      if (next < 0) { jump(campaignCount); next = campaignCount - 1; }
      setActive(next);
      track.scrollTo({ left: cards[index].offsetLeft - track.offsetLeft, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (index >= campaignCount) setTimeout(() => { if (!paused) jump(index - campaignCount); }, 550);
    };
    rail.querySelector('[data-campaign-prev]')?.addEventListener('click', () => go(index - 1));
    rail.querySelector('[data-campaign-next]')?.addEventListener('click', () => go(index + 1));
    track.addEventListener('scroll', () => { if (resetting) return; cancelAnimationFrame(scrollFrame); scrollFrame = requestAnimationFrame(() => { const closest = cards.reduce((best, card, cardIndex) => Math.abs(card.offsetLeft - track.offsetLeft - track.scrollLeft) < best.distance ? { index: cardIndex, distance: Math.abs(card.offsetLeft - track.offsetLeft - track.scrollLeft) } : best, { index: 0, distance: Infinity }); setActive(closest.index); }); }, { passive: true });
    rail.addEventListener('pointerenter', () => { paused = true; }); rail.addEventListener('pointerleave', () => { paused = false; });
    rail.addEventListener('focusin', () => { paused = true; }); rail.addEventListener('focusout', () => { paused = false; });
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) state.campaignTimer = setInterval(() => { if (!paused && !document.hidden) go(index + 1); }, 5000);
  }

  function openCampaign(id) {
    const ad = state.campaigns.find(item => String(item.id) === String(id)); if (!ad) return;
    const destination = campaignUrl(ad), resolved = destination === '#' ? null : new URL(destination, location.origin);
    const external = resolved && resolved.origin !== location.origin && !/(^|\.)neis\.ng$/i.test(resolved.hostname);
    sendCampaign('click', id);
    if (external) { window.open(resolved.href, '_blank', 'noopener,noreferrer'); return; }
    let sheet = $('campaignSheet');
    if (!sheet) {
      sheet = document.createElement('div'); sheet.id = 'campaignSheet'; sheet.className = 'sheet campaign-sheet'; sheet.hidden = true;
      sheet.innerHTML = `<button class="sheet-shade" data-close-sheet type="button" aria-label="Close announcement"></button><section class="sheet-card campaign-sheet-card" role="dialog" aria-modal="true" aria-labelledby="campaignSheetTitle"><div class="sheet-grab"></div><header><span class="kicker">ANNOUNCEMENT</span><button class="close-btn" data-close-sheet type="button" aria-label="Close">&times;</button></header><div id="campaignSheetBody"></div></section>`;
      document.body.appendChild(sheet); sheet.querySelectorAll('[data-close-sheet]').forEach(button => button.addEventListener('click', closeSheets));
    }
    const modal = ad.modal || {}, image = campaignImage(ad), highlights = Array.isArray(modal.highlights) ? modal.highlights : [], cta = modal.primaryCta || {};
    $('campaignSheetBody').innerHTML = `${image ? `<img class="campaign-sheet-image" src="${esc(image)}" alt="${esc(ad.alt || ad.title || '')}">` : ''}<div class="campaign-sheet-content"><span class="campaign-sheet-tag">${esc(ad.tag || 'ANNOUNCEMENT')}</span><h2 id="campaignSheetTitle">${esc(ad.title || 'Platform announcement')}</h2>${modal.subtitle || ad.subtitle ? `<p class="campaign-sheet-subtitle">${esc(modal.subtitle || ad.subtitle)}</p>` : ''}${modal.description ? `<p>${esc(modal.description)}</p>` : ''}${highlights.length ? `<ul>${highlights.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}${modal.sponsor ? `<small class="campaign-sponsor">${modal.sponsorVerified ? '<b aria-hidden="true">&#10003;</b>' : ''}${esc(modal.sponsor)}</small>` : ''}${destination !== '#' ? `<a class="primary-btn campaign-cta" href="${esc(destination)}" target="_blank" rel="noopener noreferrer">${esc(cta.label || ad.ctaText || 'Learn more')}</a>` : ''}</div>`;
    openSheet('campaignSheet');
  }

  function sendCampaign(event, id) {
    if (!id) return; const body = new URLSearchParams({ event });
    if (event === 'click') body.set('campaign_id', id); else body.set('campaign_ids', JSON.stringify([id]));
    if (!navigator.sendBeacon?.('/api/v1/public/campaign_event', body)) fetch('/api/v1/public/campaign_event', { method: 'POST', body, keepalive: true, credentials: 'same-origin' }).catch(() => { });
  }

  function bindStaticEvents() {
    $('electionOpen').onclick = () => { renderElectionChoices(); openSheet('electionSheet'); }; $('electionSearch').oninput = e => renderElectionChoices(e.target.value);
    $('searchOpen').onclick = () => openSheet('searchSheet'); $('globalSearch').oninput = e => { clearTimeout(state.searchTimer); state.searchTimer = setTimeout(() => searchPortal(e.target.value), 180); };
    document.querySelectorAll('[data-close-sheet]').forEach(btn => btn.onclick = closeSheets); $('themeToggle').onclick = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    $('headerShare').onclick = openShareSheet;
    $('mobileMenuOpen').onclick = () => {
      const elName = state.election ? (state.election.label || state.election.name || '') : '';
      if (elName) { const el = $('mmenuElectionName'); if (el) el.textContent = elName; }
      openSheet('mobileMenuSheet');
    };
    document.querySelectorAll('[data-menu-share]').forEach(el => el.onclick = () => { closeSheets(); openShareSheet(); });
    document.querySelectorAll('[data-open-election-picker]').forEach(el => el.onclick = () => { closeSheets(); renderElectionChoices(); openSheet('electionSheet'); });
    $('tickerToggle').onclick = () => setTickerPaused(!state.tickerPaused);
    $('shareEmbedRace').onchange = updateEmbedCode; $('shareEmbedTheme').onchange = updateEmbedCode;
    $('shareCopyLink').onclick = () => copyShareValue('shareLinkUrl', 'Link copied.'); $('shareCopyEmbed').onclick = () => copyShareValue('shareEmbedCode', 'Embed code copied.');
    $('shareWhatsApp').onclick = () => openShareNetwork('whatsapp'); $('shareX').onclick = () => openShareNetwork('x'); $('shareFacebook').onclick = () => openShareNetwork('facebook');
    $('raceStrip').onclick = e => { const btn = e.target.closest('[data-race]'); if (btn) selectRace(btn.dataset.race); };
    $('raceBottomNav')?.addEventListener('click', e => { const btn = e.target.closest('[data-mobile-race]'); if (btn && !btn.hidden) selectRace(btn.dataset.mobileRace); });
    $('resultWorkspaceBack').onclick = goBack; $('resultWorkspaceClose').onclick = () => closeWorkspace(); $('resultWorkspaceShade').onclick = () => closeWorkspace();
    window.addEventListener('popstate', e => {
      const u = new URL(location.href);
      const urlRace = u.searchParams.get('race');
      if (urlRace && urlRace !== state.raceKey && schema[urlRace]) {
        state.raceKey = urlRace;
        state.race = schema[urlRace];
        renderRaceStrip();
      }
      const urlEid = Number(u.searchParams.get('election_id') || 0);
      if (urlEid && urlEid !== Number(state.election?.id)) {
        const found = state.elections.find(item => Number(item.id) === urlEid);
        if (found) {
          selectElection(found, false);
          return;
        }
      }
      if (!e.state?.route) {
        state.route = { level: 'overview', name: 'Nigeria' };
        state.history = [];
        closeWorkspace(false, false);
        updateDocumentTitle();
        render();
        return;
      }
      state.route = e.state.route;
      state.history = Array.isArray(e.state.trail) ? e.state.trail : [];
      state.workspaceDepth = Math.max(0, Number(e.state.workspaceDepth || 0));
      state.routeScroll = 'preserve';
      updateDocumentTitle();
      if (isWorkspaceRoute()) {
        showDrillLoading(`Opening ${state.route.name || 'result'}`);
        render();
      } else {
        closeWorkspace(false, false);
        render();
      }
    });
    window.addEventListener('resize', sizeTickerSegments, { passive: true });
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSheet('searchSheet'); return; }
      const openSheetEl = [...document.querySelectorAll('.sheet')].reverse().find(el => !el.hidden);
      if (openSheetEl) { if (e.key === 'Escape') { closeSheets(); return; } trapFocus(openSheetEl, e); return; }
      const workspace = $('resultWorkspace'); if (workspace && !workspace.hidden) { if (e.key === 'Escape') { closeWorkspace(); return; } trapFocus(workspace, e); }
    });
  }
  function electionShareUrl(race = state.raceKey, includeRoute = true) {
    const url = new URL(location.pathname, location.origin); url.searchParams.set('election_id', state.election?.id || ''); url.searchParams.set('race', race || 'president');
    if (includeRoute && race === state.raceKey && isWorkspaceRoute()) {
      const r = state.route; url.searchParams.set('level', r.level); if (r.id) url.searchParams.set('scope_id', r.id); if (r.zoneCode) url.searchParams.set('zone', r.zoneCode); if (r.raceId) url.searchParams.set('race_id', r.raceId); if (r.stateId) url.searchParams.set('state_id', r.stateId); if (r.name) url.searchParams.set('scope_name', r.name); if (r.code) url.searchParams.set('scope_code', r.code); if (r.stateName) url.searchParams.set('state_name', r.stateName); if (r.parentName) url.searchParams.set('parent_name', r.parentName); if (r.parentId) url.searchParams.set('parent_id', r.parentId); if (r.lgaName) url.searchParams.set('lga_name', r.lgaName); if (r.lgaId) url.searchParams.set('lga_id', r.lgaId); if (r.wardName) url.searchParams.set('ward_name', r.wardName); if (r.wardId) url.searchParams.set('ward_id', r.wardId);
    }
    return url.href;
  }
  function openShareSheet() {
    const races = uniqueRaces(state.races), select = $('shareEmbedRace');
    $('shareSheetTitle').textContent = electionName(state.election);
    $('shareLinkUrl').value = electionShareUrl();
    select.innerHTML = races.map(row => { const key = raceKey(row.race_type), label = schema[key]?.label || row.race_type; return `<option value="${esc(key)}" ${key === state.raceKey ? 'selected' : ''}>${esc(label)}</option>`; }).join('');
    $('shareEmbedTheme').value = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    updateEmbedCode(); openSheet('shareSheet');
  }
  function updateEmbedCode() { const race = $('shareEmbedRace').value || state.raceKey || 'president', theme = $('shareEmbedTheme').value || 'light', url = new URL('/embed.html', location.origin); url.searchParams.set('election_id', state.election?.id || ''); url.searchParams.set('race', race); url.searchParams.set('theme', theme); $('shareEmbedCode').value = `<iframe src="${url.href}" width="100%" height="320" style="border:0;border-radius:12px" loading="lazy" title="NEIS election results"></iframe>`; }
  async function copyShareValue(id, message) { const field = $(id); if (!field) return; try { await navigator.clipboard.writeText(field.value); } catch (_) { field.select(); document.execCommand('copy'); } toast(message); }
  function openShareNetwork(network) { const url = $('shareLinkUrl').value || electionShareUrl(), message = `Follow ${electionName(state.election)} ${schema[state.raceKey]?.label || 'results'} on NEIS.`; const target = network === 'whatsapp' ? `https://api.whatsapp.com/send?text=${encodeURIComponent(`${message} ${url}`)}` : network === 'x' ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${encodeURIComponent(url)}` : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`; window.open(target, '_blank', 'noopener,noreferrer'); }
  function initHeaderStatus() {
    const updateNetwork = () => { const badge = $('networkStatus'), online = navigator.onLine !== false; if (!badge) return; badge.classList.toggle('offline', !online); badge.querySelector('span').textContent = online ? 'Online' : 'Offline'; };
    const updateClock = () => { const clock = $('appClock'); if (clock) clock.textContent = new Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date()) + ' WAT'; };
    updateNetwork(); updateClock(); window.addEventListener('online', updateNetwork); window.addEventListener('offline', updateNetwork); setInterval(updateClock, 1000);
  }
  function applyTheme(theme) { document.documentElement.dataset.theme = theme; localStorage.setItem('neis-theme', theme); const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = theme === 'light' ? '#f4f8f5' : '#07130d'; }
  function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2600); }
  function renderFailure(message) { hideAppLoader(); clearDrillLoading(); setWorkspaceBackgroundInert(false); document.body.classList.remove('workspace-open', 'lightbox-modal-open'); document.body.style.overflow = ''; closeWorkspace(false, false); $('portalView').innerHTML = `<div class="page-loading"><span class="loader-mark">!</span><strong>We could not open this result</strong><small>${esc(message)}</small><button class="primary-btn" type="button" onclick="location.reload()">Try again</button></div>`; }

  document.addEventListener('DOMContentLoaded', init);
})(window, document);
