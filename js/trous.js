// Fiches des 9 trous : dessin 3D, distances, boussole et mesures du green
(() => {
  const T = window.__TROUS, box = document.getElementById('fiche-trou'), nav = document.getElementById('fiche-nav');
  if (!T || !box || !nav) return;
  const NOM = { j: 'Départ jaune', b: 'Départ bleu', r: 'Départ rouge' }, ORDRE = ['j', 'b', 'r'];
  const row = n => document.querySelector(`#trous tr[data-hole="${n}"]`);
  let cur = 0, vu = false;
  const voisins = () => [cur % 9 + 1, (cur + 7) % 9 + 1].forEach(k => ['trou', 'green'].forEach(t => { new Image().src = `assets/fiches/${t}-${k}.webp`; }));

  function dessin(n) {
    const t = T[n], p = t.pos, d = t.carte;
    const m = k => d[ORDRE.indexOf(k)];
    const deps = Object.entries(p.dep).map(([k, [x, y]]) => ({ k, x, y, droite: x > 50 }));
    const arcs = Object.entries(p.arcs).filter(a => a[1].length > 4);
    const puce = e => {
      if (e.k.length === 1) return `<span class="ft-${e.k}">${m(e.k)}</span>`;
      return `<span class="ft-multi">${[...e.k].map(c => `<i class="ft-${c}"></i>`).join('')}</span><span class="ft-nuit">${m(e.k[0])}</span>`;
    };
    return { arcs, html: `<div class="ft-img" style="--w:${p.w};--h:${p.h}">
      <img src="assets/fiches/trou-${n}.webp" width="${p.w}" height="${p.h}" alt="Le trou ${n} vu du ciel, du départ en bas au green en haut">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${arcs.map(a => `<polyline class="ft-arc" points="${a[1].map(q => q.join()).join(' ')}"/>`).join('')}
        ${deps.map(e => `<line class="ft-fil" x1="${e.x}" y1="${e.y}" x2="${e.droite ? 104 : -4}" y2="${e.y}"/>`).join('')}
      </svg>
      ${arcs.map(a => { const q = a[1][Math.floor(a[1].length * (a[0] === '50' ? .8 : .22))]; return `<span class="ft-m" style="left:${q[0]}%;top:${q[1]}%">${a[0]} m</span>`; }).join('')}
      ${deps.map(e => `<i class="ft-pt ft-${e.k[0]}" style="left:${e.x}%;top:${e.y}%"></i>
      <span class="ft-et" style="top:${e.y}%;${e.droite ? 'left' : 'right'}:104%">${puce(e)}</span>`).join('')}
    </div>` };
  }

  function green(n) {
    const g = T[n].g, k = 100 / g.cote, h = g.l * k / 2, l = g.w * k / 2, L = Math.round(g.l), W = Math.round(g.w);
    const an = ((g.ang + 90) % 180 + 180) % 180 - 90, ra = an * Math.PI / 180;
    const at = (a, b) => `x="${g.cx + a * Math.cos(ra) - b * Math.sin(ra)}" y="${g.cy + a * Math.sin(ra) + b * Math.cos(ra)}"`;
    return `<div class="ft-rond"><img src="assets/fiches/green-${n}.webp" width="680" height="680" alt="Le green du trou ${n} vu du dessus">
      <svg viewBox="0 0 100 100" aria-hidden="true"><path transform="translate(${g.cx} ${g.cy}) rotate(${an})" d="M${-l} 0H${l}M${-l} -2.5v5M${l} -2.5v5M0 ${-h}V${h}M-2.5 ${-h}h5M-2.5 ${h}h5"/>
      <text ${at(l > 17 ? l * .5 : -l - 8, 0)}>${W} m</text><text ${at(0, h * .5)}>${L} m</text></svg></div>
      <p class="ft-green">Green de ${L} m de long et ${W} m de large</p>`;
  }

  function boussole(a) {
    return `<svg class="ft-nord" viewBox="0 0 100 100" role="img" aria-label="Boussole"><g transform="rotate(${a} 50 50)"><circle cx="50" cy="50" r="27"/><path class="n" d="M50 20 57 50H43Z"/><path class="s" d="M50 80 57 50H43Z"/>
      ${[['N', 50, 9], ['E', 91, 50], ['S', 50, 91], ['O', 9, 50]].map(q => `<text transform="translate(${q[1]} ${q[2]}) rotate(${-a})">${q[0]}</text>`).join('')}</g></svg>`;
  }

  function show(n) {
    n = (n + 8) % 9 + 1;
    if (n === cur) return;
    cur = n;
    const t = T[n], r = row(n), si = +r.dataset.si, im = dessin(n);
    box.innerHTML = `<div class="ft-infos">
        <div class="ft-tete"><b>${n}</b><p>Par ${r.dataset.par}<small>Coups reçus : ${t.carte[3]}</small><small>${si === 1 ? 'Le plus difficile' : si === 9 ? 'Le plus facile' : si + 'e plus difficile'} des 9</small></p></div>
        <ul>${ORDRE.map((c, i) => `<li><i class="ft-${c}"></i>${NOM[c]}<strong>${t.carte[i]} m</strong></li>`).join('')}</ul>
        <p class="ft-mot">${r.dataset.note}</p>
        ${t.note ? `<p class="ft-conf">${t.note}</p>` : ''}
        <button type="button" class="btn-line ft-3d">Voir sur la vue 3D</button>
      </div>
      <div class="ft-scene">${im.html}</div>
      <div class="ft-cote">${green(n)}${im.arcs.length ? '<p class="ft-aide">Arcs blancs : distance jusqu\'au centre du green</p>' : ''}${boussole(t.nord)}</div>`;
    box.querySelector('.ft-3d').addEventListener('click', () => r.querySelector('button').click());
    // les voisins sont préparés d'avance, pour passer d'un trou à l'autre sans attente
    if (vu) voisins();
    [...nav.children].forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === n));
  }

  nav.innerHTML = Object.keys(T).map(n => `<button type="button" aria-label="Fiche du trou ${n}">${n}</button>`).join('');
  nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.textContent); });
  nav.addEventListener('keydown', e => {
    const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!s) return;
    e.preventDefault(); e.stopPropagation(); show(cur + s); nav.children[cur - 1].focus();
  });
  window.__fiche = show;
  show(1);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); vu = true; voisins(); } }, { rootMargin: '600px' });
    io.observe(box);
  }
})();
