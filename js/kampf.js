/* Kampfplatz: laufen, springen, zuschlagen in Echtzeit */
(function () {
  'use strict';
  const PB = window.PB, T = window.THREE;
  const R = 0.3, G = 17;
  const lebenVon = (f) => 20 + f.leben * 12, kraftVon = (f) => 5 + f.kraft * 2.4, tempoVon = (f) => 2.1 + f.tempo * 0.36;
  const sprungVon = (f) => Math.sqrt(2 * G * (0.75 + f.sprung * 0.2));

  PB.Kampf = function (g, modus, hud, ende) {
    const n = g.n, szene = modus.szene, cam = modus.cam, level = PB.levelModell(g, false), splitter = new PB.Splitter(szene);
    szene.add(level);
    const hoch = new Float32Array(n * n), boden = (x, z) => g.boden[z * n + x];
    for (let i = 0; i < n * n; i++) hoch[i] = -(PB.BOEDEN[g.boden[i]].tief || 0);
    for (const o of g.dinge) { const d = PB.DINGE[o.t]; if (d.hoch) hoch[o.z * n + o.x] += d.hoch; }
    const zelle = (v) => Math.floor(v + n / 2);
    const start = g.dinge.find((o) => o.t === 'start'), ziel = g.dinge.find((o) => o.t === 'ziel');
    const balkenForm = new T.PlaneGeometry(1, 1), wegwerfen = [balkenForm];

    function kaempfer(o, f, ich) {
      const m = PB.figurModell(f); szene.add(m);
      const k = { f, m, ich, x: PB.mitte(g, o.x), z: PB.mitte(g, o.z), y: hoch[o.z * n + o.x], vx: 0, vy: 0, vz: 0, sx: 0, sz: 0, dreh: ich ? Math.PI : 0, max: lebenVon(f) * (ich ? 1.25 : 0.7), zeit: Math.random() * 5, lauf: 0, pause: ich ? 0 : 0.6 + Math.random() * 0.6, schlag: 0, aus: 0, rot: 0, wach: false, hx: o.x, hz: o.z, wx: 0, wz: 0, wt: 0 };
      k.leben = k.max;
      if (!ich) {
        const b = new T.Group(), a = new T.Mesh(balkenForm, new T.MeshBasicMaterial({ color: '#1d2b3a', depthTest: false, transparent: true })), c = new T.Mesh(balkenForm, new T.MeshBasicMaterial({ color: '#e4412f', depthTest: false, transparent: true }));
        a.scale.set(0.86, 0.15, 1); c.scale.set(0.78, 0.08, 1); a.renderOrder = 5; c.renderOrder = 6; b.add(a, c); szene.add(b); k.balken = b; k.fuell = c; wegwerfen.push(a.material, c.material);
      }
      return k;
    }
    const ich = kaempfer(start, PB.figur(g.held), true);
    const gegner = g.dinge.filter((o) => o.t === 'gegner').map((o) => kaempfer(o, PB.figur(o.f), false));
    const alle = [ich, ...gegner];

    // Schlagbogen
    const bogenMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, side: T.DoubleSide, depthWrite: false }), bogen = new T.Mesh(new T.RingGeometry(0.55, 1.05, 9, 1, -Math.PI * 0.85, Math.PI * 0.7).rotateX(-Math.PI / 2), bogenMat);
    bogen.visible = false; szene.add(bogen); wegwerfen.push(bogenMat, bogen.geometry); let bogenZeit = 0;

    /* Wege der Gegner: Entfernung jedes Feldes zum Spieler */
    const weg = new Int16Array(n * n); let wegUhr = 0;
    const frei = (i) => hoch[i] < 0.1 && !PB.BOEDEN[g.boden[i]].heiss;
    function wege() {
      weg.fill(-1); const s = zelle(ich.z) * n + zelle(ich.x), q = [s]; weg[s] = 0;
      for (let k = 0; k < q.length; k++) {
        const i = q[k], x = i % n, z = (i / n) | 0;
        for (const [a, b] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) { if (a < 0 || b < 0 || a >= n || b >= n) continue; const j = b * n + a; if (weg[j] < 0 && frei(j)) { weg[j] = weg[i] + 1; q.push(j); } }
      }
    }
    function untergrund(x, z, y) { // höchste Fläche, auf der man hier stehen kann
      let h = -9; const a0 = zelle(x - R), a1 = zelle(x + R), b0 = zelle(z - R), b1 = zelle(z + R);
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { if (a < 0 || b < 0 || a >= n || b >= n) return 99; h = Math.max(h, hoch[b * n + a]); }
      return h > y + 0.26 ? 99 : h;
    }
    function bewegen(k, dt) {
      const dx = (k.vx + k.sx) * dt, dz = (k.vz + k.sz) * dt;
      if (untergrund(k.x + dx, k.z, k.y) < 50) k.x += dx; else k.blockiert = true;
      if (untergrund(k.x, k.z + dz, k.y) < 50) k.z += dz; else k.blockiert = true;
      const br = Math.exp(-7 * dt); k.sx *= br; k.sz *= br;
      const b = untergrund(k.x, k.z, k.y); k.vy -= G * dt; k.y += k.vy * dt;
      if (b < 50 && k.y <= b) { k.y = b; k.vy = 0; k.steht = true; } else k.steht = b < 50 && k.y - b < 0.02;
      const f = PB.BOEDEN[boden(zelle(k.x), zelle(k.z))] || {}, unten = k.y < 0.02;
      k.nass = !!f.nass && unten;
      if (f.heiss && unten) { k.leben -= 16 * dt; k.rot = 0.12; k.brennt = true; if (k.leben <= 0) stirbt(k); } else k.brennt = false;
    }
    function stirbt(k) {
      if (k.tot) return; k.tot = true; k.leben = 0; splitter.figur(k.f, k.x, k.y, k.z, k.dreh); PB.modellWeg(k.m); if (k.balken) k.balken.removeFromParent();
      if (k.ich) fertig(false); else zeigen();
    }
    function trifft(von, an, staerke) {
      const dx = an.x - von.x, dz = an.z - von.z, d = Math.hypot(dx, dz) || 1;
      an.leben -= staerke; an.rot = 0.16; an.wach = true; const st = von.ich ? 6 : 4.5; an.sx = (dx / d) * st; an.sz = (dz / d) * st; if (an.steht) an.vy = 2.6;
      if (!an.ich && an.aus <= 0) an.pause = Math.max(an.pause, 0.25);
      splitter.treffer(an.f, an.x, an.y + 0.6, an.z); if (an.leben <= 0) stirbt(an); zeigen();
    }
    const winkel = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

    let schluss = 0, ergebnis = null;
    function fertig(gut) { if (ergebnis !== null) return; ergebnis = gut; schluss = gut ? 0.9 : 1.2; }
    function zeigen() { hud.leben(Math.max(0, ich.leben / ich.max)); hud.text(g.regel === 'ziel' ? 'Lauf zum Ziel!' : 'Noch ' + gegner.filter((k) => !k.tot).length + ' Gegner'); }
    zeigen();

    this.stand = { ich, gegner }; // zum Nachsehen beim Testen
    const blick = new T.Vector3(ich.x, 0, ich.z);
    this.bild = function (dt, ein) {
      if (ergebnis !== null) { schluss -= dt; if (schluss <= 0 && !this.vorbei) { this.vorbei = true; ende(ergebnis); } }
      // Spieler
      if (!ich.tot) {
        const l = Math.min(1, Math.hypot(ein.x, ein.z)), t = tempoVon(ich.f) * (ich.nass ? 0.5 : 1), w = Math.atan2(ein.x, ein.z);
        const ziehen = 1 - Math.exp(-14 * dt); ich.vx += ((l > 0.1 ? Math.sin(w) * l * t : 0) - ich.vx) * ziehen; ich.vz += ((l > 0.1 ? Math.cos(w) * l * t : 0) - ich.vz) * ziehen;
        if (l > 0.1) ich.dreh += winkel(w, ich.dreh) * Math.min(1, 14 * dt);
        ich.puffer = ein.springen() ? 0.13 : (ich.puffer || 0) - dt; ich.boden = ich.steht ? 0.09 : (ich.boden || 0) - dt;
        if (ich.puffer > 0 && ich.boden > 0) { ich.vy = sprungVon(ich.f); ich.puffer = ich.boden = 0; }
        ich.pause -= dt;
        if (ein.schlagen() && ich.pause <= 0 && ergebnis === null) {
          ich.pause = 0.36; ich.schlag = 0.001; bogenZeit = 0.17;
          // ein bisschen Zielhilfe zum nächsten Gegner
          let nah = null, nd = 1.7; for (const k of gegner) if (!k.tot) { const d = Math.hypot(k.x - ich.x, k.z - ich.z); if (d < nd) { nd = d; nah = k; } }
          if (nah) ich.dreh = Math.atan2(nah.x - ich.x, nah.z - ich.z);
          for (const k of gegner) if (!k.tot) { const dx = k.x - ich.x, dz = k.z - ich.z; if (Math.hypot(dx, dz) < 1.4 && Math.abs(k.y - ich.y) < 1.3 && Math.abs(winkel(Math.atan2(dx, dz), ich.dreh)) < 1.15) trifft(ich, k, kraftVon(ich.f)); }
        }
        bewegen(ich, dt);
        if (ich.brennt) zeigen();
        if (ziel && g.regel === 'ziel' && Math.hypot(ich.x - PB.mitte(g, ziel.x), ich.z - PB.mitte(g, ziel.z)) < 0.75 && !ich.tot) fertig(true);
      }
      // Gegner
      wegUhr -= dt; if (wegUhr <= 0 && !ich.tot) { wegUhr = 0.25; wege(); }
      for (const k of gegner) {
        if (k.tot) continue;
        const dx = ich.x - k.x, dz = ich.z - k.z, d = Math.hypot(dx, dz), t = tempoVon(k.f) * 0.62 * (k.nass ? 0.5 : 1); let zx = 0, zz = 0;
        if (d < 6.5 && !ich.tot) k.wach = true;
        k.pause -= dt;
        if (k.aus > 0) { // holt aus: gut sichtbar, damit man ausweichen kann
          k.aus -= dt; k.dreh += winkel(Math.atan2(dx, dz), k.dreh) * Math.min(1, 5 * dt);
          if (k.aus <= 0) { k.schlag = 0.001; k.pause = 1; if (d < 1.35 && Math.abs(ich.y - k.y) < 1 && !ich.tot && ergebnis === null) trifft(k, ich, kraftVon(k.f) * 0.65); }
        } else if (ich.tot || ergebnis !== null || !k.wach) {
          k.wt -= dt; if (k.wt <= 0) { k.wt = 1 + Math.random() * 2; const w = Math.random() * 6.28, geh = Math.random() < 0.6 ? 0.35 : 0; k.wx = Math.sin(w) * geh; k.wz = Math.cos(w) * geh; }
          const a = zelle(k.x + k.wx * 1.6), b = zelle(k.z + k.wz * 1.6); if (a >= 0 && b >= 0 && a < n && b < n && !PB.BOEDEN[boden(a, b)].heiss) { zx = k.wx * t; zz = k.wz * t; }
        } else if (d < 1.05 && Math.abs(ich.y - k.y) < 1) { if (k.pause <= 0) k.aus = 0.45; k.dreh += winkel(Math.atan2(dx, dz), k.dreh) * Math.min(1, 8 * dt); } else {
          const a = zelle(k.x), b = zelle(k.z), hier = weg[b * n + a]; let tx = dx, tz = dz;
          if (hier > 1) {
            let best = hier, bx = a, bz = b; for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (p >= 0 && q >= 0 && p < n && q < n && weg[q * n + p] >= 0 && weg[q * n + p] < best) { best = weg[q * n + p]; bx = p; bz = q; }
            tx = PB.mitte(g, bx) - k.x; tz = PB.mitte(g, bz) - k.z;
          } else if (hier < 0) { tx = tz = 0; }
          const l = Math.hypot(tx, tz); if (l > 0.05) { zx = (tx / l) * t; zz = (tz / l) * t; }
        }
        for (const o of gegner) if (o !== k && !o.tot) { const ax = k.x - o.x, az = k.z - o.z, l = Math.hypot(ax, az); if (l < 0.75 && l > 0.001) { zx += (ax / l) * (0.75 - l) * 5; zz += (az / l) * (0.75 - l) * 5; } }
        const zi = 1 - Math.exp(-10 * dt); k.vx += (zx - k.vx) * zi; k.vz += (zz - k.vz) * zi;
        if (Math.hypot(zx, zz) > 0.2 && k.aus <= 0) k.dreh += winkel(Math.atan2(k.vx, k.vz), k.dreh) * Math.min(1, 9 * dt);
        bewegen(k, dt);
      }
      if (g.regel !== 'ziel' && gegner.length && gegner.every((k) => k.tot) && !ich.tot) fertig(true);
      // Zeichnen
      for (const k of alle) {
        if (k.tot) continue;
        const v = Math.hypot(k.vx, k.vz); k.lauf += (Math.min(1, v / 2) - k.lauf) * Math.min(1, 12 * dt); k.zeit += dt * (0.6 + v * 0.14);
        if (k.schlag > 0) { k.schlag += dt / 0.24; if (k.schlag >= 1) k.schlag = 0; }
        PB.figurBewegen(k.m, k.zeit, k.lauf, k.schlag, !k.steht && k.y > 0.05);
        if (k.aus > 0) { const a = 1 - k.aus / 0.45, i = k.m.userData.innen; i.scale.set(1 + a * 0.16, 1 - a * 0.2, 1 + a * 0.16); i.rotation.x = -a * 0.3; }
        k.m.position.set(k.x, k.y, k.z); k.m.rotation.y = k.dreh;
        k.rot = Math.max(0, k.rot - dt); k.m.userData.mat.emissive.setHex(k.rot > 0 ? 0xff5540 : k.aus > 0 ? 0x552200 : 0);
        if (k.balken) { k.balken.position.set(k.x, k.y + k.m.userData.form.hoch + 0.28, k.z); k.balken.quaternion.copy(cam.quaternion); const a = Math.max(0, k.leben / k.max); k.fuell.scale.x = Math.max(0.001, 0.78 * a); k.fuell.position.x = -0.39 * (1 - a); }
      }
      bogenZeit -= dt; bogen.visible = bogenZeit > 0; if (bogen.visible) { bogen.position.set(ich.x, ich.y + 0.55, ich.z); bogen.rotation.y = ich.dreh + (0.17 - bogenZeit) * 5 - 0.4; bogenMat.opacity = bogenZeit / 0.17; }
      splitter.bild(dt);
      const zi = 1 - Math.exp(-5 * dt); blick.x += (ich.x - blick.x) * zi; blick.z += (ich.z - blick.z) * zi; kamera(); return true;
    };
    function kamera() { const w = Math.max(1, 1.05 / (cam.aspect || 1)) * 10.4; cam.position.set(blick.x, w * 0.8, blick.z + w * 0.66); cam.lookAt(blick.x, 0.3, blick.z - 1.1); }
    this.passt = kamera; kamera();
    this.weg = () => { alle.forEach((k) => { if (!k.tot) PB.modellWeg(k.m); }); splitter.weg(); level.userData.weg(); wegwerfen.forEach((m) => m.dispose()); };
  };
})();
