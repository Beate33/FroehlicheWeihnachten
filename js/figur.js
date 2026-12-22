/* Figuren-Werkstatt: flach malen und in 3D bepixeln, immer dieselbe Figur */
(function () {
  'use strict';
  const PB = window.PB, T = window.THREE, { W, H, D, idx, h, S } = PB;
  const FARBEN = ['#1d2b3a', '#5b6770', '#a9b1b8', '#ffffff', '#5b3a24', '#a06c45', '#f2b98c', '#ffe0bd', '#8f1f2b', '#e4412f', '#ff8a3c', '#ffc93c', '#fff08a', '#2f6b2f', '#5ea63a', '#a5df5c', '#1f7f86', '#4fd0c5', '#2f4a8a', '#2f8fd6', '#9bd7ff', '#5e2f95', '#a86be0', '#ff8fc4'];
  // Jede Seite: Breite, Höhe und der Weg von außen nach innen
  const SEITEN = {
    vorne: { name: 'Vorne', b: W, h: H, t: D, zu: (u, v, i) => [u, H - 1 - v, D - 1 - i], gier: 0, nick: 0.12 },
    hinten: { name: 'Hinten', b: W, h: H, t: D, zu: (u, v, i) => [W - 1 - u, H - 1 - v, i], gier: Math.PI, nick: 0.12 },
    links: { name: 'Links', b: D, h: H, t: W, zu: (u, v, i) => [i, H - 1 - v, u], gier: -Math.PI / 2, nick: 0.12 },
    rechts: { name: 'Rechts', b: D, h: H, t: W, zu: (u, v, i) => [W - 1 - i, H - 1 - v, D - 1 - u], gier: Math.PI / 2, nick: 0.12 },
    oben: { name: 'Oben', b: W, h: D, t: H, zu: (u, v, i) => [u, H - 1 - i, v], gier: 0, nick: 1.35 },
  };
  const WERK = [['stift', 'Malen'], ['plus', 'Dransetzen'], ['radierer', 'Wegnehmen'], ['eimer', 'Füllen'], ['pipette', 'Farbe holen']];
  let f, werk = 'stift', farbe = PB.farbe('#e4412f'), seite = 'vorne', spiegel = false, dicke = 4, laeuft = false;
  let wurzel, flach, buehne, modell, modus, gier = 0.5, nick = 0.2, weit = 3.4, zeit = 0, palette, verlauf, tasten, knoepfe;

  function geaendert() { f.v++; PB.speichern(); neuZeichnen(); }
  function neuZeichnen() {
    if (modell) PB.modellWeg(modell);
    modell = PB.figurModell(f); modell.position.y = modell.userData.form.min * S; modus.szene.add(modell);
    malFlach(); PB.buehne.neu();
  }

  /* ---------- Würfel ändern (gilt für beide Ansichten) ---------- */
  const drin = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D;
  function setz(x, y, z, v) {
    if (!drin(x, y, z)) return;
    f.vox[idx(x, y, z)] = v;
    if (spiegel) f.vox[idx(W - 1 - x, y, z)] = v;
  }
  function saeule(x, y, v) { const a = (D - dicke) >> 1; for (let z = a; z < a + dicke; z++) setz(x, y, z, v); }
  function treffer(vox, u, v) { // vorderster Würfel in der flachen Ansicht
    const s = SEITEN[seite];
    for (let i = 0; i < s.t; i++) { const p = s.zu(u, v, i); if (vox[idx(...p)]) return { p, i }; }
    return null;
  }
  function holFarbe(c) { farbe = c; werk = 'stift'; zeigWerk(); }

  /* ---------- Flach malen ---------- */
  function flachMass() {
    const s = SEITEN[seite], r = flach.parentElement, p = Math.max(6, Math.floor(Math.min((r.clientWidth - 8) / s.b, (r.clientHeight - 8) / s.h)));
    return { s, p };
  }
  function malFlach() {
    if (!flach.isConnected || !flach.parentElement.clientWidth) return;
    const { s, p } = flachMass(), q = Math.min(2, window.devicePixelRatio || 1), c = flach.getContext('2d');
    flach.width = s.b * p * q; flach.height = s.h * p * q; flach.style.width = s.b * p + 'px'; flach.style.height = s.h * p + 'px';
    c.scale(q, q);
    for (let v = 0; v < s.h; v++) for (let u = 0; u < s.b; u++) {
      const t = treffer(f.vox, u, v);
      c.fillStyle = t ? PB.hex(f.vox[idx(...t.p)]) : (u + v) % 2 ? '#e6eef2' : '#f7fafb';
      c.fillRect(u * p, v * p, p, p);
      c.fillStyle = 'rgba(29,43,58,.1)'; c.fillRect(u * p, v * p, p, 1); c.fillRect(u * p, v * p, 1, p);
    }
    c.fillStyle = 'rgba(29,43,58,.35)';
    if (seite !== 'links' && seite !== 'rechts') c.fillRect(s.b * p / 2, 0, 1, s.h * p);
  }
  let strich = null;
  function flachTu(u, v) {
    const s = SEITEN[seite], k = u + ',' + v;
    if (u < 0 || v < 0 || u >= s.b || v >= s.h || strich.da.has(k)) return;
    strich.da.add(k);
    const t = treffer(strich.vox, u, v), front = seite === 'vorne' || seite === 'hinten';
    if (werk === 'pipette') { if (t) holFarbe(f.vox[idx(...t.p)]); return; }
    if (werk === 'eimer') { flachFuellen(u, v, front); return; }
    if (werk === 'radierer') {
      if (!t) return;
      if (front) for (let i = 0; i < s.t; i++) setz(...s.zu(u, v, i), 0); else setz(...t.p, 0);
    } else if (!t) {
      if (!front) { PB.hinweis('Hier ist noch kein Würfel. Mal erst vorne oder setz in 3D einen dran.'); return; }
      const [x, y] = s.zu(u, v, 0); saeule(x, y, farbe);
    } else if (werk === 'plus') { if (t.i > 0) setz(...s.zu(u, v, t.i - 1), farbe); else { PB.hinweis('Weiter nach außen geht es nicht.'); return; } }
    else setz(...t.p, farbe);
    geaendert();
  }
  function flachFuellen(u, v, front) {
    const s = SEITEN[seite], farb = (a, b) => { const t = treffer(strich.vox, a, b); return t ? strich.vox[idx(...t.p)] : 0; };
    const alt = farb(u, v), da = new Set([u + v * s.b]), offen = [[u, v]], liste = []; let amRand = false;
    if (alt === farbe) return;
    while (offen.length) {
      const [a, b] = offen.pop(); liste.push([a, b]);
      if (!a || !b || a === s.b - 1 || b === s.h - 1) amRand = true;
      for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (x >= 0 && y >= 0 && x < s.b && y < s.h && !da.has(x + y * s.b) && farb(x, y) === alt) { da.add(x + y * s.b); offen.push([x, y]); }
    }
    if (!alt && (amRand || !front)) { PB.hinweis('Mal erst einen geschlossenen Umriss, dann kannst du ihn füllen.'); return; }
    for (const [a, b] of liste) { if (alt) setz(...treffer(strich.vox, a, b).p, farbe); else { const [x, y] = s.zu(a, b, 0); saeule(x, y, farbe); } }
    geaendert();
  }
  function flachEreignisse() {
    const wo = (e) => { const r = flach.getBoundingClientRect(), s = SEITEN[seite]; return [Math.floor(((e.clientX - r.left) / r.width) * s.b), Math.floor(((e.clientY - r.top) / r.height) * s.h)]; };
    flach.addEventListener('pointerdown', (e) => {
      if (strich || e.button) return; e.preventDefault(); flach.setPointerCapture(e.pointerId);
      if (werk !== 'pipette') verlauf.merken();
      strich = { id: e.pointerId, da: new Set(), vox: f.vox.slice(), wo: wo(e) }; flachTu(...strich.wo);
    });
    flach.addEventListener('pointermove', (e) => {
      if (!strich || strich.id !== e.pointerId || werk === 'eimer') return;
      const [u, v] = wo(e), [a, b] = strich.wo, n = Math.max(Math.abs(u - a), Math.abs(v - b));
      for (let i = 1; i <= n; i++) { if (!strich) break; flachTu(Math.round(a + ((u - a) * i) / n), Math.round(b + ((v - b) * i) / n)); }
      strich.wo = [u, v];
    });
    const ende = (e) => { if (strich && strich.id === e.pointerId) strich = null; };
    flach.addEventListener('pointerup', ende); flach.addEventListener('pointercancel', ende);
  }

  /* ---------- In 3D bepixeln ---------- */
  const strahl = new T.Raycaster(), maus = new T.Vector2();
  // Läuft den Blickstrahl Würfel für Würfel ab: exakt der angetippte Würfel und seine Seite
  function triff(e, vox) {
    const r = PB.buehne.ren.domElement.getBoundingClientRect();
    maus.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    strahl.setFromCamera(maus, modus.cam);
    const o = strahl.ray.origin, d = strahl.ray.direction, p = [o.x / S + W / 2, o.y / S, o.z / S + D / 2], q = [d.x, d.y, d.z], M = [W, H, D];
    let a = 0, b = Infinity, achse = -1;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(q[i]) < 1e-9) { if (p[i] < 0 || p[i] > M[i]) return null; continue; }
      let t0 = -p[i] / q[i], t1 = (M[i] - p[i]) / q[i]; if (t0 > t1) [t0, t1] = [t1, t0];
      if (t0 > a) { a = t0; achse = i; } b = Math.min(b, t1);
    }
    if (a > b) return null;
    const z = [0, 1, 2].map((i) => Math.min(M[i] - 1, Math.max(0, Math.floor(p[i] + q[i] * (a + 1e-6)))));
    const st = q.map(Math.sign), naechst = [0, 1, 2].map((i) => (st[i] ? (z[i] + (st[i] > 0 ? 1 : 0) - p[i]) / q[i] : Infinity)), dt = q.map((v) => Math.abs(1 / v));
    for (let k = 0; k < 90; k++) {
      if (vox[idx(...z)]) { const n = z.slice(); if (achse >= 0) n[achse] -= st[achse]; return { z, n }; }
      achse = naechst[0] < naechst[1] ? (naechst[0] < naechst[2] ? 0 : 2) : naechst[1] < naechst[2] ? 1 : 2;
      z[achse] += st[achse]; naechst[achse] += dt[achse];
      if (z[achse] < 0 || z[achse] >= M[achse]) return null;
    }
    return null;
  }
  function tu3d(t) {
    const k = t.z.join() + (werk === 'plus' ? '|' + t.n.join() : '');
    if (strich3.da.has(k)) return; strich3.da.add(k);
    if (werk === 'pipette') { holFarbe(f.vox[idx(...t.z)]); return; }
    if (werk === 'plus') { if (!drin(...t.n)) { PB.hinweis('Weiter nach außen geht es nicht.'); return; } setz(...t.n, farbe); }
    else if (werk === 'radierer') setz(...t.z, 0);
    else if (werk === 'eimer') {
      const alt = f.vox[idx(...t.z)], offen = [t.z]; if (alt === farbe) return;
      while (offen.length) {
        const [x, y, z] = offen.pop(); if (!drin(x, y, z) || f.vox[idx(x, y, z)] !== alt) continue;
        setz(x, y, z, farbe); offen.push([x + 1, y, z], [x - 1, y, z], [x, y + 1, z], [x, y - 1, z], [x, y, z + 1], [x, y, z - 1]);
      }
    } else setz(...t.z, farbe);
    geaendert();
  }
  let strich3 = null; const finger = new Map();
  function ereignisse3d(el) {
    let kniff = 0;
    const abstand = () => { const [a, b] = [...finger.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    el.addEventListener('pointerdown', (e) => {
      if (e.target !== PB.buehne.ren.domElement) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId); finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2) { if (strich3 && strich3.neu) verlauf.zurueck(); strich3 = null; kniff = abstand(); return; }
      const t = !laeuft && e.button === 0 && werk !== 'drehen' ? triff(e, f.vox) : null;
      if (t) { if (werk !== 'pipette') verlauf.merken(); strich3 = { da: new Set(), vox: f.vox.slice(), neu: werk !== 'pipette' }; tu3d(t); }
    });
    el.addEventListener('pointermove', (e) => {
      const a = finger.get(e.pointerId); if (!a) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY;
      if (finger.size === 2) { const n = abstand(); if (n > 5) weit = Math.min(6, Math.max(1.6, weit * (kniff / n))); kniff = n; dreh(dx / 2, dy / 2); return; }
      if (strich3) { if (werk !== 'eimer') { const t = triff(e, strich3.vox); if (t) tu3d(t); } return; }
      dreh(dx, dy);
    });
    const ende = (e) => { finger.delete(e.pointerId); strich3 = null; };
    el.addEventListener('pointerup', ende); el.addEventListener('pointercancel', ende);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); weit = Math.min(6, Math.max(1.6, weit * Math.exp(e.deltaY * 0.001))); kamera(); }, { passive: false });
  }
  function dreh(dx, dy) { gier -= dx * 0.009; nick = Math.min(1.45, Math.max(-0.6, nick + dy * 0.009)); kamera(); }
  function kamera() {
    const y = 0.6, c = modus.cam, w = weit * Math.max(1, 0.85 / (c.aspect || 1));
    c.position.set(Math.sin(gier) * Math.cos(nick) * w, y + Math.sin(nick) * w, Math.cos(gier) * Math.cos(nick) * w); c.lookAt(0, y, 0); PB.buehne.neu();
  }

  /* ---------- Gemaltes Bild als Vorlage ---------- */
  function bildHolen() {
    const ein = h('input', { type: 'file', accept: 'image/*' });
    ein.addEventListener('change', () => {
      const d = ein.files[0]; if (!d) return;
      const url = URL.createObjectURL(d), b = new Image();
      b.onload = () => { URL.revokeObjectURL(url); bildFenster(b); };
      b.onerror = () => { URL.revokeObjectURL(url); PB.hinweis('Dieses Bild lässt sich nicht öffnen. Probier ein Foto als JPG oder PNG.'); };
      b.src = url;
    });
    ein.click();
  }
  function bildFenster(bild) {
    const k = Math.min(1, 480 / Math.max(bild.width, bild.height)), bw = Math.max(1, Math.round(bild.width * k)), bh = Math.max(1, Math.round(bild.height * k));
    const c = document.createElement('canvas'); c.width = bw; c.height = bh; const x2 = c.getContext('2d', { willReadFrequently: true }); x2.drawImage(bild, 0, 0, bw, bh);
    const px = x2.getImageData(0, 0, bw, bh).data;
    let weg = 30, zoom = 100, vx = 0, vy = 0, maske, kasten, raster;
    // Papierfarbe örtlich vom Rand her entfernen, auch bei leichtem Schatten
    function freistellen() {
      maske = new Uint8Array(bw * bh).fill(1);
      if (weg > 0) {
        const offen = [], grenze = weg * 1.1, start = []; let r = 0, g = 0, b = 0;
        for (let x = 0; x < bw; x++) start.push(x, x + (bh - 1) * bw); for (let y = 0; y < bh; y++) start.push(y * bw, y * bw + bw - 1);
        const kan = [[], [], []]; for (const i of start) for (let j = 0; j < 3; j++) kan[j].push(px[i * 4 + j]);
        [r, g, b] = kan.map((l) => l.sort((p, q) => p - q)[l.length >> 1]);
        const nah = (i, j) => Math.hypot(px[i * 4] - px[j * 4], px[i * 4 + 1] - px[j * 4 + 1], px[i * 4 + 2] - px[j * 4 + 2]);
        const papier = (i) => px[i * 4 + 3] < 40 || Math.hypot(px[i * 4] - r, px[i * 4 + 1] - g, px[i * 4 + 2] - b) < grenze * 1.8;
        for (const i of start) if (maske[i] && papier(i)) { maske[i] = 0; offen.push(i); }
        while (offen.length) {
          const i = offen.pop(), x = i % bw;
          for (const j of [x ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, i - bw, i + bw]) if (j >= 0 && j < bw * bh && maske[j] && papier(j) && nah(i, j) < grenze * 0.8) { maske[j] = 0; offen.push(j); }
        }
      } else for (let i = 0; i < bw * bh; i++) if (px[i * 4 + 3] < 40) maske[i] = 0;
      // Umfang der Figur suchen, einzelne Krümel zählen nicht
      const sp = new Uint32Array(bw), ze = new Uint32Array(bh); for (let i = 0; i < maske.length; i++) if (maske[i]) { sp[i % bw]++; ze[(i / bw) | 0]++; }
      const von = (l, m) => l.findIndex((n) => n > m), bis = (l, m) => l.length - 1 - [...l].reverse().findIndex((n) => n > m), mx = bh * 0.008, my = bw * 0.008;
      kasten = von(sp, mx) < 0 || von(ze, my) < 0 ? null : [von(sp, mx), von(ze, my), bis(sp, mx) + 1, bis(ze, my) + 1];
    }
    const vor = h('canvas', { class: 'bildvorschau', width: W * 14, height: H * 14 });
    function rechnen() {
      raster = new Int32Array(W * H);
      if (kasten) {
        const g = (Math.max((kasten[2] - kasten[0]) / W, (kasten[3] - kasten[1]) / H) * 100) / zoom, mx = (kasten[0] + kasten[2]) / 2 - vx * g, my = (kasten[1] + kasten[3]) / 2 - vy * g;
        for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
          const x0 = mx + (u - W / 2) * g, y0 = my + (v - H / 2) * g; let n = 0, a = 0, su = [0, 0, 0], dn = 0, du = [0, 0, 0];
          for (let y = Math.floor(y0); y < y0 + g; y++) for (let x = Math.floor(x0); x < x0 + g; x++) {
            n++; if (x < 0 || y < 0 || x >= bw || y >= bh) continue; const i = y * bw + x; if (!maske[i]) continue;
            a++; const p = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]; for (let j = 0; j < 3; j++) su[j] += p[j];
            if (p[0] + p[1] + p[2] < 230) { dn++; for (let j = 0; j < 3; j++) du[j] += p[j]; }
          }
          if (a / n < 0.4) continue;
          // Dunkle Linien bleiben Linien, statt zu verwaschen
          let m = dn > a * 0.38 ? du.map((q) => q / dn) : su.map((q) => q / a);
          const mi = (m[0] + m[1] + m[2]) / 3; m = m.map((q) => Math.max(0, Math.min(255, Math.round((mi + (q - mi) * 1.35) / 17) * 17)));
          raster[v * W + u] = ((m[0] << 16) | (m[1] << 8) | m[2]) + 1;
        }
      }
      const c2 = vor.getContext('2d');
      for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const w = raster[v * W + u]; c2.fillStyle = w ? PB.hex(w) : (u + v) % 2 ? '#e6eef2' : '#f7fafb'; c2.fillRect(u * 14, v * 14, 14, 14); }
    }
    let zieh = null;
    vor.addEventListener('pointerdown', (e) => { vor.setPointerCapture(e.pointerId); zieh = [e.clientX, e.clientY, vx, vy]; });
    vor.addEventListener('pointermove', (e) => { if (!zieh) return; const g = vor.getBoundingClientRect().width / W; vx = zieh[2] + (e.clientX - zieh[0]) / g; vy = zieh[3] + (e.clientY - zieh[1]) / g; rechnen(); });
    vor.addEventListener('pointerup', () => { zieh = null; }); vor.addEventListener('pointercancel', () => { zieh = null; });
    freistellen(); rechnen();
    const zu = PB.fenster('Dein Bild als Pixel', h('div', { class: 'bildteil' }, vor, h('div', { class: 'spalte' },
      h('p', {}, 'Zieh das Bild zurecht, bis es passt.'),
      PB.regler('Größe', zoom, 40, 250, (v) => { zoom = v; rechnen(); }, (v) => v + ' %'),
      PB.regler('Papier wegnehmen', weg, 0, 100, (v) => { weg = v; freistellen(); rechnen(); }),
      PB.regler('Dicke', dicke, 1, D, (v) => { dicke = v; }),
      h('div', { class: 'reihe' }, PB.knopf('Abbrechen', null, () => zu(), 'hell'), PB.knopf('Übernehmen', 'figur', () => {
        if (!raster.some((v) => v)) { PB.hinweis('Es ist kein Bild übrig. Schieb „Papier wegnehmen“ weiter nach links.'); return; }
        verlauf.merken(); f.vox.fill(0); const sp = spiegel; spiegel = false;
        for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) if (raster[v * W + u]) saeule(u, H - 1 - v, raster[v * W + u]);
        spiegel = sp; zu(); seite = 'vorne'; zeigSeite(); geaendert(); bauWerte();
      }, 'gelb')))), 'breit');
  }

  /* ---------- Oberfläche ---------- */
  function zeigWerk() {
    knoepfe.forEach((k, n) => k.setAttribute('aria-pressed', n === werk));
    [...palette.children].forEach((k) => k.setAttribute('aria-pressed', k.dataset.f === PB.hex(farbe)));
    const eigen = palette.querySelector('input'); if (eigen) eigen.value = PB.hex(farbe);
    wurzel.style.setProperty('--farbe', PB.hex(farbe));
  }
  let seitenLeiste, werte;
  function zeigSeite() { [...seitenLeiste.children].forEach((k) => k.setAttribute('aria-pressed', k.dataset.s === seite)); malFlach(); }
  function bauWerte() {
    const wert = (t, k, a, b, z) => PB.regler(t, f[k], a, b, (v) => { f[k] = v; if (k === 'beine') geaendert(); else PB.speichern(); }, z);
    werte.replaceChildren(
      h('h2', {}, 'Das kann sie'), wert('Tempo', 'tempo', 1, 10), wert('Kraft', 'kraft', 1, 10), wert('Leben', 'leben', 1, 10), wert('Sprung', 'sprung', 1, 10),
      h('h2', {}, 'So ist sie gebaut'), wert('Beine', 'beine', 0, 8, (v) => (v ? v : 'hüpft')), PB.regler('Dicke beim Malen', dicke, 1, D, (v) => { dicke = v; }));
  }
  function zeigTeil(t) { wurzel.dataset.teil = t; wurzel.querySelectorAll('.teilwahl button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === t)); PB.buehne.groesse(); malFlach(); }

  PB.ansichten.figur = {
    auf(id, wirt) {
      f = PB.stand.figuren.find((x) => x.id === id); if (!f) return false;
      werk = 'stift'; seite = 'vorne'; laeuft = false; gier = 0.5; nick = 0.2; weit = 3.4; modell = null;
      verlauf = new PB.Verlauf(() => f.vox.slice(), (v) => { f.vox = v; geaendert(); });
      const szene = PB.neueSzene(3), sockel = new T.Mesh(new T.BoxGeometry(1.5, 0.12, 1.5), PB.BOEDEN.a.mats); sockel.position.y = -0.065; sockel.receiveShadow = true; szene.add(sockel);
      modus = { szene, cam: new T.PerspectiveCamera(30, 1, 0.1, 40), passt: () => kamera(), bild: (dt) => { if (!laeuft) return false; zeit += dt; PB.figurBewegen(modell, zeit, 1, 0, false); return true; } };
      knoepfe = new Map(); flach = h('canvas', { class: 'flach', 'aria-label': 'Malfläche' });
      const kn = (n, t) => { const k = PB.knopf(t, n, () => { werk = n; zeigWerk(); }, 'werk'); knoepfe.set(n, k); return k; };
      const spk = PB.knopf('Spiegeln', 'spiegel', () => { spiegel = !spiegel; spk.setAttribute('aria-pressed', spiegel); }, 'werk', { 'aria-pressed': spiegel });
      const lauf = PB.knopf('Laufen', 'laufen', () => { laeuft = !laeuft; lauf.setAttribute('aria-pressed', laeuft); if (!laeuft) PB.figurBewegen(modell, 0, 0, 0, false); neuZeichnen(); }, 'hell klein', { 'aria-pressed': 'false' });
      seitenLeiste = h('div', { class: 'seiten' }, Object.keys(SEITEN).map((s) => h('button', { type: 'button', 'data-s': s, onclick: () => { seite = s; gier = SEITEN[s].gier + 0.35; nick = SEITEN[s].nick; kamera(); zeigSeite(); } }, SEITEN[s].name)));
      palette = h('div', { class: 'palette' }, FARBEN.map((c) => h('button', { type: 'button', 'data-f': c, style: 'background:' + c, 'aria-label': 'Farbe ' + c, onclick: () => { farbe = PB.farbe(c); if (werk === 'radierer' || werk === 'pipette') werk = 'stift'; zeigWerk(); } })),
        h('label', { class: 'eigen', title: 'Eigene Farbe' }, h('input', { type: 'color', 'aria-label': 'Eigene Farbe', oninput: (e) => { farbe = PB.farbe(e.target.value); if (werk === 'radierer' || werk === 'pipette') werk = 'stift'; zeigWerk(); } })));
      werte = h('div', { class: 'werte kasten' });
      buehne = h('div', { class: 'buehne himmel' }, h('div', { class: 'buehnenknoepfe' }, lauf));
      const teil = (t, n, s) => h('button', { type: 'button', 'data-t': t, onclick: () => zeigTeil(t) }, PB.symbol(s), h('span', {}, n));
      wurzel = h('div', { class: 'werkstatt', 'data-teil': 'malen' },
        h('header', { class: 'kopf' }, PB.knopf('Fertig', 'pfeil', () => PB.geh(''), 'hell', { 'aria-label': 'Fertig, zurück zur Übersicht' }), PB.name(f, PB.speichern),
          h('div', { class: 'reihe' }, PB.knopf('', 'zurueck', () => verlauf.zurueck(), 'hell nur', { 'aria-label': 'Rückgängig' }), PB.knopf('', 'vor', () => verlauf.vor(), 'hell nur', { 'aria-label': 'Wiederholen' }), PB.knopf('Bild laden', 'bild', bildHolen, 'gelb', { 'aria-label': 'Gemaltes Bild laden' }))),
        h('nav', { class: 'teilwahl' }, teil('malen', 'Malen', 'stift'), teil('drei', '3D', 'dose3d'), teil('werte', 'Werte', 'regler')),
        h('div', { class: 'flaechen' }, h('section', { class: 'flachteil kasten' }, seitenLeiste, h('div', { class: 'flachrahmen' }, flach)), buehne, werte),
        h('footer', { class: 'werkzeug' }, h('div', { class: 'werkleiste' }, WERK.map(([n, t]) => kn(n, t)), kn('drehen', 'Drehen'), spk), palette));
      wirt.append(wurzel); PB.buehne.zeigen(buehne, modus); flachEreignisse(); ereignisse3d(buehne); bauWerte(); zeigWerk(); zeigSeite(); zeigTeil('malen'); neuZeichnen(); kamera();
      this.ro = new ResizeObserver(malFlach); this.ro.observe(flach.parentElement);
      tasten = PB.verlaufTasten(verlauf); window.addEventListener('keydown', tasten);
    },
    zu() { this.ro.disconnect(); window.removeEventListener('keydown', tasten); if (modell) PB.modellWeg(modell); modell = null; strich = strich3 = null; finger.clear(); },
  };
})();
