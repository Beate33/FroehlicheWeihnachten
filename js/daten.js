/* Daten: Figuren, Spiele, Speichern und Laden */
(function () {
  'use strict';
  const PB = (window.PB = {});

  // Eine Figur ist ein Raster aus Würfeln: 20 breit, 24 hoch, 12 tief.
  // z = 0 ist hinten, z = 11 ist vorne. Wert 0 = leer, sonst Farbe + 1.
  const W = 20, H = 24, D = 12;
  PB.W = W; PB.H = H; PB.D = D;
  PB.idx = (x, y, z) => x + W * (y + H * z);
  PB.leer = () => new Int32Array(W * H * D);
  PB.farbe = (hex) => parseInt(hex.slice(1), 16) + 1;
  PB.hex = (v) => '#' + (v - 1).toString(16).padStart(6, '0');
  PB.neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- Würfel platzsparend als Text ablegen ---------- */
  function packen(vox) {
    const pal = [], nr = new Map(), teile = [];
    let i = 0;
    while (i < vox.length) {
      const v = vox[i];
      let n = 1;
      while (i + n < vox.length && vox[i + n] === v) n++;
      let p = 0;
      if (v) {
        if (!nr.has(v)) { pal.push(PB.hex(v)); nr.set(v, pal.length); }
        p = nr.get(v);
      }
      teile.push(n.toString(36) + '.' + p.toString(36));
      i += n;
    }
    return { p: pal, v: teile.join(',') };
  }
  function auspacken(d) {
    const vox = PB.leer();
    let i = 0;
    for (const t of String(d.v).split(',')) {
      const [n, p] = t.split('.').map((s) => parseInt(s, 36));
      if (!(n > 0) || i + n > vox.length) throw new Error('Figur beschädigt');
      if (p) {
        const f = d.p[p - 1];
        if (!/^#[0-9a-f]{6}$/i.test(f)) throw new Error('Farbe beschädigt');
        vox.fill(PB.farbe(f), i, i + n);
      }
      i += n;
    }
    return vox;
  }

  /* ---------- Beispielfiguren ---------- */
  function maler(vox) {
    return (x0, x1, y0, y1, z0, z1, hex) => {
      const c = hex ? PB.farbe(hex) : 0;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) vox[PB.idx(x, y, z)] = c;
    };
  }
  function held() {
    const v = PB.leer(), b = maler(v);
    // Beine und Stiefel
    for (const x of [6, 11]) { b(x, x + 2, 2, 5, 4, 7, '#2f4a8a'); b(x, x + 2, 0, 1, 4, 8, '#5b3a24'); }
    // Körper, Gürtel
    b(5, 14, 6, 12, 3, 8, '#2f8fd6'); b(5, 14, 6, 6, 3, 8, '#5b3a24'); b(9, 10, 6, 6, 8, 8, '#ffc93c');
    // Arme und Hände
    for (const x of [2, 15]) { b(x, x + 2, 8, 12, 4, 7, '#2471b0'); b(x, x + 2, 6, 7, 4, 7, '#f2b98c'); }
    // Schal
    b(5, 14, 12, 13, 2, 9, '#e4412f'); b(11, 12, 9, 11, 9, 9, '#e4412f');
    // Kopf
    b(4, 15, 14, 21, 2, 9, '#f2b98c');
    b(4, 15, 20, 22, 2, 9, '#7a4524'); b(4, 15, 15, 20, 1, 3, '#7a4524');
    b(5, 14, 23, 23, 3, 8, '#7a4524'); b(4, 7, 19, 19, 9, 9, '#7a4524'); b(12, 13, 19, 19, 9, 9, '#7a4524');
    // Gesicht
    for (const x of [6, 12]) { b(x, x + 1, 16, 18, 9, 9, '#ffffff'); }
    b(7, 7, 16, 17, 9, 9, '#1d2b3a'); b(12, 12, 16, 17, 9, 9, '#1d2b3a');
    b(9, 10, 15, 15, 9, 9, '#b8523c');
    return v;
  }
  function monster() {
    const v = PB.leer(), b = maler(v);
    for (let z = 0; z < D; z++) for (let y = 0; y < 17; y++) for (let x = 0; x < W; x++) {
      const a = (x - 9.5) / 8.6, e = (y - 4) / (y < 4 ? 7 : 11.5), c = (z - 5.5) / 5.8;
      const r = a * a + e * e + c * c;
      if (r <= 1) v[PB.idx(x, y, z)] = PB.farbe(y < 2 ? '#5e2f95' : y > 11 ? '#a86be0' : '#8347c4');
    }
    const vorne = (x, y, hex) => { for (let z = D - 1; z >= 0; z--) if (v[PB.idx(x, y, z)]) { v[PB.idx(x, y, z)] = PB.farbe(hex); return; } };
    for (const x0 of [4, 12]) for (let x = x0; x < x0 + 4; x++) for (let y = 7; y < 11; y++) vorne(x, y, '#ffffff');
    for (const x0 of [6, 12]) for (let x = x0; x < x0 + 2; x++) for (let y = 7; y < 9; y++) vorne(x, y, '#1d2b3a');
    for (let x = 6; x < 14; x++) { vorne(x, 4, '#2a1245'); if (x > 6 && x < 13) vorne(x, 3, '#2a1245'); }
    vorne(7, 4, '#ffffff'); vorne(12, 4, '#ffffff');
    // Hörner
    for (const [x, s] of [[4, -1], [14, 1]]) { b(x, x + 1, 12, 16, 5, 6, '#ffc93c'); b(x + s, x + 1 + s, 16, 18, 5, 6, '#ffe08a'); }
    return v;
  }

  /* ---------- Spiele ---------- */
  // Böden: a/b = Gras hell/dunkel, w = Wasser, s = Sand, e = Erde, p = Steinplatten, n = Schnee, l = Lava
  PB.schach = (x, z) => ((x + z) % 2 ? 'b' : 'a');
  function platz(n) {
    let s = '';
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) s += PB.schach(x, z);
    return s;
  }
  PB.neuesSpiel = function (typ) {
    const n = typ === 'snake' ? 14 : 14, m = n >> 1, F = PB.stand.figuren;
    const nr = PB.stand.spiele.filter((s) => s.typ === typ).length + 1;
    const g = {
      id: PB.neueId(), name: (typ === 'snake' ? 'Snake ' : 'Kampfplatz ') + nr, typ, n, boden: platz(n),
      dinge: [{ x: m, z: typ === 'snake' ? m : n - 3, t: 'start' }],
      held: F[0].id, regel: 'gegner', tempo: 4, aepfel: 15, rand: true,
    };
    if (typ === 'kampf') g.dinge.push({ x: m, z: 3, t: 'gegner', f: (F[1] || F[0]).id });
    return g;
  };
  function ersterPlatz(heldId, monsterId) {
    const n = 14, b = platz(n).split('');
    const boden = (x, z, t) => (b[z * n + x] = t);
    for (const [x, z] of [[2, 5], [3, 5], [2, 6], [3, 6], [4, 6], [3, 7], [10, 6], [11, 6], [10, 7], [11, 7], [11, 8]]) boden(x, z, 'w');
    const d = [{ x: 7, z: 11, t: 'start' }, { x: 4, z: 3, t: 'gegner', f: monsterId }, { x: 10, z: 2, t: 'gegner', f: monsterId }];
    for (const [x, z, t] of [[0, 0, 'baum'], [13, 0, 'baum'], [0, 13, 'baum'], [13, 13, 'baum'], [6, 7, 'kiste'], [7, 7, 'kiste'], [2, 10, 'fels'], [11, 11, 'fels'], [6, 4, 'mauer'], [7, 4, 'mauer'], [8, 4, 'mauer'], [12, 3, 'kiste']]) d.push({ x, z, t });
    return { id: PB.neueId(), name: 'Grüner Kampfplatz', typ: 'kampf', n, boden: b.join(''), dinge: d, held: heldId, regel: 'gegner', tempo: 4, aepfel: 15, rand: true };
  }

  PB.neueFigur = function (name, vox, werte) {
    return Object.assign({ id: PB.neueId(), name, vox: vox || PB.leer(), beine: 0, tempo: 5, kraft: 5, leben: 5, sprung: 5, v: 1 }, werte || {});
  };
  PB.figur = (id) => PB.stand.figuren.find((f) => f.id === id) || PB.stand.figuren[0];
  PB.spiel = (id) => PB.stand.spiele.find((s) => s.id === id);

  /* ---------- Speichern ---------- */
  const PLATZ = 'pixel-baukasten-1';
  const figurText = (f) => Object.assign({}, f, { vox: packen(f.vox) });
  PB.alsText = () => JSON.stringify({ app: 'pixel-baukasten', version: 1, figuren: PB.stand.figuren.map(figurText), spiele: PB.stand.spiele });

  const zahl = (v, a, b, sonst) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : sonst);
  const TYPEN = ['start', 'ziel', 'gegner', 'kiste', 'mauer', 'fels', 'baum'];
  function pruefen(text) {
    const d = JSON.parse(text);
    if (!d || d.app !== 'pixel-baukasten' || !Array.isArray(d.figuren) || !Array.isArray(d.spiele)) throw new Error('Falsche Datei');
    const figuren = d.figuren.map((f) => ({
      id: String(f.id), name: String(f.name || 'Figur').slice(0, 24), vox: auspacken(f.vox), v: 1,
      beine: zahl(f.beine, 0, 8, 0), tempo: zahl(f.tempo, 1, 10, 5), kraft: zahl(f.kraft, 1, 10, 5), leben: zahl(f.leben, 1, 10, 5), sprung: zahl(f.sprung, 1, 10, 5),
    }));
    const spiele = d.spiele.map((s) => {
      const n = zahl(s.n, 6, 30, 14);
      if (typeof s.boden !== 'string' || s.boden.length !== n * n || /[^abwsepnl]/.test(s.boden)) throw new Error('Level beschädigt');
      return {
        id: String(s.id), name: String(s.name || 'Spiel').slice(0, 24), typ: s.typ === 'snake' ? 'snake' : 'kampf', n, boden: s.boden,
        dinge: (s.dinge || []).filter((o) => TYPEN.includes(o.t) && o.x >= 0 && o.z >= 0 && o.x < n && o.z < n).map((o) => (o.t === 'gegner' ? { x: o.x | 0, z: o.z | 0, t: o.t, f: String(o.f) } : { x: o.x | 0, z: o.z | 0, t: o.t })),
        held: String(s.held), regel: s.regel === 'ziel' ? 'ziel' : 'gegner', tempo: zahl(s.tempo, 1, 10, 4), aepfel: zahl(s.aepfel, 3, 40, 15), rand: s.rand !== false,
      };
    });
    return { figuren, spiele };
  }

  let uhr = 0;
  PB.jetztSpeichern = function () {
    clearTimeout(uhr); uhr = 0;
    try { localStorage.setItem(PLATZ, PB.alsText()); return true; } catch (e) {
      if (PB.hinweis) PB.hinweis('Speichern klappt hier gerade nicht. Sichere deine Sachen als Datei.');
      return false;
    }
  };
  PB.speichern = function () { clearTimeout(uhr); uhr = setTimeout(PB.jetztSpeichern, 400); };
  window.addEventListener('pagehide', () => { if (uhr) PB.jetztSpeichern(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && uhr) PB.jetztSpeichern(); });

  // Datei dazuladen: Vorhandenes bleibt immer erhalten. Gibt es etwas schon in anderer Fassung, kommt es als Kopie dazu.
  PB.dazuladen = function (text) {
    const neu = pruefen(text), um = new Map();
    let zahlNeu = 0;
    for (const f of neu.figuren) {
      const da = PB.stand.figuren.find((o) => o.id === f.id);
      if (da) {
        const gleich = (o) => JSON.stringify([o.name, o.beine, o.tempo, o.kraft, o.leben, o.sprung, packen(o.vox)]);
        if (gleich(da) === gleich(f)) continue;
        const id = PB.neueId(); um.set(f.id, id); f.id = id;
      }
      PB.stand.figuren.push(f); zahlNeu++;
    }
    for (const s of neu.spiele) {
      const da = PB.stand.spiele.find((o) => o.id === s.id), text2 = (o) => JSON.stringify([o.name, o.typ, o.n, o.boden, o.dinge, o.held, o.regel, o.tempo, o.aepfel, o.rand]);
      if (da && text2(da) === text2(s)) continue;
      if (da) s.id = PB.neueId();
      if (um.has(s.held)) s.held = um.get(s.held);
      for (const o of s.dinge) if (o.f && um.has(o.f)) o.f = um.get(o.f);
      PB.stand.spiele.push(s); zahlNeu++;
    }
    PB.jetztSpeichern();
    return zahlNeu;
  };

  function laden() {
    let text = null;
    try { text = localStorage.getItem(PLATZ); } catch (e) { /* kein Speicher erlaubt */ }
    if (text) {
      try {
        const d = pruefen(text);
        if (d.figuren.length) return d;
      } catch (e) {
        // Nichts überschreiben: beschädigten Stand zur Seite legen
        try { localStorage.setItem(PLATZ + '-alt', text); } catch (e2) { /* egal */ }
      }
    }
    const a = PB.neueFigur('Pixelheld', held(), { beine: 6, leben: 7, kraft: 6 });
    const b = PB.neueFigur('Wackelmonster', monster(), { beine: 0, tempo: 4, kraft: 4, leben: 4 });
    return { figuren: [a, b], spiele: [ersterPlatz(a.id, b.id)] };
  }
  PB.stand = laden();
})();
