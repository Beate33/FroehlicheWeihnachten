/* Übersicht, Spielansicht und der Weg zwischen den Seiten */
(function () {
  'use strict';
  const PB = window.PB, { h } = PB, T = window.THREE, wirt = document.getElementById('app');

  /* ---------- Übersicht ---------- */
  PB.ansichten.start = {
    auf(_, wo) {
      this.wo = wo; const buehne = h('div', { class: 'titelbild himmel' }, h('h1', {}, 'Pixel-Baukasten')), listen = h('div', { class: 'listen' });
      wo.append(h('div', { class: 'uebersicht' }, buehne, listen)); this.listen = listen;
      const g = { n: 12, boden: Array.from({ length: 144 }, (_, i) => PB.schach(i % 12, (i / 12) | 0)).join(''), dinge: [] };
      const szene = PB.neueSzene(12), cam = new T.PerspectiveCamera(30, 1, 0.5, 80); this.level = PB.levelModell(g, false); szene.add(this.level); this.szene = szene;
      const passt = () => { const w = Math.max(9.5, 13.5 / (cam.aspect || 1)); cam.position.set(0, w * 0.42, w); cam.lookAt(0, 0.95, 0); };
      this.figuren(); this.zeit = 0; const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let erstes = true;
      PB.buehne.zeigen(buehne, { szene, cam, passt, bild: (dt) => {
        if (still && !erstes) return false; erstes = false; this.zeit += dt;
        this.modelle.forEach((m, i) => { const p = m.userData, t = this.zeit * 0.5 + i * 1.7, geht = Math.sin(t) > 0.1 && !still ? 1 : 0; p.w = p.w || 0; p.w += ((geht) - p.w) * Math.min(1, dt * 5);
          p.ph = (p.ph || i * 2) + dt * 0.55 * p.w; m.position.x = p.bx + Math.sin(p.ph) * 0.55; m.position.z = p.bz + Math.cos(p.ph) * 0.3; const d = Math.atan2(Math.cos(p.ph) * 0.55, -Math.sin(p.ph) * 0.3), ziel = p.w > 0.4 ? d : 0; let e = ziel - m.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); m.rotation.y += e * Math.min(1, dt * 6);
          PB.figurBewegen(m, this.zeit * 0.8 + i, p.w, 0, false); });
        return true;
      } });
      this.zeichnen();
    },
    figuren() {
      (this.modelle || []).forEach(PB.modellWeg); const l = PB.stand.figuren.filter((f) => PB.figurForm(f).punkte.length).slice(-6);
      this.modelle = l.map((f, i) => { const m = PB.figurModell(f); m.userData.bx = (i - (l.length - 1) / 2) * 1.75; m.userData.bz = i % 2 ? -0.7 : 0.7; m.position.set(m.userData.bx, 0, m.userData.bz); this.szene.add(m); return m; });
    },
    zeichnen() {
      const st = PB.stand, neu = () => { this.figuren(); this.zeichnen(); PB.speichern(); };
      const mini = (s, t, tu, kl) => PB.knopf('', s, tu, 'hell nur klein ' + (kl || ''), { 'aria-label': t, title: t });
      const spiel = (g) => h('article', { class: 'karte' }, h('button', { type: 'button', class: 'kartenbild himmel', 'aria-label': g.name + ' spielen', onclick: () => PB.geh('spielen/' + g.id) }, h('img', { src: PB.spielBild(g), alt: '' })), h('h3', {}, g.name),
        h('div', { class: 'reihe' }, PB.knopf('Spielen', 'spielen', () => PB.geh('spielen/' + g.id), 'gelb'), PB.knopf('Bauen', 'stift', () => PB.geh('level/' + g.id), 'hell'),
          h('span', { class: 'luft' }), mini('kopie', g.name + ' kopieren', () => { const k = JSON.parse(JSON.stringify(g)); k.id = PB.neueId(); k.name = (g.name + ' 2').slice(0, 24); st.spiele.push(k); neu(); }), mini('muell', g.name + ' löschen', () => PB.frage('„' + g.name + '“ wegwerfen?', 'Wegwerfen', () => { st.spiele = st.spiele.filter((x) => x !== g); neu(); }))));
      const figur = (f) => h('article', { class: 'karte klein' }, h('button', { type: 'button', class: 'kartenbild himmel', 'aria-label': f.name + ' bearbeiten', onclick: () => PB.geh('figur/' + f.id) }, h('img', { src: PB.figurBild(f), alt: '' })), h('h3', {}, f.name),
        h('div', { class: 'reihe' }, PB.knopf('Bemalen', 'stift', () => PB.geh('figur/' + f.id), 'hell'), h('span', { class: 'luft' }),
          mini('kopie', f.name + ' kopieren', () => { const k = Object.assign({}, f, { id: PB.neueId(), name: (f.name + ' 2').slice(0, 24), vox: f.vox.slice() }); st.figuren.push(k); neu(); }),
          mini('muell', f.name + ' löschen', () => {
            if (st.figuren.length < 2) { PB.hinweis('Eine Figur brauchst du mindestens.'); return; }
            PB.frage('„' + f.name + '“ wegwerfen?', 'Wegwerfen', () => { st.figuren = st.figuren.filter((x) => x !== f); PB.formVergessen(f.id); neu(); });
          })));
      const neuesSpiel = () => {
        const los = (typ) => () => { zu(); const g = PB.neuesSpiel(typ); st.spiele.push(g); PB.jetztSpeichern(); PB.geh('level/' + g.id); };
        const wahl = (typ, t, u) => { const b = PB.neuesSpiel(typ); b.id = 'muster-' + typ; if (typ === 'snake') b.dinge.push({ x: 3, z: 3, t: 'fels' }, { x: 10, z: 9, t: 'baum' }); return h('button', { type: 'button', class: 'artwahl', onclick: los(typ) }, h('span', { class: 'himmel' }, h('img', { src: PB.spielBild(b), alt: '' })), h('strong', {}, t), h('span', {}, u)); };
        const zu = PB.fenster('Was willst du bauen?', h('div', {}, h('div', { class: 'arten' }, wahl('kampf', 'Kampfplatz', 'Laufen, springen, zuschlagen'), wahl('snake', 'Snake', 'Äpfel fressen und wachsen')), h('div', { class: 'reihe' }, PB.knopf('Abbrechen', null, () => zu(), 'hell'))), 'breit');
      };
      const neueFigur = () => { const f = PB.neueFigur('Figur ' + (st.figuren.length + 1)); st.figuren.push(f); PB.jetztSpeichern(); PB.geh('figur/' + f.id); };
      const plus = (t, tu, kl) => h('button', { type: 'button', class: 'karte neu ' + (kl || ''), onclick: tu }, PB.symbol('plus'), h('span', {}, t));
      this.listen.replaceChildren(
        h('section', {}, h('h2', {}, 'Meine Spiele'), h('div', { class: 'karten' }, st.spiele.map(spiel), plus('Neues Spiel', neuesSpiel))),
        h('section', {}, h('h2', {}, 'Meine Figuren'), h('div', { class: 'karten figuren' }, st.figuren.map(figur), plus('Neue Figur', neueFigur, 'klein'))),
        h('section', { class: 'sichern' }, h('p', {}, 'Alles wird auf diesem Gerät gespeichert. Als Datei kannst du es aufheben oder auf ein anderes Gerät mitnehmen.'),
          h('div', { class: 'reihe' }, PB.knopf('Als Datei sichern', 'datei', () => {
            const u = URL.createObjectURL(new Blob([PB.alsText()], { type: 'application/json' })), a = h('a', { href: u, download: 'pixel-baukasten.json' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
          }, 'hell'), PB.knopf('Datei laden', 'laden', () => {
            const e = h('input', { type: 'file', accept: '.json,application/json' });
            e.addEventListener('change', async () => { if (!e.files[0]) return; try { const k = PB.dazuladen(await e.files[0].text()); neu(); PB.hinweis(k ? k + (k === 1 ? ' Sache ist' : ' Sachen sind') + ' dazugekommen.' : 'Das hast du alles schon.'); } catch (x) { PB.hinweis('Das ist keine Datei aus dem Pixel-Baukasten.'); } }); e.click();
          }, 'hell'))));
    },
    zu() { this.modelle.forEach(PB.modellWeg); this.modelle = []; this.level.userData.weg(); },
  };

  /* ---------- Spielen ---------- */
  PB.ansichten.spielen = {
    auf(id, wo) {
      const g = PB.spiel(id); if (!g) return false; const kampf = g.typ === 'kampf', tasten = new Set(); let zu = null, laeufer = null, sprung = false, hieb = false; const stick = { x: 0, z: 0 };
      const fuell = h('i'), leben = h('div', { class: 'leben', role: 'img', 'aria-label': 'Dein Leben' }, fuell), text = h('div', { class: 'stand' }), ansage = h('div', { class: 'ansage', hidden: true });
      const hud = { leben: (a) => { fuell.style.width = a * 100 + '%'; }, text: (t) => { text.textContent = t; }, start: (t) => { ansage.textContent = t; ansage.hidden = !t; } };
      const knubbel = h('i'), kreuz = h('div', { class: 'stick' }, knubbel), bS = PB.knopf('', 'sprung', null, 'rund hell', { 'aria-label': 'Springen' }), bH = PB.knopf('', 'schwert', null, 'rund gelb', { 'aria-label': 'Zuschlagen' });
      const hilfe = h('div', { class: 'hilfe' }, kampf ? 'Pfeiltasten: laufen · Leertaste: springen · X oder Mausklick: zuschlagen' : 'Pfeiltasten: lenken');
      const buehne = h('div', { class: 'buehne himmel spielfeld' }, h('div', { class: 'spielkopf' }, PB.knopf('Übersicht', 'pfeil', () => PB.geh(''), 'hell', { 'aria-label': 'Zurück zur Übersicht' }), PB.knopf('Bauen', 'stift', () => PB.geh('level/' + g.id), 'hell', { 'aria-label': 'Zurück zum Bauen' }), kampf && leben, text), ansage, kampf && kreuz, kampf && h('div', { class: 'daumen' }, bS, bH), hilfe);
      wo.append(buehne);
      const modus = { szene: PB.neueSzene(g.n), cam: new T.PerspectiveCamera(36, 1, 0.5, 200), passt: () => laeufer && laeufer.passt(), bild: (dt) => {
        if (!laeufer) return false; if (zu) return laeufer.bild(dt, ruhe); return laeufer.bild(dt, ein);
      } };
      const ruhe = { x: 0, z: 0, springen: () => false, schlagen: () => false };
      const an = (...k) => (k.some((x) => tasten.has(x)) ? 1 : 0);
      const ein = { get x() { return an('ArrowRight', 'KeyD') - an('ArrowLeft', 'KeyA') || stick.x; }, get z() { return an('ArrowDown', 'KeyS') - an('ArrowUp', 'KeyW') || stick.z; }, springen: () => { const s = sprung; sprung = false; return s; }, schlagen: () => { const s = hieb; hieb = false; return s; } };
      const ende = (gut) => {
        zu = PB.fenster(gut ? 'Geschafft!' : 'Autsch!', h('div', {}, h('p', {}, gut ? 'Du hast „' + g.name + '“ gewonnen.' : 'Versuch es gleich nochmal oder bau dir den Platz leichter.'), h('div', { class: 'reihe' }, PB.knopf('Zur Übersicht', 'pfeil', () => { zu(); PB.geh(''); }, 'hell'), PB.knopf('Bauen', 'stift', () => { zu(); PB.geh('level/' + g.id); }, 'hell'), PB.knopf('Nochmal', 'spielen', () => { zu(); los(); }, 'gelb'))), gut ? 'gut' : 'schade');
        const d = document.querySelector('dialog.fenster'); d.addEventListener('cancel', () => setTimeout(los)); this.fensterZu = zu; d.querySelector('.gelb').focus();
      };
      const los = () => { if (laeufer) laeufer.weg(); zu = null; this.fensterZu = null; sprung = hieb = false; laeufer = new (kampf ? PB.Kampf : PB.Snake)(g, modus, hud, ende); this.laeufer = laeufer; PB.buehne.groesse(); };
      const RI = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowRight: [1, 0], KeyD: [1, 0], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0] };
      this.runter = (e) => {
        if (zu || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === 'Escape') { PB.geh('level/' + g.id); return; }
        if (RI[e.code] || e.code === 'Space' || (e.code === 'Enter' && kampf)) e.preventDefault();
        if (e.repeat) return; tasten.add(e.code);
        if (kampf) { if (e.code === 'Space') sprung = true; if (['KeyX', 'KeyJ', 'KeyK', 'Enter', 'ControlRight'].includes(e.code)) hieb = true; } else if (RI[e.code]) laeufer.richtung(...RI[e.code]);
      };
      this.hoch = (e) => tasten.delete(e.code); this.weg = () => { tasten.clear(); stick.x = stick.z = 0; };
      window.addEventListener('keydown', this.runter); window.addEventListener('keyup', this.hoch); window.addEventListener('blur', this.weg);
      // Finger
      const drueck = (b, tu) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); tu(); });
      drueck(bS, () => { sprung = true; }); drueck(bH, () => { hieb = true; });
      let sid = null; const zieh = (e) => { const r = kreuz.getBoundingClientRect(), m = r.width / 2; let x = (e.clientX - r.left - m) / (m * 0.75), z = (e.clientY - r.top - m) / (m * 0.75); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } stick.x = x; stick.z = z; knubbel.style.transform = `translate(${x * m * 0.55}px,${z * m * 0.55}px)`; };
      kreuz.addEventListener('pointerdown', (e) => { e.preventDefault(); sid = e.pointerId; kreuz.setPointerCapture(sid); zieh(e); }); kreuz.addEventListener('pointermove', (e) => { if (e.pointerId === sid) zieh(e); });
      const los2 = (e) => { if (e.pointerId !== sid) return; sid = null; stick.x = stick.z = 0; knubbel.style.transform = ''; }; kreuz.addEventListener('pointerup', los2); kreuz.addEventListener('pointercancel', los2);
      let wisch = null; buehne.addEventListener('pointerdown', (e) => { if (e.target !== PB.buehne.ren.domElement) return; e.preventDefault(); if (kampf) { if (e.pointerType === 'mouse') hieb = true; } else wisch = [e.clientX, e.clientY]; });
      buehne.addEventListener('pointermove', (e) => { if (!wisch) return; const x = e.clientX - wisch[0], z = e.clientY - wisch[1]; if (Math.max(Math.abs(x), Math.abs(z)) < 22) return; wisch = [e.clientX, e.clientY]; laeufer.richtung(...(Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z)])); });
      const wEnde = () => { wisch = null; }; buehne.addEventListener('pointerup', wEnde); buehne.addEventListener('pointercancel', wEnde); buehne.addEventListener('contextmenu', (e) => e.preventDefault());
      if (!kampf) hilfe.append(h('span', { class: 'nurfinger' }, 'Wisch in die Richtung, in die die Schlange soll'));
      PB.buehne.zeigen(buehne, modus); los();
    },
    zu() { window.removeEventListener('keydown', this.runter); window.removeEventListener('keyup', this.hoch); window.removeEventListener('blur', this.weg); if (this.fensterZu) this.fensterZu(); this.laeufer.weg(); this.laeufer = null; },
  };

  /* ---------- Gruß beim ersten Öffnen ---------- */
  function gruss() {
    const merker = 'pixel-baukasten-gruss';
    try { if (localStorage.getItem(merker)) return; } catch (e) { /* kein Speicher erlaubt: Gruß einfach zeigen */ }
    // Gilt erst als gelesen, wenn der Knopf gedrückt wurde
    const zu = PB.fenster('Lieber Nick,', h('div', {}, h('p', {}, 'Ich wünsche dir von Herzen alles Liebe und bin dankbar für dich.'), h('p', { class: 'von' }, 'In Liebe', h('br'), 'Mama'),
      PB.knopf('Los geht’s', 'spielen', () => { try { localStorage.setItem(merker, '1'); } catch (e) { /* egal */ } zu(); }, 'gelb')), 'gruss');
    document.querySelector('dialog.gruss').addEventListener('cancel', (e) => e.preventDefault());
  }

  /* ---------- Wege ---------- */
  let jetzt = null;
  PB.geh = (ziel) => { if (location.hash.slice(1) === ziel) weiche(); else location.hash = ziel; };
  function weiche() {
    if (jetzt) { PB.buehne.zeigen(null, null); jetzt.zu(); jetzt = null; }
    document.querySelectorAll('dialog').forEach((d) => d.close());
    wirt.replaceChildren();
    const [name, id] = location.hash.slice(1).split('/'), a = PB.ansichten[name] || PB.ansichten.start;
    if (a.auf(id, wirt) === false) { wirt.replaceChildren(); location.hash = ''; if (a !== PB.ansichten.start) { PB.ansichten.start.auf('', wirt); jetzt = PB.ansichten.start; } } else jetzt = a;
    window.scrollTo(0, 0);
  }
  if (PB.buehne.fehler) wirt.append(h('p', { class: 'fehler' }, 'Dieser Browser kann hier kein 3D zeigen. Probier es mit einem aktuellen Chrome, Firefox, Edge oder Safari.'));
  else { window.addEventListener('hashchange', weiche); weiche(); gruss(); }
})();
