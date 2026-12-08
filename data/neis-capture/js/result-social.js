// NEIS result social proof and sharing.
// View collection goes directly to GA4. Public totals are read from static,
// cacheable shards so opening a result never writes to NEIS infrastructure.
(function () {
  'use strict';

  const contexts = new Map();
  const manifestPromises = new Map();
  const viewRecordedAt = new Map();

  const eyeIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>';
  const shareIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5"/></svg>';
  const downloadIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 19h14"/></svg>';
  const whatsappIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 11.6a8 8 0 0 1-11.8 7L4 20l1.4-4.1A8 8 0 1 1 20 11.6Z"/><path d="M8.3 7.8c.4 3.8 2.4 5.8 6.2 6.3l1.1-1.4-2.1-1-1 1c-1.4-.6-2.5-1.7-3.1-3.1l1-1-1-2.1-1.1 1.3Z"/></svg>';
  const facebookIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M13.7 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5H17V4.1c-.8-.1-1.6-.2-2.4-.2-2.4 0-4.1 1.5-4.1 4.2V10H8v3h2.5v8h3.2Z"/></svg>';
  const xIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M5.2 4h3.9l3.6 4.9L17 4h1.8l-5.3 6.2L19.4 20h-3.9l-4-5.4L6.8 20H5l5.7-6.7L5.2 4Zm3 1.4L16.3 18h1.9L10.1 5.4H8.2Z"/></svg>';
  const instagramIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>';

  function clean(value) {
    return String(value == null ? '' : value).trim();
  }

  function slug(value) {
    return clean(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'result';
  }

  function number(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
  }

  function counterKey(contentKey) {
    if (contentKey.length <= 291) return contentKey;
    let first = 5381;
    let second = 2166136261;
    for (let index = 0; index < contentKey.length; index++) {
      const code = contentKey.charCodeAt(index);
      first = ((first * 33) + code) >>> 0;
      second = Math.imul(second ^ code, 16777619) >>> 0;
    }
    return `h:${first.toString(36)}:${second.toString(36)}`;
  }

  function resultStatus(value, reportingPct, totalVotes, level) {
    const status = clean(value).toLowerCase().replace(/[_-]+/g, ' ');
    if (status.includes('declar')) return { key: 'declared', label: 'DECLARED' };
    if (status.includes('collat') || status.includes('progress')) return { key: 'collating', label: 'COLLATION IN PROGRESS' };
    if (status === 'live') return reportingPct > 0 || totalVotes > 0
      ? { key: 'collating', label: 'COLLATION IN PROGRESS' }
      : { key: 'voting', label: 'VOTING IN PROGRESS' };
    if (status.includes('complete')) return { key: 'reported', label: 'RESULT COMPLETE' };
    if (status.includes('upcoming') || status.includes('pre election')) return { key: 'upcoming', label: 'PRE-ELECTION' };
    if (level === 'pu' && totalVotes > 0) return { key: 'reported', label: 'PU RESULT REPORTED' };
    if (reportingPct >= 100) return { key: 'reported', label: 'REPORTING COMPLETE' };
    if (reportingPct > 0 || totalVotes > 0) return { key: 'collating', label: 'COLLATION IN PROGRESS' };
    return { key: 'pending', label: 'AWAITING RESULTS' };
  }

  function normalize(raw) {
    const app = window.NEISApp || {};
    const activeElection = app.activeElection || {};
    const electionId = clean(raw.electionId || app.getActiveElectionId?.() || app.activeElection?.id);
    const selectedElection = (app.formattedElections || []).find(election => String(election.id) === electionId) || {};
    const level = ['race', 'zone', 'state', 'lga', 'ward', 'pu'].includes(raw.level) ? raw.level : 'race';
    const raceId = clean(raw.raceId || raw.race_id || window.__NEIS_DETAIL_CONTEXT?.raceId);
    const scopeId = clean(raw.scopeId || raw.id || (level === 'race' ? raceId : '')) || slug(raw.title);
    const contentKey = `e:${electionId || 'current'}:r:${raceId || slug(raw.raceType || raw.title)}:${level}:${scopeId}`;
    const reportingPct = Math.max(0, Math.min(100, Number(raw.reportingPct ?? raw.stats?.reportingPct) || 0));
    const totalVotes = number(raw.totalVotes ?? raw.stats?.valid ?? raw.stats?.totalVotes);
    const candidates = (Array.isArray(raw.candidates) ? raw.candidates : []).map(candidate => ({
      name: clean(candidate.name || candidate.full_name) || 'Candidate',
      party: clean(candidate.party) || '—',
      runningMate: clean(candidate.running_mate || candidate.runningMate || candidate.running_mate_name),
      isIncumbent: Boolean(candidate.is_incumbent || candidate.isIncumbent || candidate.incumbent),
      partyFull: clean(candidate.party_full || candidate.party_name
        || (typeof partyFull === 'function' ? partyFull(candidate.party) : '')
        || window.NEIS_DATA?.PARTIES?.[candidate.party]?.full),
      votes: number(candidate.votes),
      pct: Math.max(0, Math.min(100, Number(candidate.pct) || 0)),
      color: clean(candidate.color || candidate.party_color
        || (typeof partyColor === 'function' ? partyColor(candidate.party) : '')
        || window.NEIS_DATA?.PARTIES?.[candidate.party]?.color) || '#087443',
      photo: clean(candidate.photo || candidate.photo_url),
      partyLogo: clean(candidate.partyLogo || candidate.party_logo || candidate.logo || candidate.logo_url
        || (typeof partyLogo === 'function' ? partyLogo(candidate.party) : '')
        || (candidate.party ? `/assets/img/parties/${encodeURIComponent(String(candidate.party).toLowerCase())}.svg` : ''))

    })).sort((a, b) => b.votes - a.votes);
    const statusSource = typeof raw.status === 'object' ? (raw.status.key || raw.status.label) : raw.status;
    const status = resultStatus(statusSource || raw.raceStatus || raw.stats?.raceStatus || raw.electionStatus || raw.stats?.electionStatus, reportingPct, totalVotes, level);
    const electionYear = clean(raw.electionYear || raw.election_year || activeElection.year || clean(activeElection.election_date || activeElection.date).slice(0, 4));
    let electionName = clean(raw.electionName || raw.election_name || selectedElection.label || activeElection.label || activeElection.name);
    if (electionName && electionYear && !new RegExp(`\\b${electionYear}\\b`).test(electionName)) electionName = `${electionYear} ${electionName}`;
    const coverageSource = raw.coverage || {};
    const coverage = {
      registered: number(coverageSource.registered || coverageSource.totalRegistered),
      lgas: number(coverageSource.lgas),
      wards: number(coverageSource.wards),
      pus: number(coverageSource.pus || coverageSource.pollingUnits)
    };
    return {
      electionId, level, raceId, scopeId, contentKey, counterKey: counterKey(contentKey),
      raceType: clean(raw.raceType || window.__NEIS_DETAIL_CONTEXT?.raceType || app.currentRace),
      scopeLabel: clean(raw.scopeLabel || raw.scope_label),
      title: clean(raw.title) || 'Election result',
      subtitle: clean(raw.subtitle),
      geography: clean(raw.geography || raw.geographyPath || raw.geography_path),
      raceName: clean(raw.raceName || raw.race_name || raw.raceLabel || raw.race_label || raw.subtitle),
      electionName,
      reportingPct, totalVotes, status, coverage,
      isSeatSummary: Boolean(raw.isSeatSummary),
      chamberSummary: raw.chamberSummary || null,
      candidates
    };
  }

  function slot(raw) {
    const context = normalize(raw || {});
    contexts.set(context.contentKey, context);
    return `<div class="result-social-slot" data-result-social-key="${context.contentKey}"></div>`;
  }

  function manifestBucket(contentKey) {
    let hash = 5381;
    const bytes = new TextEncoder().encode(contentKey);
    for (let index = 0; index < bytes.length; index++) hash = ((hash * 33) + bytes[index]) % 256;
    return String(hash).padStart(3, '0');
  }

  async function getManifest(key) {
    const bucket = manifestBucket(key);
    const minute = Math.floor(Date.now() / 60000);
    const requestKey = `${bucket}:${minute}`;
    if (!manifestPromises.has(requestKey)) {
      if (manifestPromises.size > 32) manifestPromises.clear();
      // Version once per minute: every visitor shares the same CDN object for
      // that minute, while an older edge object can never serve indefinitely.
      manifestPromises.set(requestKey, fetch(`/assets/json/result-views/${bucket}.json?m=${minute}`, { credentials: 'same-origin', cache: 'no-store' })
        .then(response => response.ok ? response.json() : { counts: {} })
        .catch(() => ({ counts: {} })));
    }
    return manifestPromises.get(requestKey);
  }

  function formatViews(value) {
    const views = number(value);
    return views >= 100000
      ? new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 }).format(views)
      : views.toLocaleString('en-NG');
  }

  function recordView(context) {
    if (/^(localhost|127\.0\.0\.1|::1)$/.test(window.location.hostname)) return;
    if (typeof window.gtag !== 'function') return;
    const now = Date.now();
    if (now - (viewRecordedAt.get(context.contentKey) || 0) < 10000) return;
    window.gtag('event', 'result_view', {
      page_title: `NEISVIEW|${context.counterKey}`,
      content_type: context.level,
      content_id: context.contentKey,
      election_id: context.electionId,
      race_id: context.raceId,
      result_level: context.level,
      transport_type: 'beacon'
    });
    viewRecordedAt.set(context.contentKey, now);
  }

  function shareUrl(context) {
    const url = new URL(window.location.href);
    url.searchParams.set('election_id', context.electionId || window.NEISApp?.getActiveElectionId?.() || '');
    if (context.raceType) url.searchParams.set('race', context.raceType === 'presidential' ? 'president' : context.raceType === 'gubernatorial' ? 'governor' : context.raceType === 'senatorial' ? 'senate' : context.raceType);
    if (document.getElementById('resultWorkspace')) {
      url.searchParams.delete('result');
      ['race_id', 'zone_id', 'state_id', 'lga_id', 'ward_id', 'pu_id'].forEach(key => {
        if (!['race_id', 'state_id', 'lga_id', 'ward_id'].includes(key) || !url.searchParams.has('level')) url.searchParams.delete(key);
      });
      if (context.raceId && !url.searchParams.has('race_id') && context.level !== 'race') url.searchParams.set('race_id', context.raceId);
      url.hash = '';
      return url.toString();
    }
    url.searchParams.set('result', context.level);
    if (context.raceId) url.searchParams.set('race_id', context.raceId);
    url.searchParams.set(`${context.level}_id`, context.scopeId);
    url.hash = 'results';
    return url.toString();
  }

  function renderActions(target, context, record = false) {
    target.dataset.resultSocialMounted = '1';
    target.innerHTML = `<div class="result-social-actions" aria-label="Result views and sharing">
      <div class="result-view-count" title="Views of this result">${eyeIcon}<strong>0</strong><span>views</span></div>
      <button type="button" class="result-share-button">${shareIcon}<span>Share</span></button>
    </div>`;
    const countBox = target.querySelector('.result-view-count');
    const count = countBox?.querySelector('strong');
    const refreshCount = () => getManifest(context.counterKey).then(manifest => {
      if (!target.isConnected) return;
      const value = number(manifest?.counts?.[context.counterKey] ?? manifest?.[context.counterKey] ?? 0);
      if (count) count.textContent = formatViews(value);
    });
    refreshCount();
    target.querySelector('.result-share-button')?.addEventListener('click', () => openShare(context));
    if (record) {
      recordView(context);
      window.setTimeout(refreshCount, 75000);
    }
  }

  function headerFor(target) {
    const detail = target.closest('#detailPanel');
    if (detail) return detail.querySelector('#detailPanelHeader');
    const ward = target.closest('.neis-ward-sheet');
    if (ward) return ward.querySelector('.neis-ward-sheet-header');
    const pu = target.closest('.neis-pu-sheet');
    return pu?.querySelector('.neis-pu-sheet-header') || null;
  }

  function syncHeader(target, context) {
    const header = headerFor(target);
    if (!header) return;
    header.querySelector('.result-social-header-slot')?.remove();
    const headerSlot = document.createElement('div');
    headerSlot.className = 'result-social-header-slot';
    const close = header.querySelector('.panel-close-btn,.neis-ward-sheet-close,.neis-pu-sheet-close');
    header.insertBefore(headerSlot, close || null);
    renderActions(headerSlot, context, false);
  }

  function clearHeader(scope) {
    scope?.querySelector?.('.result-social-header-slot')?.remove();
  }

  function mount(target, raw) {
    if (!target || target.dataset.resultSocialMounted === '1') return;
    const context = normalize(raw || contexts.get(target.dataset.resultSocialKey) || {});
    contexts.set(context.contentKey, context);
    renderActions(target, context, true);
    syncHeader(target, context);
  }

  function hydrate(root, raw) {
    const scope = root?.querySelectorAll ? root : document;
    scope.querySelectorAll('.result-social-slot:not([data-result-social-mounted="1"])').forEach(target => mount(target, raw));
  }

  function roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function fitText(ctx, text, maxWidth, startSize, weight) {
    let size = startSize;
    do {
      ctx.font = `${weight || 700} ${size}px "Plus Jakarta Sans", Arial, sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    } while (size > 24);
    return size;
  }

  function ellipsize(ctx, value, maxWidth) {
    const text = clean(value);
    if (ctx.measureText(text).width <= maxWidth) return text;
    let shortened = text;
    while (shortened.length > 1 && ctx.measureText(shortened + '…').width > maxWidth) shortened = shortened.slice(0, -1);
    return shortened + '…';
  }

  async function loadImage(source) {
    if (!source) return null;
    try {
      const isSvg = /\.svg(\?|$)/i.test(source) || source.includes('/party-logo');

      /* Same-origin or party-logo SVG/image: fetch and convert to ObjectURL blob to prevent canvas tainting */
      if (isSvg || source.startsWith('/') || source.startsWith(window.location.origin)) {
        try {
          const response = await fetch(source, { credentials: 'same-origin' });
          if (response.ok) {
            const contentType = response.headers.get('content-type') || '';
            if (contentType.includes('svg') || /\.svg(\?|$)/i.test(source)) {
              let svg = await response.text();
              svg = svg.replace(/<svg([^>]*)>/i, (m, attrs) =>
                `<svg${attrs.replace(/\b(width|height)\s*=\s*["'][^"']*["']/gi, '')} width="512" height="512">`);
              const blob = new Blob([svg], { type: 'image/svg+xml' });
              const blobUrl = URL.createObjectURL(blob);
              return await new Promise(resolve => {
                const img = new Image();
                img.onload  = () => { URL.revokeObjectURL(blobUrl); resolve(img); };
                img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
                img.src = blobUrl;
              });
            } else {
              const blob = await response.blob();
              const blobUrl = URL.createObjectURL(blob);
              return await new Promise(resolve => {
                const img = new Image();
                img.onload  = () => { URL.revokeObjectURL(blobUrl); resolve(img); };
                img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
                img.src = blobUrl;
              });
            }
          }
        } catch (_) {}
      }

      /* External images: load via standard Image with crossOrigin='anonymous'. */
      return await new Promise(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload  = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = source;
      });
    } catch (_) {
      return null;
    }
  }

  async function loadPartyLogo(candidate) {
    if (!candidate) return null;
    if (candidate.party && candidate.party !== '—') {
      const proxied = await loadImage(`/api/v1/public/party-logo?party=${encodeURIComponent(candidate.party)}`);
      if (proxied) return proxied;
    }
    if (candidate.partyLogo) {
      const direct = await loadImage(candidate.partyLogo);
      if (direct) return direct;
    }
    if (candidate.party && candidate.party !== '—') {
      const local = await loadImage(`/assets/img/parties/${encodeURIComponent(String(candidate.party).toLowerCase())}.svg`);
      if (local) return local;
    }
    return null;
  }

  function drawContainedImage(ctx, image, x, y, width, height) {
    /* Guard: SVGs without intrinsic dimensions report naturalWidth/Height=0.
       Fall back to the target slot size so division never produces NaN/Inf. */
    const nw = image.naturalWidth  || width;
    const nh = image.naturalHeight || height;
    const scale = Math.min(width / nw, height / nh);
    const dw = nw * scale;
    const dh = nh * scale;
    ctx.drawImage(image, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh);
  }

  function drawCandidateWithBadge(ctx, image, partyLogoImage, candidate, x, y, size, palette) {
    // 1. Candidate Avatar Circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    if (image) {
      const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      ctx.drawImage(image, x + (size - width) / 2, y + (size - height) / 2, width, height);
    } else {
      ctx.fillStyle = candidate.color || palette.green;
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.font = `750 ${Math.round(size * 0.36)}px "Plus Jakarta Sans", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const initials = (candidate.name || '').split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '•';
      ctx.fillText(initials, x + size / 2, y + size / 2);
    }
    ctx.restore();

    // Ring stroke around avatar
    ctx.save();
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Embedded Party Badge at bottom-right (Matches Candidate Standings UI)
    const party = clean(candidate.party);
    if (party && party !== '—') {
      const badgeDiameter = Math.round(size * 0.38); // 30px for 78px; 17px for 44px
      const badgeRadius = badgeDiameter / 2;
      const badgeCenterX = x + size - badgeRadius + 2;
      const badgeCenterY = y + size - badgeRadius + 2;

      // Outer white disk with subtle shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 1.5;
      ctx.beginPath();
      ctx.arc(badgeCenterX, badgeCenterY, badgeRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      // Thin border around badge
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(badgeCenterX, badgeCenterY, badgeRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Inner party logo circle (clipped)
      const innerRadius = badgeRadius - 1.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(badgeCenterX, badgeCenterY, innerRadius, 0, Math.PI * 2);
      ctx.clip();

      if (partyLogoImage) {
        const nw = partyLogoImage.naturalWidth || (innerRadius * 2);
        const nh = partyLogoImage.naturalHeight || (innerRadius * 2);
        const scale = Math.min((innerRadius * 2) / nw, (innerRadius * 2) / nh);
        const dw = nw * scale;
        const dh = nh * scale;
        ctx.drawImage(partyLogoImage, badgeCenterX - dw / 2, badgeCenterY - dh / 2, dw, dh);
      } else {
        const partyColor = candidate.color || palette.green;
        ctx.fillStyle = partyColor;
        ctx.fillRect(badgeCenterX - innerRadius, badgeCenterY - innerRadius, innerRadius * 2, innerRadius * 2);
        ctx.fillStyle = '#ffffff';
        const fontSize = Math.max(7, Math.round(innerRadius * 0.72));
        ctx.font = `850 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(party.slice(0, 3).toUpperCase(), badgeCenterX, badgeCenterY);
      }
      ctx.restore();
    }
  }

  async function createCard(context) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 630;
    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    /* ── Colour palette ─────────────────────────────────────────────────── */
    const palette = isDark ? {
      bg0: '#05110c', bg1: '#0b1f16',
      surface: '#0f2a1e', panelBg: '#112d21',
      ink: '#f0fff6', muted: '#8aab98', faint: '#4d6e5e',
      line: '#1d3c2d', green: '#2fd47e', greenMid: '#1db866',
      greenDim: 'rgba(47,212,126,0.12)', greenGlow: 'rgba(47,212,126,0.28)',
      track: '#1b3929', gold: '#f5c518', spotlight: 'rgba(10,200,100,0.07)'
    } : {
      bg0: '#f2f8f4', bg1: '#e8f2ec',
      surface: '#ffffff', panelBg: '#fdfffe',
      ink: '#0f2118', muted: '#5d7368', faint: '#9aada2',
      line: '#d6e8dc', green: '#087443', greenMid: '#0a9354',
      greenDim: 'rgba(8,116,67,0.08)', greenGlow: 'rgba(8,116,67,0.20)',
      track: '#dae8e0', gold: '#d97706', spotlight: 'rgba(8,116,67,0.06)'
    };

    /* ── Background: gradient + radial spotlight ─────────────────────────── */
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
    bgGrad.addColorStop(0, palette.bg0);
    bgGrad.addColorStop(1, palette.bg1);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    const spotlight = ctx.createRadialGradient(240, 0, 0, 240, 0, 580);
    spotlight.addColorStop(0, palette.spotlight);
    spotlight.addColorStop(1, 'transparent');
    ctx.fillStyle = spotlight;
    ctx.fillRect(0, 0, 1200, 630);

    /* Dot-grid texture */
    ctx.save();
    ctx.globalAlpha = isDark ? 0.055 : 0.038;
    ctx.fillStyle = palette.green;
    for (let gx = 24; gx < 1200; gx += 28) {
      for (let gy = 24; gy < 630; gy += 28) {
        ctx.beginPath(); ctx.arc(gx, gy, 1.1, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    /* ── Brand header strip ──────────────────────────────────────────────── */
    const headerGrad = ctx.createLinearGradient(0, 0, 0, 94);
    headerGrad.addColorStop(0, isDark ? 'rgba(47,212,126,0.06)' : 'rgba(8,116,67,0.045)');
    headerGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, 1200, 94);

    const logo = await loadImage('/assets/img/Neis_Logo.svg');
    if (logo) ctx.drawImage(logo, 50, 13, 66, 66);
    else {
      ctx.fillStyle = palette.green;
      ctx.font = '800 28px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('NEIS', 58, 58);
    }
    ctx.fillStyle = palette.green;
    ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('NIGERIA ELECTION INTELLIGENCE SYSTEM', 130, 43);
    ctx.fillStyle = palette.muted;
    ctx.font = '500 11.5px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('neis.ng  ·  Independent PVT Tracking Platform', 130, 64);

    /* Status badge with glow shadow */
    const statusPalette = context.status.key === 'declared' || context.status.key === 'reported'
      ? { bg: palette.green, ink: isDark ? '#041a0e' : '#ffffff', glow: palette.greenGlow }
      : context.status.key === 'collating'
        ? { bg: isDark ? '#c98a0c' : '#f0aa28', ink: '#1c0f00', glow: 'rgba(240,170,40,0.30)' }
        : { bg: palette.track, ink: palette.muted, glow: 'transparent' };

    ctx.font = '750 12px "Plus Jakarta Sans", Arial, sans-serif';
    const statusWidth = Math.max(118, ctx.measureText(context.status.label).width + 36);
    const statusX = 1148 - statusWidth; const statusY = 27; const statusH = 34;
    ctx.save();
    ctx.shadowColor = statusPalette.glow; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
    roundRect(ctx, statusX, statusY, statusWidth, statusH, 17);
    ctx.fillStyle = statusPalette.bg; ctx.fill();
    ctx.restore();
    ctx.fillStyle = statusPalette.ink; ctx.textAlign = 'center';
    ctx.fillText(context.status.label, statusX + statusWidth / 2, statusY + 21);
    ctx.textAlign = 'left';

    /* Thin separator under header */
    ctx.strokeStyle = palette.line; ctx.lineWidth = 1; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(50, 96); ctx.lineTo(1150, 96); ctx.stroke();
    ctx.globalAlpha = 1;

    /* ── Title zone ──────────────────────────────────────────────────────── */
    const levelKickers = { race: 'NATIONAL', zone: 'GEOPOLITICAL ZONE', state: 'STATE', lga: 'LOCAL GOVERNMENT AREA', ward: 'WARD', pu: 'POLLING UNIT' };
    const kicker = context.scopeLabel || levelKickers[context.level] || 'ELECTION';
    ctx.fillStyle = palette.green;
    ctx.beginPath(); ctx.arc(54, 122, 4, 0, Math.PI * 2); ctx.fill();
    ctx.font = '700 12px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(kicker, 66, 127);

    const selectedRaceName = clean(context.raceName).replace(/^\d{4}\s+/, '').trim();
    const cardTitle = context.level === 'race' && clean(context.title).toLowerCase() === 'nigeria' && selectedRaceName
      ? `${context.title} ${selectedRaceName}`
      : context.title;
    fitText(ctx, cardTitle, 1090, 43, 750);
    ctx.fillStyle = palette.ink; ctx.fillText(cardTitle, 50, 168);

    const cardMeta = [context.level === 'race' ? '' : context.electionName, context.subtitle]
      .filter((v, i, arr) => v && !arr.slice(0, i).includes(v)).join(' · ');
    if (cardMeta) {
      fitText(ctx, cardMeta, 1060, 20, 500);
      ctx.fillStyle = palette.muted; ctx.fillText(cardMeta, 50, 192);
    }

    /* ── Candidate panel ─────────────────────────────────────────────────── */
    /* Canvas layout with 5 rows:
       panelY=200 panelH=316 → panelBottom=516
       header row 30px → rowsStart=230 → 5×57px=285 → rowsEnd=515 ✓ */
    const panelX = 48; const panelY = 200; const panelW = 1104; const panelH = 316; const panelR = 18;
    const leaders = context.candidates.slice(0, 5);

    /* Panel drop shadow */
    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(0,0,0,0.45)' : 'rgba(15,40,24,0.13)';
    ctx.shadowBlur = 28; ctx.shadowOffsetY = 8;
    roundRect(ctx, panelX, panelY, panelW, panelH, panelR);
    ctx.fillStyle = palette.panelBg; ctx.fill();
    ctx.restore();
    /* Panel border */
    roundRect(ctx, panelX, panelY, panelW, panelH, panelR);
    ctx.strokeStyle = palette.line; ctx.lineWidth = 1.5; ctx.stroke();

    if (leaders.length) {
      const candidateCount = leaders.length;
      const maxVotes = Math.max(1, leaders[0].votes);
      const rowH = Math.floor((panelH - 34) / candidateCount); /* ~56px for 5 rows */

      /* ── Single column header row ──────────────────────────────────────── */
      ctx.fillStyle = palette.faint;
      ctx.font = '700 9px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(`CANDIDATE  ·  TOP ${candidateCount} BY VOTES`, panelX + 70, panelY + 20);
      ctx.textAlign = 'right';
      ctx.fillText('VOTES · SHARE', panelX + panelW - 14, panelY + 20);
      ctx.textAlign = 'left';
      ctx.strokeStyle = palette.line; ctx.lineWidth = 0.85; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(panelX + 12, panelY + 28); ctx.lineTo(panelX + panelW - 12, panelY + 28); ctx.stroke();
      ctx.globalAlpha = 1;

      const visuals = await Promise.all(leaders.map(async candidate => {
        const [photo, partyLogo] = await Promise.all([
          candidate.photo ? loadImage(candidate.photo) : Promise.resolve(null),
          loadPartyLogo(candidate)
        ]);
        return { photo, partyLogo };
      }));

      leaders.forEach((candidate, index) => {
        const rowY = panelY + 34 + index * rowH;
        const centerY = rowY + Math.floor(rowH / 2);
        const isLeader = index === 0;

        /* ── Sizing & positions ───────────────────────────────────────────── */
        const photoSize = 42;
        const photoX    = panelX + 14;
        const photoY    = centerY - photoSize / 2;
        const nameX     = photoX + photoSize + 12;

        /* Vote bar column */
        const barX = 468; const barW = 400; const barH = 8;
        const barY = centerY - Math.floor(barH / 2);

        /* ── Leading row highlight + accent bar ───────────────────────────── */
        if (isLeader) {
          ctx.save();
          ctx.globalAlpha = isDark ? 0.055 : 0.04;
          ctx.fillStyle = palette.green;
          ctx.fillRect(panelX + 2, rowY, panelW - 4, rowH);
          ctx.restore();
          ctx.save();
          ctx.shadowColor = palette.greenGlow; ctx.shadowBlur = 5;
          ctx.fillStyle = palette.green;
          roundRect(ctx, panelX + 2, rowY + 5, 4, rowH - 10, 2); ctx.fill();
          ctx.restore();
        }

        /* ── Candidate photo with embedded circular party badge ───────────── */
        drawCandidateWithBadge(ctx, visuals[index].photo, visuals[index].partyLogo, candidate, photoX, photoY, photoSize, palette);

        /* ── Candidate name + tags ────────────────────────────────────────── */
        ctx.font = '650 14px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillStyle = palette.ink;
        const nameMaxW = isLeader ? 210 : 255;
        const nameLabel = ellipsize(ctx, candidate.name, nameMaxW);
        const nameBaseY = centerY - 5;
        ctx.fillText(nameLabel, nameX, nameBaseY);

        /* WINNER / LEADING chip */
        if (isLeader) {
          const nameTextW = ctx.measureText(nameLabel).width;
          const badgeLabel = context.status.key === 'declared' ? '✓ WINNER' : '⬆ LEADING';
          ctx.font = '750 8px "Plus Jakarta Sans", Arial, sans-serif';
          const chipW = ctx.measureText(badgeLabel).width + 12;
          const chipX = nameX + nameTextW + 8;
          const chipY = nameBaseY - 11;
          if (chipX + chipW < barX - 6) {
            roundRect(ctx, chipX, chipY, chipW, 14, 4);
            ctx.fillStyle = palette.green; ctx.fill();
            ctx.fillStyle = isDark ? '#04130a' : '#ffffff';
            ctx.fillText(badgeLabel, chipX + 6, chipY + 10);
          }
        }

        /* Party Pill under Candidate Name */
        const partyColor = candidate.color || palette.green;
        const partyPillY = centerY + 12;
        ctx.font = '750 9px "Plus Jakarta Sans", Arial, sans-serif';
        const partyAbbrev = clean(candidate.party);
        const partyPillW = Math.max(28, ctx.measureText(partyAbbrev).width + 12);
        roundRect(ctx, nameX, partyPillY - 9, partyPillW, 14, 4);
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'; ctx.fill();
        ctx.strokeStyle = partyColor; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = partyColor;
        ctx.fillText(partyAbbrev, nameX + 6, partyPillY + 1);

        if (candidate.runningMate) {
          ctx.font = '500 9px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillStyle = palette.muted;
          const mateW = barX - nameX - partyPillW - 14;
          if (mateW > 60) {
            ctx.fillText(ellipsize(ctx, `Mate: ${candidate.runningMate}`, mateW), nameX + partyPillW + 6, partyPillY + 1);
          }
        }

        /* ── Gradient vote bar (party colour → accent) ────────────────────── */
        const barFill = Math.max(0.022, candidate.votes / maxVotes) * barW;

        /* Track */
        ctx.fillStyle = palette.track;
        roundRect(ctx, barX, barY, barW, barH, 4); ctx.fill();

        /* Gradient fill using party colour */
        const barGrad = ctx.createLinearGradient(barX, 0, barX + barFill, 0);
        barGrad.addColorStop(0, partyColor);
        barGrad.addColorStop(1, partyColor);
        ctx.fillStyle = barGrad;
        roundRect(ctx, barX, barY, barFill, barH, 4); ctx.fill();

        /* Shimmer */
        ctx.save();
        ctx.globalAlpha = 0.20;
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, barX, barY, barFill, barH / 2, 4); ctx.fill();
        ctx.restore();

        /* ── Vote count + percentage ──────────────────────────────────────── */
        const voteVal = candidate.votes > 0
          ? candidate.votes.toLocaleString('en-NG')
          : `${candidate.pct.toFixed(1)}%`;
        ctx.fillStyle = palette.ink;
        ctx.font = isLeader ? '750 17px "Plus Jakarta Sans", Arial, sans-serif' : '600 14px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(voteVal, 1140, centerY + 2);
        if (candidate.pct > 0 && candidate.votes > 0) {
          ctx.fillStyle = isLeader ? palette.green : palette.muted;
          ctx.font = '600 9.5px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText(`${candidate.pct.toFixed(1)}%`, 1140, centerY + 15);
        }
        ctx.textAlign = 'left';

        /* ── Row divider ─────────────────────────────────────────────────── */
        if (index < candidateCount - 1) {
          ctx.strokeStyle = palette.line; ctx.lineWidth = 0.75; ctx.globalAlpha = 0.4;
          ctx.beginPath();
          ctx.moveTo(panelX + 12, rowY + rowH);
          ctx.lineTo(panelX + panelW - 12, rowY + rowH);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });

    } else {
      /* No candidates fallback */
      ctx.fillStyle = palette.ink;
      ctx.font = '700 28px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(`${context.reportingPct.toFixed(1)}% PUs reporting`, panelX + 40, panelY + panelH / 2 - 10);
      ctx.fillStyle = palette.muted;
      ctx.font = '500 18px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('Open NEIS for the complete verified breakdown.', panelX + 40, panelY + panelH / 2 + 26);
    }

    /* ── Footer zone ─────────────────────────────────────────────────────── */
    const footerTop = panelY + panelH + 14; /* ≈530 */

    /* Fade separator */
    const sepGrad = ctx.createLinearGradient(50, 0, 1150, 0);
    sepGrad.addColorStop(0, 'transparent');
    sepGrad.addColorStop(0.12, palette.line);
    sepGrad.addColorStop(0.88, palette.line);
    sepGrad.addColorStop(1, 'transparent');
    ctx.strokeStyle = sepGrad; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(50, footerTop); ctx.lineTo(1150, footerTop); ctx.stroke();

    /* Left: bold metric */
    const footerMetric = context.level === 'pu'
      ? context.totalVotes.toLocaleString('en-NG')
      : `${context.reportingPct.toFixed(1)}%`;
    const footerLabel = context.level === 'pu' ? 'VALID VOTES' : 'PUs REPORTING';

    ctx.fillStyle = palette.green;
    ctx.font = '800 21px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(footerMetric, 50, footerTop + 28);
    ctx.fillStyle = palette.muted;
    ctx.font = '600 9.5px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(footerLabel, 50, footerTop + 43);

    /* Right: neis.ng wordmark + timestamp */
    ctx.fillStyle = palette.green;
    ctx.font = '800 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('neis.ng', 1150, footerTop + 28);
    ctx.fillStyle = palette.muted;
    ctx.font = '400 10px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`Snapshot · ${new Date().toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}`, 1150, footerTop + 43);
    ctx.textAlign = 'left';

    /* Disclaimer */
    ctx.fillStyle = palette.faint;
    ctx.font = '400 11px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('Disclaimer: NEIS is an independent Parallel Vote Tabulation (PVT) tracking platform. Data shown is unofficial.', 50, footerTop + 63);
    ctx.fillText('Final and official declarations remain the exclusive statutory authority of INEC.', 50, footerTop + 80);

    return canvas;
  }

  async function createPortraitCard(context) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const palette = isDark ? {
      bg: '#06150d', surface: '#0c2417', panel: '#102b1d', ink: '#f4fff8', muted: '#a4bbad',
      faint: '#759080', line: '#284635', green: '#45d88a', track: '#1e3b2a'
    } : {
      bg: '#eef6f1', surface: '#ffffff', panel: '#f8fcf9', ink: '#10251a', muted: '#60786b',
      faint: '#81968a', line: '#cfe2d6', green: '#07864b', track: '#deebe3'
    };
    const leaders = context.candidates.slice(0, 5);
    const showStandings = ['collating', 'declared', 'reported'].includes(context.status.key)
      && (context.totalVotes > 0 || context.reportingPct > 0);
    const maxVotes = Math.max(1, ...leaders.map(candidate => candidate.votes));
    const levelLabel = context.scopeLabel || ({ race: 'NATIONAL', zone: 'GEOPOLITICAL ZONE', state: 'STATE', lga: 'LOCAL GOVERNMENT AREA', ward: 'WARD', pu: 'POLLING UNIT' })[context.level] || 'ELECTION';

    const drawTextLines = (value, x, y, maxWidth, lineHeight, maxLines) => {
      const words = clean(value).split(/\s+/).filter(Boolean);
      const lines = [];
      let line = '';
      words.forEach(word => {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > maxWidth && lines.length < maxLines - 1) {
          lines.push(line);
          line = word;
        } else line = next;
      });
      if (line) lines.push(line);
      lines.slice(0, maxLines).forEach((item, index) => {
        const label = index === maxLines - 1 ? ellipsize(ctx, item, maxWidth) : item;
        ctx.fillText(label, x, y + index * lineHeight);
      });
      return Math.min(lines.length, maxLines);
    };

    const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
    bg.addColorStop(0, palette.bg);
    bg.addColorStop(1, isDark ? '#0a2116' : '#e4f1e8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.save();
    ctx.globalAlpha = isDark ? .05 : .035;
    ctx.fillStyle = palette.green;
    for (let x = 24; x < 1080; x += 30) for (let y = 24; y < 1350; y += 30) {
      ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    const logo = await loadImage('/assets/img/Neis_Logo.svg');
    if (logo) drawContainedImage(ctx, logo, 52, 22, 76, 76);
    else { ctx.fillStyle = palette.green; ctx.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif'; ctx.fillText('NEIS', 54, 68); }
    ctx.fillStyle = palette.green;
    ctx.font = '750 15px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('NIGERIA ELECTION INTELLIGENCE SYSTEM', 148, 50);
    ctx.fillStyle = palette.muted;
    ctx.font = '500 14px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('neis.ng  ·  Election results, place by place', 148, 76);

    ctx.font = '750 13px "Plus Jakarta Sans", Arial, sans-serif';
    const statusWidth = Math.max(142, ctx.measureText(context.status.label).width + 38);
    roundRect(ctx, 1028 - statusWidth, 34, statusWidth, 40, 20);
    ctx.fillStyle = context.status.key === 'declared' || context.status.key === 'reported' ? palette.green : palette.track;
    ctx.fill();
    ctx.fillStyle = context.status.key === 'declared' || context.status.key === 'reported' ? '#fff' : palette.ink;
    ctx.textAlign = 'center';
    ctx.fillText(context.status.label, 1028 - statusWidth / 2, 59);
    ctx.textAlign = 'left';

    ctx.strokeStyle = palette.line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(52, 118); ctx.lineTo(1028, 118); ctx.stroke();
    ctx.fillStyle = palette.green;
    ctx.font = '750 15px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(levelLabel, 52, 158);

    const selectedRaceName = clean(context.raceName).replace(/^\d{4}\s+/, '').trim();
    const cardTitle = context.level === 'race' && clean(context.title).toLowerCase() === 'nigeria' && selectedRaceName
      ? `${context.title} ${selectedRaceName}`
      : context.title;
    ctx.fillStyle = palette.ink;
    ctx.font = '750 48px "Plus Jakarta Sans", Arial, sans-serif';
    const titleLines = drawTextLines(cardTitle, 52, 216, 976, 55, 2);
    const metaY = 216 + titleLines * 55;
    if (context.geography) {
      ctx.fillStyle = palette.green;
      ctx.font = '650 18px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(ellipsize(ctx, context.geography, 976), 52, metaY + 3);
    }
    const activeElectionName = clean(window.NEISApp?.activeElection?.name || '');
    const isMockElection = /\b(mock|simulation|rehearsal)\b/i.test(activeElectionName);
    const cardMeta = isMockElection && activeElectionName
      ? (selectedRaceName ? `${activeElectionName} · ${selectedRaceName}` : activeElectionName)
      : (context.raceName || context.subtitle);
    if (cardMeta) {
      ctx.fillStyle = palette.muted;
      ctx.font = '500 21px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(ellipsize(ctx, cardMeta, 976), 52, metaY + (context.geography ? 35 : 4));
    }

    const panelX = 48;
    const panelY = Math.max(328, metaY + (context.geography ? 68 : 36));
    const panelW = 984;
    const panelBottom = 1118;
    const panelH = panelBottom - panelY;
    roundRect(ctx, panelX, panelY, panelW, panelH, 25);
    ctx.fillStyle = palette.surface; ctx.fill();
    ctx.strokeStyle = palette.line; ctx.lineWidth = 2; ctx.stroke();

    if (leaders.length) {
      ctx.fillStyle = palette.faint;
      ctx.font = '750 13px "Plus Jakarta Sans", Arial, sans-serif';
      const ch = context.chamberSummary;
      const leftHead = showStandings
        ? (context.isSeatSummary ? 'CHAMBER PARTY STANDINGS' : `TOP ${leaders.length} CANDIDATES`)
        : 'OFFICIAL CANDIDATES';
      const rightHead = showStandings
        ? (context.isSeatSummary
            ? (ch && ch.total ? `${ch.projected}/${ch.total} SEATS${ch.majority ? `  ·  MAJ ${ch.majority}` : ''}` : 'SEATS  ·  SHARE')
            : 'VOTES  ·  SHARE')
        : `${context.candidates.length} CANDIDATES`;
      ctx.fillText(leftHead, panelX + 24, panelY + 39);
      ctx.textAlign = 'right';
      ctx.fillText(rightHead, panelX + panelW - 24, panelY + 39);
      ctx.textAlign = 'left';
      ctx.strokeStyle = palette.line;
      ctx.beginPath(); ctx.moveTo(panelX + 20, panelY + 56); ctx.lineTo(panelX + panelW - 20, panelY + 56); ctx.stroke();

      const rowH = (panelH - 62) / leaders.length;
      const visuals = await Promise.all(leaders.map(async candidate => ({
        photo: candidate.photo ? await loadImage(candidate.photo) : null,
        partyLogo: await loadPartyLogo(candidate)
      })));
      leaders.forEach((candidate, index) => {
        const rowY = panelY + 62 + index * rowH;
        const centerY = rowY + rowH / 2;
        const party = clean(candidate.party) || '—';
        const partyInk = candidate.color || palette.green;
        const photoX = panelX + 24;
        const photoY = centerY - 40;
        const copyX = photoX + 100;

        if (showStandings && index === 0) {
          ctx.save(); ctx.globalAlpha = isDark ? .08 : .045; ctx.fillStyle = palette.green;
          ctx.fillRect(panelX + 2, rowY, panelW - 4, rowH); ctx.restore();
          ctx.fillStyle = palette.green; roundRect(ctx, panelX + 2, rowY + 12, 5, rowH - 24, 3); ctx.fill();
        }

        // 1. Party Logo directly for seat summaries, or Candidate Photo + badge for single races
        if (context.isSeatSummary && visuals[index].partyLogo) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(photoX + 40, photoY + 40, 38, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : '#f4f7f5';
          ctx.fill();
          ctx.strokeStyle = partyInk;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.clip();
          drawContainedImage(ctx, visuals[index].partyLogo, photoX + 10, photoY + 10, 60, 60);
          ctx.restore();
        } else {
          drawCandidateWithBadge(ctx, visuals[index].photo, visuals[index].partyLogo, candidate, photoX, photoY, 80, palette);
        }

        // 2. Line 1: Candidate Name + Winner/Leading Tag + Incumbent Tag
        ctx.fillStyle = palette.ink;
        ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const maxNameW = showStandings ? 430 : 560;
        const nameText = ellipsize(ctx, candidate.name, maxNameW);
        const nameY = centerY - 12;
        ctx.fillText(nameText, copyX, nameY);

        const nameWidth = ctx.measureText(nameText).width;
        let tagX = copyX + nameWidth + 12;

        if (showStandings && index === 0) {
          const leaderLabel = context.status.key === 'declared' ? 'WINNER' : 'LEADING';
          ctx.font = '750 11px "Plus Jakarta Sans", Arial, sans-serif';
          const tagW = ctx.measureText(leaderLabel).width + 16;
          roundRect(ctx, tagX, nameY - 17, tagW, 22, 6);
          ctx.fillStyle = isDark ? 'rgba(47,212,126,0.18)' : 'rgba(8,116,67,0.12)'; ctx.fill();
          ctx.strokeStyle = isDark ? 'rgba(47,212,126,0.40)' : 'rgba(8,116,67,0.30)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = palette.green;
          ctx.fillText(leaderLabel, tagX + 8, nameY - 2);
          tagX += tagW + 8;
        }

        if (candidate.isIncumbent) {
          const incLabel = '★ INCUMBENT';
          ctx.font = '750 11px "Plus Jakarta Sans", Arial, sans-serif';
          const incW = ctx.measureText(incLabel).width + 16;
          roundRect(ctx, tagX, nameY - 17, incW, 22, 6);
          ctx.fillStyle = isDark ? 'rgba(245,197,24,0.18)' : 'rgba(217,119,6,0.12)'; ctx.fill();
          ctx.strokeStyle = isDark ? 'rgba(245,197,24,0.40)' : 'rgba(217,119,6,0.30)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = isDark ? palette.gold : '#d97706';
          ctx.fillText(incLabel, tagX + 8, nameY - 2);
        }

        // 3. Line 2: Party Pill Badge + Running Mate (matches Candidate Standings UI)
        const metaLineY = centerY + 18;
        ctx.font = '750 12px "Plus Jakarta Sans", Arial, sans-serif';
        const partyPillW = Math.max(38, ctx.measureText(party).width + 18);
        roundRect(ctx, copyX, metaLineY - 15, partyPillW, 22, 6);
        ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)'; ctx.fill();
        ctx.strokeStyle = partyInk; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = partyInk;
        ctx.fillText(party, copyX + 9, metaLineY);

        if (candidate.runningMate) {
          ctx.font = '500 14px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillStyle = palette.muted;
          const mateText = ellipsize(ctx, `Running Mate: ${candidate.runningMate}`, 380);
          ctx.fillText(mateText, copyX + partyPillW + 10, metaLineY);
        } else if (candidate.partyFull && candidate.partyFull !== party) {
          ctx.font = '500 14px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillStyle = palette.faint;
          const fullPartyText = ellipsize(ctx, candidate.partyFull, 380);
          ctx.fillText(fullPartyText, copyX + partyPillW + 10, metaLineY);
        }

        // 4. Right side: Votes & Share Percentage
        if (showStandings) {
          const voteValue = candidate.votes.toLocaleString('en-NG');
          ctx.fillStyle = palette.ink; ctx.textAlign = 'right';
          ctx.font = index === 0 ? '750 30px "Plus Jakarta Sans", Arial, sans-serif' : '650 26px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText(voteValue, panelX + panelW - 24, centerY - 8);

          ctx.fillStyle = index === 0 ? palette.green : palette.muted;
          ctx.font = '650 16px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText(`${candidate.pct.toFixed(1)}%`, panelX + panelW - 24, centerY + 18);
          ctx.textAlign = 'left';
        }

        // 5. Progress Bar at bottom of row
        if (showStandings) {
          const barX = copyX;
          const barY = rowY + rowH - 18;
          const barW = panelX + panelW - copyX - 24;
          const barFill = Math.max(0.018, candidate.votes / maxVotes) * barW;
          ctx.fillStyle = palette.track; roundRect(ctx, barX, barY, barW, 7, 3.5); ctx.fill();
          ctx.fillStyle = partyInk; roundRect(ctx, barX, barY, barFill, 7, 3.5); ctx.fill();
        }

        if (index < leaders.length - 1) {
          ctx.strokeStyle = palette.line; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(panelX + 20, rowY + rowH); ctx.lineTo(panelX + panelW - 20, rowY + rowH); ctx.stroke();
        }
      });
    } else {
      ctx.fillStyle = palette.ink;
      ctx.font = '700 39px "Plus Jakarta Sans", Arial, sans-serif';
      const emptyTitle = context.status.key === 'upcoming' ? 'Official results are not available yet' : 'Awaiting the first result';
      ctx.fillText(emptyTitle, panelX + 48, panelY + panelH / 2 - 12);
      ctx.fillStyle = palette.muted;
      ctx.font = '500 23px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('Open NEIS for the complete place-by-place breakdown.', panelX + 48, panelY + panelH / 2 + 34);
    }

    const footerY = 1160;
    ctx.strokeStyle = palette.line;
    ctx.beginPath(); ctx.moveTo(52, footerY); ctx.lineTo(1028, footerY); ctx.stroke();
    const compact = value => new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
    const geographyCoverage = [
      context.coverage?.lgas ? `${context.coverage.lgas.toLocaleString('en-NG')} LGAs` : '',
      context.coverage?.wards ? `${context.coverage.wards.toLocaleString('en-NG')} WARDS` : '',
      context.coverage?.pus ? `${context.coverage.pus.toLocaleString('en-NG')} PUs` : ''
    ].filter(Boolean);
    const coverageParts = geographyCoverage.length >= 3
      ? geographyCoverage
      : [context.coverage?.registered ? `${compact(context.coverage.registered)} REGISTERED` : '', ...geographyCoverage].filter(Boolean);
    const footerMetric = showStandings
      ? (context.level === 'pu' ? context.totalVotes.toLocaleString('en-NG') : `${context.reportingPct.toFixed(1)}%`)
      : (coverageParts.join('  ·  ') || 'RESULTS NOT STARTED');
    const footerLabel = showStandings ? (context.level === 'pu' ? 'VALID VOTES' : 'PUs REPORTING') : 'ELECTION COVERAGE';
    ctx.fillStyle = palette.green;
    fitText(ctx, footerMetric, 690, showStandings ? 34 : 24, 800);
    ctx.fillText(footerMetric, 52, footerY + 58);
    ctx.fillStyle = palette.muted; ctx.font = '650 14px "Plus Jakarta Sans", Arial, sans-serif'; ctx.fillText(footerLabel, 52, footerY + 82);
    ctx.fillStyle = palette.green; ctx.textAlign = 'right'; ctx.font = '800 29px "Plus Jakarta Sans", Arial, sans-serif'; ctx.fillText('neis.ng', 1028, footerY + 54);
    ctx.fillStyle = palette.muted; ctx.font = '500 14px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`Snapshot · ${new Date().toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}`, 1028, footerY + 80);
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.faint; ctx.font = '450 14px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('NEIS independently tracks election results. INEC remains the authority for official declarations.', 52, footerY + 138);
    return canvas;
  }

  function canvasBlob(canvas) {
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png', .95));
  }

  function downloadFile(file) {
    if (!file) return false;
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(file); anchor.download = file.name; anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    return true;
  }

  async function copyText(value) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
    const input = document.createElement('textarea');
    input.value = value; input.setAttribute('readonly', ''); input.style.position = 'fixed'; input.style.opacity = '0';
    document.body.appendChild(input); input.select();
    const copied = document.execCommand('copy'); input.remove();
    if (!copied) throw new Error('Copy unavailable');
  }

  function ensureDialog() {
    let overlay = document.getElementById('resultShareOverlay');
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.id = 'resultShareOverlay'; overlay.className = 'result-share-overlay';
    overlay.innerHTML = `<section class="result-share-dialog" role="dialog" aria-modal="true" aria-labelledby="resultShareTitle">
      <button type="button" class="result-share-close" aria-label="Close">&times;</button>
      <div class="result-share-heading"><span>NEIS RESULT SNAPSHOT</span><h3 id="resultShareTitle">Share this result</h3><p>Share the branded image with its NEIS link, or save the image alone.</p></div>
      <div class="result-share-preview"></div>
      <div class="result-share-options">
        <button type="button" data-share-action="image-link" class="is-primary">${shareIcon}<span>Share PNG + link</span></button>
        <button type="button" data-share-action="download">${downloadIcon}<span>Download PNG</span></button>
        <div class="result-share-socials" aria-label="Share to social media">
          <button type="button" data-share-action="whatsapp">${whatsappIcon}<span>WhatsApp</span></button>
          <button type="button" data-share-action="facebook">${facebookIcon}<span>Facebook</span></button>
          <button type="button" data-share-action="x">${xIcon}<span>X</span></button>
          <button type="button" data-share-action="instagram">${instagramIcon}<span>Instagram</span></button>
        </div>
      </div>
      <div class="result-share-status" role="status" aria-live="polite"></div>
    </section>`;
    document.body.appendChild(overlay);
    const close = () => {
      overlay.classList.remove('is-visible');
      document.body.classList.remove('result-share-open');
      if (overlay._resultShareWorkspace && !overlay._resultShareWorkspaceWasInert) {
        overlay._resultShareWorkspace.inert = false;
      }
      overlay._resultShareWorkspace = null;
      overlay._resultShareReturnFocus?.focus?.({ preventScroll: true });
    };
    overlay.querySelector('.result-share-close').addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    overlay.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
    return overlay;
  }

  async function openShare(context) {
    context = normalize(context || {});
    const overlay = ensureDialog();
    const preview = overlay.querySelector('.result-share-preview');
    preview.innerHTML = '<div class="result-share-generating">Generating NEIS snapshot…</div>';
    overlay.querySelector('#resultShareTitle').textContent = context.title;
    overlay.querySelector('.result-share-status').textContent = '';
    overlay._resultShareReturnFocus = document.activeElement;
    const workspace = document.querySelector('.result-workspace:not([hidden])');
    overlay._resultShareWorkspace = workspace || null;
    overlay._resultShareWorkspaceWasInert = Boolean(workspace?.inert);
    if (workspace) workspace.inert = true;
    overlay.classList.add('is-visible'); document.body.classList.add('result-share-open');
    overlay.querySelector('.result-share-close')?.focus({ preventScroll: true });
    const canvas = await createPortraitCard(context);
    preview.replaceChildren(canvas);
    const blob = await canvasBlob(canvas);
    const file = blob ? new File([blob], `neis-${slug(context.title)}.png`, { type: 'image/png' }) : null;
    const url = shareUrl(context);
    const text = `${context.title} — view the latest result on NEIS.`;
    const status = overlay.querySelector('.result-share-status');

    overlay.querySelectorAll('[data-share-action]').forEach(button => {
      button.onclick = async () => {
        const action = button.dataset.shareAction;
        try {
          if (action === 'download') { status.textContent = downloadFile(file) ? 'PNG downloaded.' : 'Image is unavailable.'; return; }
          if (action === 'whatsapp') { window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener'); return; }
          if (action === 'facebook') { window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'noopener'); return; }
          if (action === 'x') { window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener'); return; }
          if (action === 'instagram') {
            if (file && navigator.share && navigator.canShare?.({ files: [file] })) {
              status.textContent = 'Choose Instagram from your share sheet.';
              await navigator.share({ title: context.title, text, files: [file] });
              return;
            }
            if (file) {
              downloadFile(file);
            }
            await copyText(url).catch(() => {});
            status.textContent = 'Image saved and link copied. Upload them in Instagram.';
            return;
          }
          const withLink = action === 'image-link';
          const data = { title: context.title, text: withLink ? text : context.title };
          if (withLink) data.url = url;
          if (file && navigator.canShare?.({ files: [file] })) data.files = [file];
          if (navigator.share && (data.files || withLink)) { await navigator.share(data); return; }
          if (file) {
            downloadFile(file);
            if (withLink) await copyText(url).catch(() => {});
            status.textContent = withLink ? 'Image saved and result link copied.' : 'Image saved.';
          }
        } catch (error) {
          if (error?.name !== 'AbortError') status.textContent = 'Sharing is unavailable. Try copying the result link.';
        }
      };
    });
  }

  window.NEISResultSocial = { slot, mount, hydrate, clearHeader, openShare };
})();
