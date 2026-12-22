/* Level-Bauer: Böden malen, Dinge setzen, Regeln einstellen */
(function () {
  'use strict';
  const PB = window.PB, T = window.THREE, { h } = PB;
  let g, wurzel, buehne, modus, modell, reiter, auswahl, gier, weit, mitte, verlauf, tasten, leiste, gegnerFigur, zeiger;

  const feld = (x, z) => z * g.n + x;
  const ding = (x, z) => g.dinge.find((o) => o.x === x && o.z === z);
  let bauUhr = false;
  function neuBauen() {
    if (bauUhr) return; bauUhr = true; // höchstens einmal je Bild neu aufbauen
    requestAnimationFrame(() => { bauUhr = false; if (!modus) return; if (modell) modell.userData.weg(); modell = PB.levelModell(g, true); modus.szene.add(modell); PB.buehne.neu(); });
  }
  function geaendert() { PB.speichern(); neuBauen(); }

  function setzen(x, z, tippen) {
    if (x < 0 || z < 0 || x >= g.n || z >= g.n) return;
    if (reiter === 'boden') {
      const t = auswahl.boden === 'schach' ? PB.schach(x, z) : auswahl.boden; if (g.boden[feld(x, z)] === t) return;
      if (g.typ === 'snake' && PB.BOEDEN[t].tief && ding(x, z) && ding(x, z).t === 'start') { PB.hinweis('Hier startet die Schlange.'); return; }
      g.boden = g.boden.slice(0, feld(x, z)) + t + g.boden.slice(feld(x, z) + 1); geaendert(); return;
    }
    if (reiter !== 'dinge') return;
    const t = auswahl.ding, da = ding(x, z);
    if (t === 'weg') { if (da && da.t === 'start') { if (tippen) PB.hinweis('Der Start muss bleiben. Du kannst ihn aber versetzen.'); } else if (da) { g.dinge = g.dinge.filter((o) => o !== da); geaendert(); } return; }
    if (!tippen && (t === 'start' || t === 'ziel' || t === 'gegner')) return;
    if (da && da.t === 'start' && t !== 'start') { if (tippen) PB.hinweis('Hier ist der Start. Nimm ein anderes Feld.'); return; }
    if (da && da.t === t && t !== 'gegner') return;
    if (t === 'start' && g.typ === 'snake' && PB.BOEDEN[g.boden[feld(x, z)]].tief) { PB.hinweis('Die Schlange braucht festen Boden zum Starten.'); return; }
    g.dinge = g.dinge.filter((o) => o !== da && !((t === 'start' || t === 'ziel') && o.t === t));
    g.dinge.push(t === 'gegner' ? { x, z, t, f: PB.figur(gegnerFigur).id } : { x, z, t });
    if (t === 'ziel' && g.regel !== 'ziel') { g.regel = 'ziel'; PB.hinweis('Jetzt gewinnt, wer das Ziel erreicht. Ändern kannst du das unter „Regeln“.'); }
    geaendert();
  }
  function groesse(n) {
    if (n === g.n) return; verlauf.merken();
    const v = Math.floor((n - g.n) / 2); let b = '';
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const a = x - v, c = z - v; b += a >= 0 && c >= 0 && a < g.n && c < g.n ? g.boden[c * g.n + a] : PB.schach(a & 1, c & 1); }
    const da = new Set(), neu = [];
    for (const o of [...g.dinge].sort((a, c) => (c.t === 'start') - (a.t === 'start'))) {
      let x = o.x + v, z = o.z + v;
      if (o.t === 'start' || o.t === 'ziel') { x = Math.min(n - 1, Math.max(0, x)); z = Math.min(n - 1, Math.max(0, z)); }
      if (x < 0 || z < 0 || x >= n || z >= n || da.has(x + '.' + z)) continue; da.add(x + '.' + z); neu.push(Object.assign({}, o, { x, z }));
    }
    g.n = n; g.boden = b; g.dinge = neu; weit = 1; mitte.set(0, 0, 0); kamera(); geaendert(); bauLeiste();
  }

  /* ---------- Kamera und Finger ---------- */
  function kamera() {
    const c = modus.cam, a = c.aspect || 1, w = g.n * 1.95 * weit * Math.max(1, 1.15 / a), n = 0.95;
    c.position.set(mitte.x + Math.sin(gier) * Math.cos(n) * w, Math.sin(n) * w, mitte.z + Math.cos(gier) * Math.cos(n) * w); c.lookAt(mitte.x, 0, mitte.z); PB.buehne.neu();
  }
  const strahl = new T.Raycaster(), maus = new T.Vector2(), ebene = new T.Plane(new T.Vector3(0, 1, 0), 0), punkt = new T.Vector3();
  function wo(e) {
    const r = PB.buehne.ren.domElement.getBoundingClientRect(); maus.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    strahl.setFromCamera(maus, modus.cam); if (!strahl.ray.intersectPlane(ebene, punkt)) return null;
    return [Math.floor(punkt.x + g.n / 2), Math.floor(punkt.z + g.n / 2)];
  }
  function ereignisse(el) {
    const finger = new Map(); let strich = null, kniff = null;
    const lage = () => { const [a, b] = [...finger.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), w: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const schieb = (dx, dy) => {
      const k = (g.n * 1.5 * weit) / el.clientHeight, s = Math.sin(gier), c = Math.cos(gier), m = g.n / 2;
      mitte.x = Math.max(-m, Math.min(m, mitte.x - (dx * c + dy * s) * k)); mitte.z = Math.max(-m, Math.min(m, mitte.z + (dx * s - dy * c) * k));
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.target !== PB.buehne.ren.domElement) return; e.preventDefault(); el.setPointerCapture(e.pointerId); finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2) { if (strich && strich.neu) verlauf.zurueck(); strich = null; kniff = lage(); return; }
      if (e.button || reiter === 'regeln') return;
      const p = wo(e); if (!p) return;
      const vorher = JSON.stringify(g); verlauf.merken(); strich = { p, neu: true }; setzen(p[0], p[1], true); if (JSON.stringify(g) === vorher) strich.gleich = true;
    });
    el.addEventListener('pointermove', (e) => {
      const p = wo(e); zeig(p);
      const a = finger.get(e.pointerId); if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY;
      if (finger.size === 2) { const n = lage(); if (n.d > 10) weit = Math.min(1.6, Math.max(0.3, weit * (kniff.d / n.d))); let dw = n.w - kniff.w; if (dw > Math.PI) dw -= 2 * Math.PI; if (dw < -Math.PI) dw += 2 * Math.PI; gier += dw; schieb(n.x - kniff.x, n.y - kniff.y); kniff = n; kamera(); return; }
      if (strich) {
        if (!p) return; const [u, v] = strich.p, n = Math.max(Math.abs(p[0] - u), Math.abs(p[1] - v));
        for (let i = 1; i <= n; i++) setzen(Math.round(u + ((p[0] - u) * i) / n), Math.round(v + ((p[1] - v) * i) / n), false); strich.p = p; return;
      }
      if (e.buttons & 6 || reiter === 'regeln') { gier -= dx * 0.008; kamera(); }
    });
    const ende = (e) => { finger.delete(e.pointerId); strich = null; };
    el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende); el.addEventListener('pointerleave', () => zeig(null));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); weit = Math.min(1.6, Math.max(0.3, weit * Math.exp(e.deltaY * 0.001))); kamera(); }, { passive: false });
  }
  function zeig(p) {
    const an = !!p && reiter !== 'regeln' && p[0] >= 0 && p[1] >= 0 && p[0] < g.n && p[1] < g.n;
    if (an) zeiger.position.set(PB.mitte(g, p[0]), 0.03, PB.mitte(g, p[1]));
    if (an || zeiger.visible) PB.buehne.neu(); zeiger.visible = an;
  }

  /* ---------- Oberfläche ---------- */
  const kachel = (bild, name, an, tu, klasse) => h('button', { type: 'button', class: 'kachel ' + (klasse || ''), 'aria-pressed': !!an, onclick: tu }, typeof bild === 'string' ? h('img', { src: bild, alt: '' }) : bild, h('span', {}, name));
  const figurenWahl = (titel, an, tu) => [h('h2', {}, titel), h('div', { class: 'kacheln' }, PB.stand.figuren.map((f) => kachel(PB.figurBild(f), f.name, f.id === an, () => tu(f.id), 'figur')))];
  function schachBild() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 4; i++) x.drawImage(PB.BOEDEN[(i + (i >> 1)) % 2 ? 'b' : 'a'].oben.image, (i % 2) * 16, (i >> 1) * 16); return c.toDataURL(); }
  const wahl = (titel, liste, an, tu) => [h('h2', {}, titel), h('div', { class: 'schalter' }, liste.map(([w, t]) => h('button', { type: 'button', 'aria-pressed': w === an, onclick: () => { tu(w); bauLeiste(); } }, t)))];
  function bauLeiste() {
    let in_;
    if (reiter === 'boden') {
      in_ = [h('div', { class: 'kacheln' }, kachel(schachBild(), 'Schachbrett', auswahl.boden === 'schach', () => { auswahl.boden = 'schach'; bauLeiste(); }), Object.keys(PB.BOEDEN).map((k) => kachel(PB.bodenBild(k), PB.BOEDEN[k].name, auswahl.boden === k, () => { auswahl.boden = k; bauLeiste(); }))),
        PB.knopf('Alles damit füllen', 'fuellen', () => {
          if (g.typ === 'snake' && auswahl.boden !== 'schach' && PB.BOEDEN[auswahl.boden].tief) { PB.hinweis('Dann hätte die Schlange keinen Platz mehr.'); return; }
          verlauf.merken(); let b = ''; for (let z = 0; z < g.n; z++) for (let x = 0; x < g.n; x++) b += auswahl.boden === 'schach' ? PB.schach(x, z) : auswahl.boden; g.boden = b; geaendert();
        }, 'hell')];
    } else if (reiter === 'dinge') {
      const arten = g.typ === 'snake' ? ['start', 'kiste', 'fels', 'mauer', 'baum'] : ['start', 'gegner', 'ziel', 'kiste', 'fels', 'mauer', 'baum'];
      const nimm = (t) => () => { auswahl.ding = t; bauLeiste(); };
      in_ = [h('div', { class: 'kacheln' }, arten.map((t) => kachel(t === 'start' ? PB.figurBild(PB.figur(g.held)) : t === 'gegner' ? PB.figurBild(PB.figur(gegnerFigur)) : PB.dingBild(t), PB.DINGE[t].name, auswahl.ding === t, nimm(t), t)), kachel(PB.symbol('radierer'), 'Wegnehmen', auswahl.ding === 'weg', nimm('weg')))];
      if (auswahl.ding === 'start') in_.push(...figurenWahl(g.typ === 'snake' ? 'Wer ist der Schlangenkopf?' : 'Mit wem spielst du?', PB.figur(g.held).id, (id) => { verlauf.merken(); g.held = id; geaendert(); bauLeiste(); }));
      if (auswahl.ding === 'gegner') in_.push(...figurenWahl('Welcher Gegner?', PB.figur(gegnerFigur).id, (id) => { gegnerFigur = id; bauLeiste(); }));
    } else {
      const sp = PB.speichern;
      in_ = [...wahl('Wie groß ist der Platz?', [[10, 'Klein'], [14, 'Mittel'], [20, 'Groß']], g.n, groesse)];
      if (g.typ === 'kampf') in_.push(...wahl('Wann hast du gewonnen?', [['gegner', 'Alle Gegner besiegt'], ['ziel', 'Ziel erreicht']], g.regel, (w) => { g.regel = w; sp(); }));
      else in_.push(h('h2', {}, 'Die Schlange'), PB.regler('Tempo', g.tempo, 1, 10, (v) => { g.tempo = v; sp(); }), PB.regler('Äpfel zum Gewinnen', g.aepfel, 3, 40, (v) => { g.aepfel = v; sp(); }), ...wahl('Was passiert am Rand?', [[true, 'Autsch'], [false, 'Drüben wieder raus']], g.rand, (w) => { g.rand = w; sp(); }));
    }
    leiste.replaceChildren(...in_);
    wurzel.querySelectorAll('.teilwahl button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === reiter));
  }
  function spielen() {
    if (g.typ === 'kampf' && g.regel === 'ziel' && !g.dinge.some((o) => o.t === 'ziel')) { reiter = 'dinge'; auswahl.ding = 'ziel'; bauLeiste(); PB.hinweis('Setz zuerst das Ziel auf den Platz.'); return; }
    if (g.typ === 'kampf' && g.regel === 'gegner' && !g.dinge.some((o) => o.t === 'gegner')) { reiter = 'dinge'; auswahl.ding = 'gegner'; bauLeiste(); PB.hinweis('Setz zuerst einen Gegner auf den Platz.'); return; }
    PB.geh('spielen/' + g.id);
  }

  PB.ansichten.level = {
    auf(id, wirt) {
      g = PB.spiel(id); if (!g) return false;
      reiter = 'boden'; auswahl = { boden: 'schach', ding: g.typ === 'snake' ? 'kiste' : 'gegner' }; gier = 0; weit = 1; mitte = new T.Vector3(); modell = null;
      gegnerFigur = (g.dinge.find((o) => o.t === 'gegner') || {}).f || (PB.stand.figuren[1] || PB.stand.figuren[0]).id;
      const teile = ['n', 'boden', 'dinge', 'held', 'regel'];
      verlauf = new PB.Verlauf(() => JSON.stringify(teile.map((k) => g[k])), (s) => { const alt = g.n; JSON.parse(s).forEach((w, i) => { g[teile[i]] = w; }); if (alt !== g.n) kamera(); geaendert(); bauLeiste(); });
      modus = { szene: PB.neueSzene(20), cam: new T.PerspectiveCamera(32, 1, 0.5, 200), passt: () => kamera() };
      zeiger = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, depthWrite: false })); zeiger.visible = false; modus.szene.add(zeiger);
      const dreh = (w) => () => { gier += w; kamera(); }, zoom = (z) => () => { weit = Math.min(1.6, Math.max(0.3, weit * z)); kamera(); };
      buehne = h('div', { class: 'buehne himmel' }, h('div', { class: 'buehnenknoepfe' }, PB.knopf('', 'drehen', dreh(Math.PI / 4), 'hell nur', { 'aria-label': 'Platz drehen' }), PB.knopf('', 'plus', zoom(0.8), 'hell nur', { 'aria-label': 'Näher ran' }), PB.knopf('', 'minus', zoom(1.25), 'hell nur', { 'aria-label': 'Weiter weg' })));
      leiste = h('div', { class: 'leiste' });
      const teil = (t, n, s) => h('button', { type: 'button', 'data-t': t, onclick: () => { reiter = t; bauLeiste(); } }, PB.symbol(s), h('span', {}, n));
      wurzel = h('div', { class: 'levelbauer' },
        h('header', { class: 'kopf' }, PB.knopf('Fertig', 'pfeil', () => PB.geh(''), 'hell', { 'aria-label': 'Fertig, zurück zur Übersicht' }), PB.name(g, PB.speichern),
          h('div', { class: 'reihe' }, PB.knopf('', 'zurueck', () => verlauf.zurueck(), 'hell nur', { 'aria-label': 'Rückgängig' }), PB.knopf('', 'vor', () => verlauf.vor(), 'hell nur', { 'aria-label': 'Wiederholen' }), PB.knopf('Spielen', 'spielen', spielen, 'gelb'))),
        buehne, h('aside', { class: 'kasten bauleiste' }, h('nav', { class: 'teilwahl' }, teil('boden', 'Boden', 'fuellen'), teil('dinge', 'Dinge', 'dose3d'), teil('regeln', 'Regeln', 'regler')), leiste));
      wirt.append(wurzel); PB.buehne.zeigen(buehne, modus); ereignisse(buehne); bauLeiste(); neuBauen(); kamera();
      tasten = PB.verlaufTasten(verlauf); window.addEventListener('keydown', tasten);
    },
    zu() { window.removeEventListener('keydown', tasten); if (modell) modell.userData.weg(); modell = null; modus = null; },
  };
})();
