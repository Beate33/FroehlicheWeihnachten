/* Welt: alles, was in 3D gezeichnet wird */
(function () {
  'use strict';
  const PB = window.PB, T = window.THREE, { W, H, D } = PB;
  const S = 0.05; // Kantenlänge eines Figuren-Würfels, ein Feld ist 1 groß
  PB.S = S;

  /* ---------- Bühne: eine Zeichenfläche für alle Ansichten ---------- */
  const B = (PB.buehne = { modus: null, wirt: null });
  try {
    B.ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { B.fehler = true; return; }
  const ren = B.ren;
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = T.PCFSoftShadowMap;
  ren.domElement.className = 'szene';
  let schmutzig = true, vorher = 0;
  B.neu = () => { schmutzig = true; };
  B.groesse = function () {
    if (!B.wirt || !B.modus) return;
    const w = B.wirt.clientWidth, h = B.wirt.clientHeight;
    if (!w || !h) return;
    ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    ren.setSize(w, h, false);
    B.modus.cam.aspect = w / h;
    if (B.modus.passt) B.modus.passt(w, h);
    B.modus.cam.updateProjectionMatrix();
    schmutzig = true;
  };
  const ro = new ResizeObserver(() => { B.groesse(); if (B.modus) zeichnen(); });
  B.zeigen = function (wirt, modus) {
    if (B.wirt) ro.unobserve(B.wirt);
    B.wirt = wirt; B.modus = modus;
    if (wirt) { wirt.prepend(ren.domElement); ro.observe(wirt); B.groesse(); }
  };
  function zeichnen() { ren.render(B.modus.szene, B.modus.cam); schmutzig = false; }
  B.schritt = function (dt) {
    if (!B.modus) return;
    if (B.modus.bild && B.modus.bild(dt)) schmutzig = true;
    if (schmutzig && B.modus) zeichnen();
  };
  function schleife(t) {
    requestAnimationFrame(schleife);
    const dt = Math.min(0.05, (t - vorher) / 1000); vorher = t;
    if (!B.halt) B.schritt(dt);
  }
  requestAnimationFrame(schleife);

  PB.neueSzene = function (breite) {
    const s = new T.Scene();
    s.add(new T.HemisphereLight(0xffffff, 0xb9c9b4, 2.2));
    const l = new T.DirectionalLight(0xfff4dc, 2.1), r = breite * 0.75;
    l.position.set(-breite * 0.45, breite * 1.05, breite * 0.8);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: breite * 3 });
    l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02;
    s.add(l); s.add(l.target);
    return s;
  };

  /* ---------- Würfelmodelle ---------- */
  const SEITEN = [
    [1, 0, 0, [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [-1, 0, 0, [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [0, 1, 0, [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [0, -1, 0, [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [0, 0, 1, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [0, 0, -1, [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
  ];
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const farbSpeicher = new Map();
  function rgb(v) {
    let c = farbSpeicher.get(v);
    if (!c) { c = new T.Color(v - 1); farbSpeicher.set(v, c); }
    return c;
  }
  // holen(x,y,z) liefert Farbe oder 0; ox/oy/oz ist der Drehpunkt in Würfeln
  function wuerfelForm(holen, X, Y, Z, s, ox, oy, oz) {
    const pos = [], nor = [], col = [], uv = [], ind = [];
    for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) {
      const v = holen(x, y, z);
      if (!v) continue;
      const c = rgb(v);
      for (const [nx, ny, nz, ecken] of SEITEN) {
        const a = x + nx, b = y + ny, d = z + nz;
        if (a >= 0 && b >= 0 && d >= 0 && a < X && b < Y && d < Z && holen(a, b, d)) continue;
        const i = pos.length / 3;
        for (let k = 0; k < 4; k++) {
          const e = ecken[k];
          pos.push((x + e[0] - ox) * s, (y + e[1] - oy) * s, (z + e[2] - oz) * s);
          nor.push(nx, ny, nz); col.push(c.r, c.g, c.b); uv.push(UV[k][0], UV[k][1]);
        }
        ind.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ind);
    return g;
  }

  function leinwand(n, malen) {
    const c = document.createElement('canvas'); c.width = c.height = n;
    malen(c.getContext('2d'), n);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }
  // feine Kante, damit man die einzelnen Würfel sieht
  const kante = leinwand(16, (c, n) => { c.fillStyle = '#e2e2e2'; c.fillRect(0, 0, n, n); c.fillStyle = '#fff'; c.fillRect(1, 1, n - 2, n - 2); });

  /* ---------- Figuren ---------- */
  const formen = new Map();
  PB.figurForm = function (f) {
    const alt = formen.get(f.id);
    if (alt && alt.v === f.v && alt.vox === f.vox && alt.beine === f.beine) return alt;
    if (alt) alt.teile.forEach((g) => g.dispose());
    let min = H, max = -1; const zahl = new Map(), punkte = [];
    for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = f.vox[PB.idx(x, y, z)];
      if (!v) continue;
      if (y < min) min = y; if (y > max) max = y;
      zahl.set(v, (zahl.get(v) || 0) + 1); punkte.push([x, y, z, v]);
    }
    if (max < 0) { min = 0; max = 0; }
    const bh = max > min ? Math.min(f.beine, max - min) : 0, m = W / 2;
    const teil = (y) => y - min < bh;
    const nimm = (test) => (x, y, z) => (test(x, y) ? f.vox[PB.idx(x, y, z)] : 0);
    const r = {
      v: f.v, vox: f.vox, beine: f.beine, min, hoch: (max + 1 - min) * S, bh: bh * S,
      teile: [
        wuerfelForm(nimm((x, y) => !teil(y)), W, H, D, S, m, min, D / 2),
        wuerfelForm(nimm((x, y) => teil(y) && x < m), W, H, D, S, m, min + bh, D / 2),
        wuerfelForm(nimm((x, y) => teil(y) && x >= m), W, H, D, S, m, min + bh, D / 2),
      ],
      farben: [...zahl.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]), punkte,
    };
    formen.set(f.id, r);
    return r;
  };
  PB.formVergessen = (id) => { const a = formen.get(id); if (a) { a.teile.forEach((g) => g.dispose()); formen.delete(id); } };

  // Fertige, bewegliche Figur
  PB.figurModell = function (f) {
    const form = PB.figurForm(f), g = new T.Group(), innen = new T.Group();
    const mat = new T.MeshLambertMaterial({ vertexColors: true, map: kante });
    const [k, l, r] = form.teile.map((geo) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; innen.add(m); return m; });
    l.position.y = r.position.y = form.bh;
    g.add(innen);
    g.userData = { form, innen, k, l, r, mat };
    return g;
  };
  // Bewegung: lauf 0..1, zeit läuft weiter, schlag 0..1 (0 = kein Schlag)
  PB.figurBewegen = function (g, zeit, lauf, schlag, luft) {
    const u = g.userData, ph = zeit * 11, sw = Math.sin(ph) * 0.75 * lauf;
    u.l.rotation.x = luft ? 0.5 : sw; u.r.rotation.x = luft ? -0.5 : -sw;
    let y = 0, sy = 1 + Math.sin(zeit * 3) * 0.012;
    if (u.form.bh > 0) y = Math.abs(Math.cos(ph)) * 0.05 * lauf;
    else if (lauf > 0.05 && !luft) { const h = Math.abs(Math.sin(ph * 0.55)); y = h * 0.2 * lauf; sy = 1 + (h - 0.45) * 0.26 * lauf; }
    const a = schlag > 0 ? Math.sin(schlag * Math.PI) : 0;
    u.innen.position.set(0, y, a * 0.22);
    u.innen.rotation.set(a * 0.4, a * -0.35, 0);
    u.innen.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
  };
  PB.modellWeg = (g) => { g.removeFromParent(); g.userData.mat.dispose(); };

  /* ---------- Böden ---------- */
  function rauschen(saat) { let s = saat; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  const koerner = (grund, toene, menge, saat) => leinwand(16, (c) => {
    const z = rauschen(saat); c.fillStyle = grund; c.fillRect(0, 0, 16, 16);
    for (let i = 0; i < menge; i++) { c.fillStyle = toene[(z() * toene.length) | 0]; c.fillRect((z() * 16) | 0, (z() * 16) | 0, 1, z() < 0.4 ? 2 : 1); }
  });
  const wellen = (grund, hell, saat) => leinwand(16, (c) => {
    const z = rauschen(saat); c.fillStyle = grund; c.fillRect(0, 0, 16, 16); c.fillStyle = hell;
    for (let i = 0; i < 7; i++) c.fillRect((z() * 13) | 0, 1 + i * 2, 3 + ((z() * 3) | 0), 1);
  });
  const platten = (grund, fuge, licht) => leinwand(16, (c) => {
    c.fillStyle = grund; c.fillRect(0, 0, 16, 16); c.fillStyle = licht; c.fillRect(0, 0, 7, 1); c.fillRect(8, 8, 7, 1); c.fillRect(8, 0, 7, 1); c.fillRect(0, 8, 7, 1);
    c.fillStyle = fuge; c.fillRect(7, 0, 1, 16); c.fillRect(15, 0, 1, 16); c.fillRect(0, 7, 16, 1); c.fillRect(0, 15, 16, 1);
  });
  const erde = koerner('#8a5a3a', ['#7a4c2f', '#9a6a46', '#6d4329'], 60, 77);
  const rand = (gras, dunkel) => leinwand(16, (c) => {
    c.drawImage(erde.image, 0, 0); const z = rauschen(5);
    for (let x = 0; x < 16; x++) { const h = 3 + ((z() * 3) | 0); c.fillStyle = gras; c.fillRect(x, 0, 1, h); c.fillStyle = dunkel; c.fillRect(x, h, 1, 1); }
  });
  PB.BOEDEN = {
    a: { name: 'Gras hell', oben: koerner('#86c84a', ['#93d455', '#79ba40', '#9bdb5f'], 46, 11), seite: rand('#86c84a', '#5f9a33') },
    b: { name: 'Gras dunkel', oben: koerner('#5ea63a', ['#6ab344', '#529632', '#70ba49'], 46, 23), seite: rand('#5ea63a', '#3f7a26') },
    w: { name: 'Wasser', oben: wellen('#3b9be0', '#74c0f4', 31), tief: 0.22, nass: true },
    s: { name: 'Sand', oben: koerner('#ecd28a', ['#f5e0a2', '#dcbf74'], 40, 41) },
    e: { name: 'Erde', oben: koerner('#a06c45', ['#b07a52', '#8d5c39'], 46, 51) },
    p: { name: 'Stein', oben: platten('#a9b1b8', '#8a939c', '#bcc4ca') },
    n: { name: 'Schnee', oben: koerner('#f2f8fc', ['#ffffff', '#dfebf4'], 34, 61), seite: rand('#f2f8fc', '#c9dbe8') },
    l: { name: 'Lava', oben: wellen('#e8481c', '#ffb52e', 71), tief: 0.12, heiss: true },
  };
  const erdMat = new T.MeshLambertMaterial({ map: erde });
  for (const k in PB.BOEDEN) {
    const b = PB.BOEDEN[k], o = new T.MeshLambertMaterial({ map: b.oben }), s = b.seite ? new T.MeshLambertMaterial({ map: b.seite }) : erdMat;
    if (b.heiss) { o.emissive = new T.Color('#ff5a1f'); o.emissiveIntensity = 0.35; }
    b.mats = [s, s, o, erdMat, s, s];
  }
  const feldForm = new T.BoxGeometry(1, 1, 1);

  /* ---------- Dinge ---------- */
  const F = PB.farbe;
  const pick = (l, x, y, z) => l[Math.abs((x * 7 + y * 13 + z * 5 + ((x * y * 3) ^ (z * 11))) % l.length)];
  const BL = ['#3f8f3a', '#4ba045', '#367f33', '#58b04f'].map(F), RI = ['#7a4e2d', '#6b4326'].map(F), ST = ['#8d979f', '#9aa4ac', '#7f8991', '#a7b0b7'].map(F);
  const HO = ['#c48a4a', '#b87f42', '#cf9654'].map(F), HD = F('#8a5a2c'), ZI = ['#c2583f', '#b64f38', '#cb634a'].map(F), FU = F('#e0cdb8');
  const kugel = (x, y, z, m, r) => (x - m[0]) ** 2 + (y - m[1]) ** 2 + (z - m[2]) ** 2 <= r * r;
  const dingForm = {
    kiste: () => wuerfelForm((x, y, z) => { const e = (x < 2 || x > 13) + (y < 2 || y > 12) + (z < 2 || z > 13); return e >= 2 || (e === 1 && (x === y || x + y === 15) && (z < 1 || z > 14)) ? HD : pick(HO, x >> 1, y >> 2, z >> 1); }, 16, 15, 16, 0.06, 8, 0, 8),
    mauer: () => wuerfelForm((x, y, z) => { if (y % 4 === 3) return FU; const v = ((y >> 2) % 2) * 4; return (x + z + v) % 8 === 7 ? FU : pick(ZI, (x + z + v) >> 3, y >> 2, 1); }, 16, 29, 16, 0.0625, 8, 0, 8),
    fels: () => wuerfelForm((x, y, z) => { const a = (x - 6.5) / 7, b = y / 11, c = (z - 6) / 6.6; return a * a + b * b + c * c < 1 + 0.12 * Math.sin(x * 2 + z * 3) ? pick(ST, x, y, z) : 0; }, 14, 12, 13, 0.065, 7, 0, 6.5),
    baum: () => wuerfelForm((x, y, z) => {
      if (kugel(x, y, z, [7.5, 17, 7.5], 7.2) || kugel(x, y, z, [6.5, 23, 7], 5.2)) return pick(BL, x, y, z);
      return y < 12 && x > 5 && x < 10 && z > 5 && z < 10 ? pick(RI, x, y >> 1, z) : 0;
    }, 16, 29, 16, 0.07, 8, 0, 8),
    ziel: () => wuerfelForm((x, y, z) => {
      if (y < 2 && x < 8 && z < 8) return F('#8d979f');
      if (x > 2 && x < 5 && z > 2 && z < 5) return F('#f4f7f9');
      return z === 3 && y > 13 && x >= 5 && y < 23 ? F(((x - 5) >> 1) + (y >> 1) & 1 ? '#1d2b3a' : '#ffc93c') : 0;
    }, 18, 24, 8, 0.07, 4, 0, 4),
    apfel: () => wuerfelForm((x, y, z) => {
      if (y >= 9) return x === 4 && z === 4 ? F('#6b4326') : y === 10 && z === 4 && x > 4 && x < 7 ? F('#58b04f') : 0;
      return kugel(x, y, z, [4, 4.3, 4], 4.6) ? F(x < 3 && y > 5 && z > 4 ? '#ff8f80' : '#e4412f') : 0;
    }, 9, 12, 9, 0.065, 4.5, 0, 4.5),
  };
  const fertig = {};
  const dingMat = new T.MeshLambertMaterial({ vertexColors: true, map: kante });
  PB.ding = function (t) {
    const m = new T.Mesh(fertig[t] || (fertig[t] = dingForm[t]()), dingMat);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  PB.DINGE = {
    kiste: { name: 'Kiste', hoch: 0.9 }, fels: { name: 'Fels', hoch: 0.7 }, mauer: { name: 'Mauer', hoch: 1.81 }, baum: { name: 'Baum', hoch: 9 },
    gegner: { name: 'Gegner' }, start: { name: 'Start' }, ziel: { name: 'Ziel' },
  };

  /* ---------- Level ---------- */
  PB.mitte = (g, i) => i - g.n / 2 + 0.5;
  PB.feldHoehe = (b) => -(PB.BOEDEN[b].tief || 0);
  PB.levelModell = function (g, mitFiguren) {
    const wurzel = new T.Group(), n = g.n, liste = {}, M = new T.Matrix4();
    for (let i = 0; i < n * n; i++) (liste[g.boden[i]] || (liste[g.boden[i]] = [])).push(i);
    const weg = [];
    for (const k in liste) {
      const m = new T.InstancedMesh(feldForm, PB.BOEDEN[k].mats, liste[k].length);
      liste[k].forEach((i, j) => m.setMatrixAt(j, M.makeTranslation(PB.mitte(g, i % n), -0.5 + PB.feldHoehe(k), PB.mitte(g, (i / n) | 0))));
      m.receiveShadow = true; m.frustumCulled = false; wurzel.add(m); weg.push(() => m.dispose());
    }
    for (const o of g.dinge) {
      const x = PB.mitte(g, o.x), z = PB.mitte(g, o.z), y = PB.feldHoehe(g.boden[o.z * n + o.x]);
      if (o.t === 'gegner' || o.t === 'start') {
        if (!mitFiguren) continue;
        const m = PB.figurModell(PB.figur(o.t === 'start' ? g.held : o.f));
        m.position.set(x, y, z); if (o.t === 'start') m.rotation.y = Math.PI; wurzel.add(m); weg.push(() => m.userData.mat.dispose());
        const ring = new T.Mesh(ringForm, o.t === 'start' ? ringHeld : ringGegner); ring.position.set(x, y + 0.02, z); wurzel.add(ring);
        continue;
      }
      const m = PB.ding(o.t); m.position.set(x, y, z);
      if (o.t === 'baum' || o.t === 'fels') m.rotation.y = ((o.x * 3 + o.z * 5) % 4) * Math.PI / 2;
      wurzel.add(m);
    }
    wurzel.userData.weg = () => { wurzel.removeFromParent(); weg.forEach((f) => f()); };
    return wurzel;
  };
  const ringForm = new T.RingGeometry(0.4, 0.49, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  const ringHeld = new T.MeshBasicMaterial({ color: '#ffc93c' }), ringGegner = new T.MeshBasicMaterial({ color: '#e4412f' });

  /* ---------- Würfelregen: Figuren zerfallen in ihre eigenen Pixel ---------- */
  PB.Splitter = function (szene) {
    const MAX = 900, m = new T.InstancedMesh(feldForm, new T.MeshLambertMaterial(), MAX), t = [];
    m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = true; m.frustumCulled = false; m.count = 0; szene.add(m);
    for (let i = 0; i < MAX; i++) m.setColorAt(i, rgb(1));
    const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), G = new T.Vector3();
    this.neu = (x, y, z, v, kraft, gr) => {
      if (t.length >= MAX) t.shift();
      t.push({ x, y, z, v, g: gr, vx: (Math.random() - 0.5) * kraft, vy: Math.random() * kraft * 0.9 + 1, vz: (Math.random() - 0.5) * kraft, d: Math.random() * 6, l: 1.1 + Math.random() * 0.9 });
    };
    this.figur = (f, x, y, z, dreh) => {
      const p = PB.figurForm(f), schritt = Math.max(1, Math.ceil(p.punkte.length / 260)), c = Math.cos(dreh), s = Math.sin(dreh);
      for (let i = 0; i < p.punkte.length; i += schritt) {
        const [a, b, d, v] = p.punkte[i], lx = (a - W / 2) * S, lz = (d - D / 2) * S;
        this.neu(x + lx * c + lz * s, y + (b - p.min) * S, z - lx * s + lz * c, v, 4.5, 0.085);
      }
    };
    this.treffer = (f, x, y, z) => { const p = PB.figurForm(f).farben; for (let i = 0; i < 9 && p.length; i++) this.neu(x, y, z, p[i % Math.min(4, p.length)], 3.2, 0.06); };
    this.bild = (dt) => {
      for (let i = t.length - 1; i >= 0; i--) {
        const p = t[i]; p.l -= dt; if (p.l <= 0) { t.splice(i, 1); continue; }
        p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.d += dt * 5;
        if (p.y < p.g / 2) { p.y = p.g / 2; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
      }
      m.count = t.length;
      t.forEach((p, i) => {
        const g = p.g * Math.min(1, p.l * 2.5);
        m.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.d, p.d * 0.7, 0)), G.set(g, g, g))); m.setColorAt(i, rgb(p.v));
      });
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      return t.length > 0;
    };
    this.weg = () => { m.removeFromParent(); m.material.dispose(); m.dispose(); };
  };

  /* ---------- Kleine Vorschaubilder ---------- */
  let klein = null; const bilder = new Map();
  function knipsen(szene, cam, w, h) {
    if (!klein) { klein = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); klein.shadowMap.enabled = true; }
    klein.setPixelRatio(1); klein.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); klein.render(szene, cam);
    return klein.domElement.toDataURL('image/png');
  }
  function gemerkt(schluessel, stand, machen) {
    const a = bilder.get(schluessel); if (a && a.stand === stand) return a.bild;
    const bild = machen(); bilder.set(schluessel, { stand, bild }); return bild;
  }
  PB.figurBild = (f) => gemerkt('f' + f.id, f.v + '|' + f.beine, () => {
    const s = PB.neueSzene(3), m = PB.figurModell(f), c = new T.PerspectiveCamera(30, 1, 0.1, 30), h = m.userData.form.hoch;
    m.rotation.y = -0.5; s.add(m); c.position.set(0, h / 2 + 0.7, 3.1); c.lookAt(0, h / 2, 0);
    const b = knipsen(s, c, 200, 200); PB.modellWeg(m); return b;
  });
  PB.spielBild = (g) => gemerkt('g' + g.id, JSON.stringify([g.boden, g.dinge, g.held]) + PB.stand.figuren.map((f) => f.id + f.v).join(), () => {
    const s = PB.neueSzene(g.n), m = PB.levelModell(g, true), c = new T.PerspectiveCamera(30, 1.6, 0.1, 200);
    s.add(m); c.position.set(0, g.n * 1.35, g.n * 1.5); c.lookAt(0, 0, g.n * 0.03);
    const b = knipsen(s, c, 480, 300); m.userData.weg(); return b;
  });
  PB.dingBild = (t) => gemerkt('d' + t, 1, () => {
    const s = PB.neueSzene(4), m = PB.ding(t), c = new T.PerspectiveCamera(30, 1, 0.1, 30); m.rotation.y = 0.6; if (t === 'ziel') { m.rotation.y = 0; m.position.x = -0.35; } s.add(m);
    m.geometry.computeBoundingSphere(); const k = m.geometry.boundingSphere; c.position.set(0, k.center.y + k.radius * 1.6, k.radius * 4); c.lookAt(0, k.center.y, 0);
    return knipsen(s, c, 96, 96);
  });
  PB.bodenBild = (k) => PB.BOEDEN[k].oben.image.toDataURL();
})();
