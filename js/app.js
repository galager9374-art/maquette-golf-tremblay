/* Golf du Parc du Tremblay · « Le golf vu du ciel » · maquette Bonsite
   Rendu 3D pré-calculé (Blender) : descente à travers les nuages, puis image 8K explorable. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const body = document.body;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const WIDE = matchMedia('(min-width: 900px), (orientation: landscape) and (max-height: 540px)');
  const BOOK = 'https://www.golf-parc-tremblay.fr/reservationpaiement/';
  const dur = ms => (RM.matches ? 0 : ms);

  /* ---------- Espaces (lus dans le HTML, source unique des fiches) ---------- */
  const spaces = [...document.querySelectorAll('#espaces article')].map((el, i) => ({
    el, i, id: el.id,
    lngLat: [parseFloat(el.dataset.lng), parseFloat(el.dataset.lat)],
    short: el.dataset.short, side: el.dataset.side || 'right', cta: el.dataset.cta
  }));

  /* ---------- Trous du parcours compact (lus dans le tableau HTML) ---------- */
  const holes = [...document.querySelectorAll('#trous tr[data-hole]')].map(el => ({
    el, n: +el.dataset.hole, m: +el.dataset.m, par: +el.dataset.par, si: +el.dataset.si, note: el.dataset.note || ''
  }));

  /* ---------- Vues pré-rendues ---------- */
  // grand écran : accueil 15 % plus serré que l'image entière, pour glisser librement dans tous les sens ;
  // téléphone en portrait : l'image entière déborde déjà largement sur les côtés
  function homeZoom() { return innerWidth / innerHeight > 1 ? 1.15 : 1; }
  // grand écran : centré sur les espaces et les 9 trous, tous visibles d'emblée
  const homeU = () => (innerWidth / innerHeight > 1 ? .61 : .5);
  const viewerEl = $('#viewer'), pinsEl = $('#pins');
  let pinsUV = null;
  // téléphone : la carte peut descendre jusqu'à passer au-dessus de la barre Réserver / Infos pratiques
  // (et plus haut encore quand une fiche ouverte cache le bas de l'écran)
  const sheetUp = () => !WIDE.matches && body.classList.contains('sheet-open');
  const mapPad = () => (WIDE.matches ? [0, 0] : [64, sheetUp() ? Math.max(170, innerHeight - sheet.offsetTop) : 170]);
  const mapMin = () => (sheetUp() && body.classList.contains('hole-open') ? .7 : 1);
  const views = {
    oblique: RenderViewer.create($('#v-oblique'), { base: 'assets/rendu/oblique', onChange: v => v === views[viewName] && placePins(), reducedMotion: () => RM.matches, homeZoom, homeU, pad: mapPad, minK: mapMin }),
    plan: RenderViewer.create($('#v-plan'), { base: 'assets/rendu/plan', onChange: v => v === views[viewName] && placePins(), reducedMotion: () => RM.matches, homeZoom, homeU, pad: mapPad, minK: mapMin })
  };
  let viewName = 'oblique';
  window.__golfViews = views;   // inspection (outils de développement)
  const view = () => views[viewName];
  views.plan.setActive(false);

  /* ---------- Chargement ---------- */
  const loader = $('#loader'), video = $('#intro');
  let progress = 0, ready = false;
  const setP = p => { progress = Math.max(progress, p); loader.style.setProperty('--p', progress); };
  setP(0.08);
  const t0 = performance.now();
  const videoReady = RM.matches ? Promise.resolve() : new Promise(res => {
    if (video.readyState >= 3) return res();
    video.addEventListener('canplaythrough', res, { once: true });
    video.addEventListener('error', res, { once: true });
    setTimeout(res, 6000);                       // réseau lent : on ne bloque pas l'accueil
  });
  document.fonts.ready.then(() => setP(0.3));
  const pinsReady = fetch('assets/rendu/pins.json').then(r => r.json()).then(p => (pinsUV = p)).catch(() => null);
  let holesUV = null;
  const holesReady = fetch('assets/rendu/trous.json').then(r => r.json()).then(p => (holesUV = p)).catch(() => null);
  views.oblique.ready.then(() => setP(0.45));
  Promise.all([views.oblique.preload().then(() => setP(0.75)), videoReady.then(() => setP(0.9)), pinsReady, holesReady])
    .then(() => setTimeout(reveal, Math.max(300, 900 - (performance.now() - t0))));
  setTimeout(reveal, 9000);

  function reveal() {
    if (ready) return;
    ready = true;
    setP(1);
    $('#sheet').hidden = false;
    $('#sheet').inert = true;
    body.classList.add('is-ready');
    views.plan.preload();                        // la vue de dessus se charge pendant l'accueil
  }

  /* ---------- Arrivée : la descente à travers les nuages ---------- */
  let state = 'hero';
  const skipBtn = $('#skip');

  function explore() {
    if (state !== 'hero' || !ready) return;
    state = 'flying';
    if (RM.matches) { body.classList.add('is-flying'); return land(); }
    // l'accueil reste affiché tant que la vidéo n'a pas vraiment démarré (téléphone : chargement à la demande)
    body.classList.add('is-starting');
    const go = () => {
      if (state !== 'flying') return;
      body.classList.remove('is-starting');
      body.classList.add('is-flying');
      skipBtn.hidden = false;
      skipBtn.focus({ preventScroll: true });
    };
    video.addEventListener('playing', go, { once: true });
    setTimeout(() => { if (state === 'flying' && video.currentTime === 0 && video.paused) land(); }, 8000);
    video.currentTime = 0;
    const p = video.play();
    if (p && p.catch) p.catch(() => land());
  }
  video.addEventListener('ended', () => land());
  function skip() {
    if (state !== 'flying') return;
    video.pause();
    land();
  }
  function land() {
    if (state === 'map') return;
    state = 'map';
    skipBtn.hidden = true;
    body.classList.remove('is-starting');
    body.classList.add('is-flying');
    // même cadrage que la dernière image de la vidéo, puis léger rapprochement pendant que les nuages se dissipent
    views.oblique.full(0);
    views.oblique.home(dur(2200));
    body.classList.remove('is-flying');
    body.classList.add('is-map');
    addPins();
    showHint();
    setTimeout(() => { video.pause(); video.hidden = true; }, dur(1400));
  }
  // Revoir l'arrivée depuis la vue 3D
  function replay() {
    if (state !== 'map' || RM.matches) return;
    closeSheet();
    if (viewName !== 'oblique') setView(false);
    body.classList.add('is-replay');
    video.hidden = false;
    body.classList.remove('is-map');
    body.classList.add('is-flying');
    state = 'flying';
    skipBtn.hidden = false;
    video.currentTime = 0;
    requestAnimationFrame(() => body.classList.remove('is-replay'));
    const p = video.play();
    if (p && p.catch) p.catch(() => land());
  }
  $('#explore').addEventListener('click', explore);
  skipBtn.addEventListener('click', skip);

  /* ---------- Repères ---------- */
  function addPins() {
    if (pinsEl.childElementCount) return;
    spaces.forEach((s, k) => {
      if (s.id === 'neuf-trous' && holesUV) return;   // les 9 pastilles numérotées la remplacent
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `pin pin--${s.side}`;
      b.style.setProperty('--d', `${k * 90}ms`);
      b.setAttribute('aria-label', s.el.querySelector('h2').textContent);
      b.innerHTML = `<span class="pin-dot" aria-hidden="true"></span><span class="pin-label" aria-hidden="true">${s.short}</span>`;
      b.addEventListener('click', e => { e.stopPropagation(); openSpace(k); });
      s.pin = b;
      pinsEl.append(b);
    });
    addHoles();
    placePins();
  }

  /* ---------- Trous : tracé du départ au green, pastille numérotée au départ ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  let targets = [], traces = null, ball = null, ballT = null, hole = -1;
  function addHoles() {
    if (!holesUV) return;
    traces = document.createElementNS(NS, 'svg');
    traces.setAttribute('class', 'traces');
    traces.setAttribute('aria-hidden', 'true');
    pinsEl.prepend(traces);
    holes.forEach((h, k) => {
      const g = h.g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'trace');
      g.style.setProperty('--d', `${400 + k * 110}ms`);
      g.innerHTML = '<path class="t-halo" pathLength="1"/><path class="t-line" pathLength="1"/><g class="t-flag"><circle r="4"/><path d="M0 0V-20"/><path class="t-cloth" d="M0-20 12-16 0-12Z"/></g>';
      traces.append(g);
      const b = h.pin = document.createElement('button');
      b.type = 'button';
      b.className = 'pin pin--right pin--hole';
      b.style.setProperty('--d', `${400 + k * 110}ms`);
      b.setAttribute('aria-label', `Trou ${h.n}, par ${h.par}, ${h.m} mètres`);
      b.innerHTML = `<span class="pin-dot" aria-hidden="true">${h.n}</span><span class="pin-label" aria-hidden="true">Par ${h.par} · ${h.m} m</span>`;
      b.addEventListener('click', e => { e.stopPropagation(); openHole(k); });
      pinsEl.append(b);
    });
    ball = document.createElementNS(NS, 'g');
    ball.setAttribute('class', 't-ball');
    ball.innerHTML = '<ellipse rx="5" ry="3"/><circle r="5.5"/>';
    traces.append(ball);
    // practice : cibles relevées sur la photo aérienne
    const rg = document.createElementNS(NS, 'g');
    rg.setAttribute('class', 'range');
    targets = holesUV.cibles.plan.map(() => {
      const c = document.createElementNS(NS, 'path');
      c.setAttribute('class', 'r-target');
      rg.append(c);
      return c;
    });
    traces.prepend(rg);
  }
  function placeHoles(v, w, h) {
    if (!traces) return;
    body.classList.toggle('show-holes', v.scale >= v.minScale * (WIDE.matches ? 2 : 1.6));
    targets.forEach((c, i) => c.setAttribute('d', 'M' + holesUV.cibles[viewName][i].map(q => { const p = v.project(q[0], q[1]); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('L') + 'Z'));
    holes.forEach((o, k) => {
      const pts = holesUV[viewName][o.n].map(p => v.project(p[0], p[1]));
      const d = 'M' + pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');
      o.g.children[0].setAttribute('d', d);
      o.g.children[1].setAttribute('d', d);
      const a = pts[0], z = pts[pts.length - 1];
      o.g.children[2].setAttribute('transform', `translate(${z.x.toFixed(1)} ${z.y.toFixed(1)})`);
      o.pin.hidden = a.x < -40 || a.y < -40 || a.x > w + 40 || a.y > h + 40;
      o.pin.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      // étiquette du côté opposé au trou, pour ne pas cacher le tracé
      o.pin.classList.toggle('pin--left', z.x > a.x);
      o.pin.classList.toggle('pin--right', z.x <= a.x);
      if (k !== hole) return;
      ball.style.display = ballT === null ? 'none' : '';
      if (ballT === null) return;
      const f = ballT * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), r = f - i;
      const x = pts[i].x + (pts[i + 1].x - pts[i].x) * r, y = pts[i].y + (pts[i + 1].y - pts[i].y) * r;
      const lift = Math.hypot(z.x - a.x, z.y - a.y) * .7 * ballT * (1 - ballT);
      ball.children[0].setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      ball.children[1].setAttribute('transform', `translate(${x.toFixed(1)} ${(y - lift).toFixed(1)})`);
    });
    if (hole < 0) ball.style.display = 'none';
  }
  // zone de l'écran laissée libre par l'en-tête et la fiche
  function freeBox() {
    return WIDE.matches ? [130, 170, 130, sheet.offsetWidth + 150]
      : [100, 60, innerHeight - sheet.offsetTop + 40, 60];
  }
  function frameHole(ms) {
    if (hole < 0 || !holesUV) return;
    stopFlight();
    view().frame(holesUV[viewName][holes[hole].n], { box: freeBox(), max: .85, ms: dur(ms) });
  }
  function stopFlight() {
    if (ballT === null) return;
    ballT = null;
    view().redraw();
  }
  function flyHole() {
    if (hole < 0 || !holesUV || RM.matches) return;
    const pts = holesUV[viewName][holes[hole].n], v = view(), b = freeBox();
    const sc = Math.min(Math.max(v.scale * 1.7, .5), .85);
    ballT = 0;
    v.glide(pts[0], pts[pts.length - 1], sc, {
      offset: [(b[3] - b[1]) / 2, (b[0] - b[2]) / 2], ms: 2600 + holes[hole].m * 14,
      // la balle part un peu après la caméra et se pose avant elle
      step: t => { ballT = Math.min(1, Math.max(0, (t - .12) / .72)); },
      done: () => setTimeout(() => frameHole(1200), 700)
    });
  }
  viewerEl.addEventListener('v-interact', stopFlight);
  function clearHole() {
    if (hole < 0) return;
    stopFlight();
    holes[hole].pin && holes[hole].pin.classList.remove('is-active');
    holes[hole].g && holes[hole].g.classList.remove('is-active');
    hole = -1;
    body.classList.remove('hole-open');
  }
  function openHole(k) {
    k = (k + holes.length) % holes.length;
    clearHole();
    spaces.forEach(x => x.pin && x.pin.classList.remove('is-active'));
    current = -1; hole = k;
    const h = holes[k];
    if (h.pin) { h.pin.classList.add('is-active'); h.g.classList.add('is-active'); traces.insertBefore(h.g, ball); }
    body.classList.add('hole-open');
    sheetIdx.textContent = `${pad2(h.n)} / ${pad2(holes.length)}`;
    navLabels('Trou précédent', 'Trou suivant');
    sheetBody.innerHTML = `<h2 id="sheet-title">Trou ${h.n}</h2>
      <dl class="hole-facts"><div><dt>Par</dt><dd>${h.par}</dd></div><div><dt>Longueur</dt><dd>${h.m} m</dd></div><div><dt>Difficulté</dt><dd>${h.si === 1 ? '1er' : h.si + 'e'} <small>sur 9</small></dd></div></dl>
      <p>${h.note}</p>
      <div class="sheet-cta"></div>
      <p class="hole-src">Longueur depuis les départs jaunes et difficulté : carte de score officielle. Tracé © OpenStreetMap, vérifié sur photo aérienne ; le drapeau change de place sur le green.</p>`;
    const cta = sheetBody.querySelector('.sheet-cta');
    if (!RM.matches) {
      const fly = document.createElement('button');
      fly.type = 'button'; fly.className = 'btn-book'; fly.textContent = 'Survoler le trou';
      fly.addEventListener('click', flyHole);
      cta.append(fly);
    }
    const all = document.createElement('button');
    all.type = 'button'; all.className = 'btn-line'; all.textContent = 'Le parcours';
    if (window.__fiche) {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'btn-line'; card.textContent = 'Distances et green';
      card.addEventListener('click', () => { window.__fiche(h.n); closeSheet(); scrollToEl($('#fiche-nav')); });
      cta.append(card);
    }
    all.addEventListener('click', () => openSpace(spaces.findIndex(s => s.id === 'neuf-trous')));
    cta.append(all);
    sheetBody.scrollTop = 0;
    openSheet();
    requestAnimationFrame(() => frameHole(1100));
  }
  function navLabels(prev, next) {
    sheet.querySelectorAll('[data-nav]').forEach(b => {
      b.hidden = false;
      b.setAttribute('aria-label', b.dataset.nav === '1' ? next : prev);
    });
  }
  let labelsOn = null;
  function placePins() {
    const v = view();
    // sur téléphone, la vue de départ est déjà serrée : les étiquettes s'affichent dès qu'on zoome un peu
    const on = v.scale >= v.minScale * (WIDE.matches ? 1 : 1.25);
    if (on !== labelsOn) { labelsOn = on; body.classList.toggle('show-labels', on); }
    // poignée tactile : quand l'image tient en hauteur, un glissement vertical fait défiler la page
    const fitsH = v.scale * 4320 <= v.size.h + 1;
    // au doigt, la carte se déplace librement ; on passe au site par le bouton Infos pratiques
    v.canvas.style.touchAction = WIDE.matches && fitsH && v.atMin() ? 'pan-y' : 'none';
    if (!pinsUV) return;
    const { w, h } = v.size;
    spaces.forEach(s => {
      if (!s.pin) return;
      const uv = pinsUV[viewName][s.id];
      if (!uv) { s.pin.hidden = true; return; }
      const p = v.project(uv[0], uv[1]);
      const out = p.x < -40 || p.y < -40 || p.x > w + 40 || p.y > h + 40;
      s.pin.hidden = out;
      s.pin.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    });
    placeHoles(v, w, h);
  }

  /* ---------- Fiche ---------- */
  const sheet = $('#sheet'), sheetBody = $('#sheet-body'), sheetIdx = $('#sheet-idx');
  let current = -1, returnFocus = null;
  const pad2 = n => String(n).padStart(2, '0');

  function ctaFor(s) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-cta';
    const a = document.createElement('a');
    a.className = 'btn-book';
    a.target = '_blank'; a.rel = 'noopener';
    if (s.cta === 'route') {
      a.href = `https://www.google.com/maps/dir/?api=1&destination=${s.lngLat[1]},${s.lngLat[0]}`;
      a.textContent = 'Itinéraire ';
    } else { a.href = BOOK; a.textContent = 'Réserver '; }
    a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>');
    const near = document.createElement('button');
    near.type = 'button'; near.className = 'btn-line'; near.textContent = 'Voir de près';
    near.addEventListener('click', () => focusSpace(s, 5.5));
    wrap.append(a, near);
    return wrap;
  }
  // décalage pour que le repère ne soit pas caché par la fiche
  function sheetOffset() {
    if (WIDE.matches) return [Math.round((sheet.offsetWidth + 20) / 2), 0];
    return [0, -Math.round(sheet.offsetHeight / 2 + 10)];
  }
  function focusSpace(s, zoom) {
    const uv = pinsUV && pinsUV[viewName][s.id];
    if (uv) view().focus(uv[0], uv[1], { zoom, offset: sheetOffset(), ms: dur(1000) });
  }
  function openSheet() {
    if (!sheet.classList.contains('is-open')) returnFocus = document.activeElement;
    sheet.inert = false;
    sheet.style.removeProperty('--drag');
    sheet.classList.add('is-open');
    body.classList.add('sheet-open');
    hideHint();
    requestAnimationFrame(() => sheet.focus({ preventScroll: true }));
  }
  function openSpace(k) {
    k = (k + spaces.length) % spaces.length;
    const s = spaces[k];
    clearHole();
    navLabels('Espace précédent', 'Espace suivant');
    spaces.forEach(x => x.pin && x.pin.classList.toggle('is-active', x === s));
    current = k;
    sheetIdx.textContent = `${pad2(k + 1)} / ${pad2(spaces.length)}`;
    sheet.querySelector('.sheet-nav').hidden = false;
    sheetBody.replaceChildren(...[...s.el.children].filter(c => !c.classList.contains('on-map')).map(c => c.cloneNode(true)));
    sheetBody.querySelector('h2').id = 'sheet-title';
    if (s.id === 'neuf-trous') {
      const nav = document.createElement('div');
      nav.className = 'hole-nav';
      nav.setAttribute('role', 'group');
      nav.setAttribute('aria-label', 'Choisir un trou');
      holes.forEach((h, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = h.n;
        b.setAttribute('aria-label', `Trou ${h.n}, ${h.m} mètres`);
        b.addEventListener('click', () => openHole(i));
        nav.append(b);
      });
      sheetBody.append(nav);
    }
    sheetBody.append(ctaFor(s));
    sheetBody.scrollTop = 0;
    openSheet();
    requestAnimationFrame(() => focusSpace(s, WIDE.matches ? 2 : 1.7));
  }
  function openHours() {
    clearHole();
    spaces.forEach(x => x.pin && x.pin.classList.remove('is-active'));
    current = -1;
    sheetIdx.textContent = 'INFOS';
    sheet.querySelector('.sheet-nav').hidden = false;
    sheet.querySelectorAll('[data-nav]').forEach(b => (b.hidden = true));
    sheetBody.replaceChildren($('#tpl-hours').content.cloneNode(true));
    sheetBody.querySelector('[data-today]').textContent = hoursLabel(true);
    const tb = sheetBody.querySelector('[data-months]'), now = parisNow();
    MONTHS.forEach((m, i) => {
      if (i === 7) return; // juillet et août partagent la même ligne
      const tr = document.createElement('tr');
      const name = i === 6 ? 'Juillet · août' : m;
      tr.innerHTML = `<td>${name}</td><td>${fmt(OPEN.std)} – ${fmt(CLOSE[i])}</td>`;
      if (now.m - 1 === i || (i === 6 && now.m === 8)) tr.className = 'is-now';
      tb.append(tr);
    });
    openSheet();
  }
  function closeSheet() {
    if (!sheet.classList.contains('is-open')) return;
    const wasHole = hole >= 0;
    clearHole();
    sheet.classList.remove('is-open');
    sheet.inert = true;
    body.classList.remove('sheet-open');
    if (!WIDE.matches && (wasHole || current >= 0)) view().settle(dur(500));
    sheet.querySelectorAll('[data-nav]').forEach(b => (b.hidden = false));
    spaces.forEach(x => x.pin && x.pin.classList.remove('is-active'));
    current = -1;
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  }
  sheet.addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]');
    if (nav && hole >= 0) openHole(hole + Number(nav.dataset.nav));
    else if (nav && current >= 0) openSpace(current + Number(nav.dataset.nav));
    if (e.target.closest('[data-close]')) closeSheet();
  });
  $('#hours').addEventListener('click', openHours);
  viewerEl.addEventListener('v-tap', closeSheet);

  // glisser la poignée vers le bas pour fermer (mobile)
  (() => {
    const grab = $('.sheet-grab');
    let y0 = null, dy = 0;
    grab.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); sheet.classList.add('is-dragging'); });
    grab.addEventListener('pointermove', e => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      sheet.style.setProperty('--drag', `${dy}px`);
    });
    const end = () => {
      if (y0 === null) return;
      y0 = null;
      sheet.classList.remove('is-dragging');
      if (dy > 70) closeSheet(); else sheet.style.removeProperty('--drag');
    };
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
  })();

  /* ---------- Contrôles ---------- */
  // Vue 3D par défaut ; le bouton en haut à gauche bascule vers le plan vu de dessus (même rendu, caméra verticale)
  const viewBtn = $('#view'), viewTxt = $('#view-txt');
  function setView(plan) {
    const next = plan ? 'plan' : 'oblique';
    if (next === viewName) return;
    stopFlight();
    viewName = next;
    viewBtn.setAttribute('aria-pressed', plan);
    viewTxt.textContent = plan ? 'Vue 3D' : 'Plan';
    viewBtn.setAttribute('aria-label', plan ? 'Revenir à la vue 3D' : 'Afficher le plan vu de dessus');
    views.oblique.setActive(!plan); views.plan.setActive(plan);
    $('#v-oblique').classList.toggle('is-on', !plan);
    $('#v-plan').classList.toggle('is-on', plan);
    view().home(0);
    if (hole >= 0) frameHole(0);
    if (current >= 0) focusSpace(spaces[current], WIDE.matches ? 2 : 1.7);
    placePins();
  }
  viewBtn.addEventListener('click', () => setView(viewName === 'oblique'));
  $('#controls').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'in') view().zoomBy(1.7, dur(450));
    if (act === 'out') view().zoomBy(1 / 1.7, dur(450));
    if (act === 'home') { closeSheet(); view().home(dur(900)); }
    if (act === 'replay') replay();
  });

  /* ---------- Indication de geste ---------- */
  const hint = $('#hint');
  let hintTimer;
  function showHint() {
    hint.classList.add('is-on');
    hintTimer = setTimeout(hideHint, 6500);
  }
  function hideHint() {
    clearTimeout(hintTimer);
    hint.classList.remove('is-on');
  }
  viewerEl.addEventListener('v-interact', hideHint);

  /* ---------- Horaires du jour (heure de Paris) ---------- */
  const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const CLOSE = ['17:30', '18:00', '19:00', '20:00', '20:30', '21:00', '21:30', '21:30', '20:30', '19:30', '18:00', '17:30'];
  const OPEN = { std: '08:30', thu: '12:00' };
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const fmt = s => { const [h, m] = s.split(':').map(Number); return m ? `${h} h ${pad2(m)}` : `${h} h`; };
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  function parisNow() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
    }).formatToParts(new Date()).map(x => [x.type, x.value]));
    const y = +p.year, m = +p.month, d = +p.day;
    return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), min: +p.hour * 60 + +p.minute };
  }
  function dayInfo(y, m, d) {
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const closed = (m === 12 && d === 25) || (m === 1 && d === 1);
    return { wd, closed, open: wd === 4 ? OPEN.thu : OPEN.std, close: CLOSE[m - 1] };
  }
  function nextOpening(now) {
    for (let k = 1; k <= 7; k++) {
      const dt = new Date(Date.UTC(now.y, now.m - 1, now.d + k));
      const info = dayInfo(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      if (!info.closed) return `${k === 1 ? 'demain' : DAYS[info.wd]} dès ${fmt(info.open)}`;
    }
    return '';
  }
  function hoursLabel(long) {
    const now = parisNow(), t = dayInfo(now.y, now.m, now.d);
    let txt, open = false;
    if (t.closed) txt = `Fermé aujourd'hui · ouvre ${nextOpening(now)}`;
    else if (now.min < toMin(t.open)) txt = `Ouvre à ${fmt(t.open)} · jusqu'à ${fmt(t.close)}`;
    else if (now.min < toMin(t.close)) { open = true; txt = `Ouvert · jusqu'à ${fmt(t.close)}`; }
    else txt = `Fermé · ouvre ${nextOpening(now)}`;
    if (long) txt = `Aujourd'hui : ${t.closed ? 'fermé' : `${fmt(t.open)} – ${fmt(t.close)}`}`;
    return long ? txt : { txt, open };
  }
  function renderHours() {
    const { txt, open } = hoursLabel(false);
    $('#hours-text').textContent = txt;
    $('#hours').classList.toggle('is-open', open);
  }
  renderHours();
  setInterval(renderHours, 60000);

  /* ---------- Clavier ---------- */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (state === 'flying') skip(); else closeSheet(); }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step && sheet.contains(document.activeElement) && !e.target.closest('a,button')) {
      if (hole >= 0) openHole(hole + step);
      else if (current >= 0) openSpace(current + step);
    }
  });
  WIDE.addEventListener('change', () => { placePins(); if (hole >= 0) openHole(hole); else if (current >= 0) openSpace(current); });

  /* ---------- Partie classique sous la vue ---------- */
  const stage = $('#carte');
  const scrollToEl = el => el.scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth', block: 'start' });

  // Revenir à la vue et ouvrir la fiche d'un espace (l'arrivée est jouée d'abord si besoin)
  function showOnMap(id) {
    const k = spaces.findIndex(s => s.id === id);
    if (k >= 0) goMap(() => openSpace(k));
  }
  function goMap(open) {
    scrollToEl(stage);
    const go = () => {
      if (state === 'hero') { state = 'flying'; body.classList.add('is-flying'); land(); }
      if (state === 'map') open();
    };
    if (window.scrollY < 4) go(); else setTimeout(go, RM.matches ? 0 : 650);
  }
  spaces.forEach(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'on-map';
    b.innerHTML = 'Voir sur la vue <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';
    b.addEventListener('click', () => showOnMap(s.id));
    s.el.append(b);
  });
  holes.forEach((h, k) => h.el.querySelector('button').addEventListener('click', () => goMap(() => openHole(k))));
  document.querySelectorAll('[data-goto]').forEach(b => b.addEventListener('click', () => showOnMap(b.dataset.goto)));
  document.querySelectorAll('[data-scroll]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeSheet(); scrollToEl($(a.getAttribute('href'))); }));

  // Mois en cours surligné dans le tableau des horaires
  const nowM = String(parisNow().m);
  document.querySelectorAll('#hours-page tr[data-m]').forEach(tr => tr.classList.toggle('is-now', tr.dataset.m.split(' ').includes(nowM)));

  // Apparition des blocs au défilement (une seule fois, sans boucle)
  if ('IntersectionObserver' in window && !RM.matches) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.rv, .cards article').forEach(el => { el.classList.add('rv'); io.observe(el); });
  } else {
    document.querySelectorAll('.rv').forEach(el => el.classList.add('in'));
  }
})();

// Sur la partie site, la barre Réserver/Appeler flottante laisse la place à la navigation
(() => {
  const stage = document.getElementById('carte');
  if (!stage || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => document.body.classList.toggle('on-page', e.intersectionRatio < 0.15),
    { threshold: [0, 0.15, 0.5] }).observe(stage);
})();
