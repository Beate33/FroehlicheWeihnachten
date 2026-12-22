/* Snake auf dem selbst gebauten Platz, mit der eigenen Figur als Kopf */
(function () {
  'use strict';
  const PB = window.PB, T = window.THREE;
  PB.Snake = function (g, modus, hud, ende) {
    const n = g.n, szene = modus.szene, cam = modus.cam, level = PB.levelModell(g, false), splitter = new PB.Splitter(szene); szene.add(level);
    const f = PB.figur(g.held), form = PB.figurForm(f), kopf = PB.figurModell(f); szene.add(kopf);
    const zu = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) if (PB.BOEDEN[g.boden[i]].tief) zu[i] = 1;
    for (const o of g.dinge) if (PB.DINGE[o.t].hoch) zu[o.z * n + o.x] = 1;
    const start = g.dinge.find((o) => o.t === 'start'), nr = (x, z) => z * n + x;
    const RICHT = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const raus = (x, z) => x < 0 || z < 0 || x >= n || z >= n;
    // Anfangs dorthin schauen, wo am meisten Platz ist
    let richt = RICHT[0], platz = -1;
    for (const r of RICHT) { let k = 0; while (k < n) { const x = start.x + r[0] * (k + 1), z = start.z + r[1] * (k + 1); if (raus(x, z) || zu[nr(x, z)]) break; k++; } if (k > platz) { platz = k; richt = r; } }
    let teile = [{ x: start.x, z: start.z }], alt = [{ x: start.x, z: start.z }], wachsen = 2, warte = [], uhr = 0, lauf = false, tot = false, gegessen = 0, zeit = 0, schluss = 0, ergebnis = null;
    const takt = 1 / (2.4 + g.tempo * 0.75);

    // Körper in den beiden Hauptfarben der Figur
    const wuerfel = new T.BoxGeometry(1, 1, 1), kmat = new T.MeshLambertMaterial(), koerper = new T.InstancedMesh(wuerfel, kmat, n * n), M = new T.Matrix4();
    koerper.castShadow = koerper.receiveShadow = true; koerper.frustumCulled = false; szene.add(koerper);
    const fa = [new T.Color((form.farben[0] || PB.farbe('#e4412f')) - 1), new T.Color((form.farben[1] || form.farben[0] || PB.farbe('#ffc93c')) - 1)];
    for (let i = 0; i < n * n; i++) koerper.setColorAt(i, fa[i % 2]);

    const apfel = PB.ding('apfel'); szene.add(apfel); let ort = null;
    // Nur Felder, die die Schlange vom Start aus erreichen kann
    const erreichbar = new Uint8Array(n * n); { const q = [[start.x, start.z]]; erreichbar[nr(start.x, start.z)] = 1; while (q.length) { const [x, z] = q.pop(); for (const r of RICHT) { let a = x + r[0], b = z + r[1]; if (raus(a, b)) { if (g.rand) continue; a = (a + n) % n; b = (b + n) % n; } if (!zu[nr(a, b)] && !erreichbar[nr(a, b)]) { erreichbar[nr(a, b)] = 1; q.push([a, b]); } } } }
    function neuerApfel() {
      const frei = []; for (let i = 0; i < n * n; i++) if (erreichbar[i] && !teile.some((t) => nr(t.x, t.z) === i)) frei.push(i);
      if (!frei.length) { ort = null; apfel.visible = false; return false; }
      const i = frei[(Math.random() * frei.length) | 0]; ort = { x: i % n, z: (i / n) | 0 }; apfel.position.set(PB.mitte(g, ort.x), 0, PB.mitte(g, ort.z)); return true;
    }
    function fertig(gut) { ergebnis = gut; schluss = gut ? 0.8 : 1.3; }
    function zeigen() { hud.text(gegessen + ' von ' + g.aepfel + ' Äpfeln'); }
    neuerApfel(); zeigen(); hud.start('Drück eine Richtung, dann geht es los!');

    this.richtung = function (x, z) {
      if (tot || ergebnis !== null) return; const l = warte.length ? warte[warte.length - 1] : richt;
      if (!lauf) { if (teile.length === 1 || x !== -richt[0] || z !== -richt[1]) richt = [x, z]; lauf = true; uhr = 0; hud.start(''); return; }
      if ((x === l[0] && z === l[1]) || (x === -l[0] && z === -l[1]) || warte.length > 2) return; warte.push([x, z]);
    };
    function schritt() {
      if (warte.length) richt = warte.shift();
      let x = teile[0].x + richt[0], z = teile[0].z + richt[1];
      if (raus(x, z) && !g.rand) { x = (x + n) % n; z = (z + n) % n; }
      const schwanz = wachsen > 0 ? teile.length : teile.length - 1;
      if (raus(x, z) || zu[nr(x, z)] || teile.slice(0, schwanz).some((t) => t.x === x && t.z === z)) {
        tot = true; const k = teile[0]; splitter.figur(f, PB.mitte(g, k.x), 0, PB.mitte(g, k.z), kopf.rotation.y); kopf.visible = false; fertig(false); return;
      }
      alt = teile.map((t) => ({ x: t.x, z: t.z })); const ende2 = teile[teile.length - 1];
      teile = [{ x, z }, ...teile]; if (wachsen > 0) { wachsen--; alt.push({ x: ende2.x, z: ende2.z }); } else teile.pop();
      if (ort && x === ort.x && z === ort.z) {
        gegessen++; wachsen++; for (let i = 0; i < 12; i++) splitter.neu(PB.mitte(g, x), 0.4, PB.mitte(g, z), PB.farbe(i % 3 ? '#e4412f' : '#58b04f'), 3, 0.08);
        zeigen(); const platzDa = neuerApfel(); if (gegessen >= g.aepfel || !platzDa) { lauf = false; apfel.visible = false; fertig(true); }
      }
    }
    this.stand = { teile: () => teile, ort: () => ort, richt: () => richt, gegessen: () => gegessen, tot: () => tot };
    const lage = (a, b, t) => (Math.abs(a - b) > 1 ? (t < 0.5 ? a : b) : a + (b - a) * t);
    this.bild = function (dt) {
      zeit += dt;
      if (ergebnis !== null) { schluss -= dt; if (schluss <= 0 && !this.vorbei) { this.vorbei = true; ende(ergebnis); } }
      if (lauf && !tot) { uhr += dt; while (uhr >= takt && lauf && !tot) { uhr -= takt; schritt(); } }
      const t = lauf && !tot ? uhr / takt : 1;
      // Zwischen altem und neuem Feld gleiten
      teile.forEach((p, i) => {
        const a = alt[i] || p, x = PB.mitte(g, lage(a.x, p.x, t)), z = PB.mitte(g, lage(a.z, p.z, t));
        if (!i) { kopf.position.set(x, 0, z); const w = Math.atan2(richt[0], richt[1]); let d = w - kopf.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); kopf.rotation.y += d * Math.min(1, 18 * dt); return; }
        const s = 0.74 - 0.2 * (i / Math.max(8, teile.length)); M.makeScale(s, s, s); M.setPosition(x, s / 2, z); koerper.setMatrixAt(i - 1, M);
      });
      koerper.count = teile.length - 1; koerper.instanceMatrix.needsUpdate = true;
      PB.figurBewegen(kopf, zeit, lauf && !tot ? 1 : 0, 0, false);
      if (ort) { apfel.rotation.y = zeit * 1.4; apfel.position.y = 0.08 + Math.abs(Math.sin(zeit * 3)) * 0.12; }
      splitter.bild(dt); return true;
    };
    function kamera() { const a = cam.aspect || 1, w = n * 1.72 * Math.max(1, 1.08 / a); cam.position.set(0, w * 0.86, w * 0.5); cam.lookAt(0, 0, n * 0.02); }
    this.passt = kamera; kamera();
    this.weg = () => { PB.modellWeg(kopf); splitter.weg(); level.userData.weg(); wuerfel.dispose(); kmat.dispose(); koerper.dispose(); };
  };
})();
