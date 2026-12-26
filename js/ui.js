/* Bedienelemente: kleine Helfer, Pixel-Symbole, Hinweise */
(function () {
  'use strict';
  const PB = window.PB;
  PB.ansichten = {};
  // Baut ein Element. Text wird immer als Text gesetzt, nie als HTML.
  const h = (PB.h = function (tag, a, ...kinder) {
    const e = document.createElement(tag);
    for (const k in a || {}) {
      const v = a[k];
      if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; } // aria braucht "true"/"false" als Text
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (k === 'value' || k === 'checked') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kinder.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
    return e;
  });

  const BILDER = {
    stift: '.......##.|......####|.....####.|....####..|...####...|..####....|.####.....|.###......|##........|#.........',
    plus: '..........|....##....|....##....|....##....|.########.|.########.|....##....|....##....|....##....|..........',
    radierer: '..........|.....####.|....######|...#######|..##.#####|.#....###.|#......#..|#.....#...|.#####....|..........',
    eimer: '...##.....|..#..#....|.#....#...|#########.|#########.|.#######.#|..#####..#|...###...#|....#.....|..........',
    pipette: '.......##.|......####|....######|.....####.|....####..|...##.#...|..##......|.##.......|##........|..........',
    spiegel: '....##....|.#..##..#.|.##.##.##.|.###..###.|.###..###.|.###..###.|.##.##.##.|.#..##..#.|....##....|..........',
    zurueck: '...#......|..##......|.#######..|########..|.#######..|..##...##.|...#...##.|.......##.|..######..|..#####...',
    vor: '......#...|......##..|..#######.|..########|..#######.|.##...##..|.##...#...|.##.......|..######..|...#####..',
    drehen: '..#####.#.|.##...###.|##....###.|#....####.|#.........|#.........|##......#.|.##....##.|..######..|...####...',
    pfeil: '....##....|...##.....|..##......|.##.......|##########|##########|.##.......|..##......|...##.....|....##....',
    spielen: '.##.......|.####.....|.######...|.########.|.#########|.#########|.########.|.######...|.####.....|.##.......',
    bild: '##########|#........#|#..##....#|#..##..#.#|#.....##.#|#.#..####.|####.#####|##########|##########|..........',
    laufen: '....###...|....###...|..#####...|.#.###.##.|...###....|...####...|..##.##...|.##...##..|.#.....#..|##.....##.',
    muell: '...####...|.########.|..........|.########.|.##.##.##.|.##.##.##.|.##.##.##.|.##.##.##.|.########.|..######..',
    kopie: '######....|#....#....|#..######.|#..######.|#..######.|####.####.|...######.|...######.|...######.|..........',
    datei: '....##....|....##....|....##....|.########.|..######..|...####...|....##....|#........#|#........#|##########',
    laden: '....##....|...####...|..######..|.########.|....##....|....##....|....##....|#........#|#........#|##########',
    schwert: '........##|.......###|......###.|.....###..|....###...|.#.##.....|.###......|..##......|.#.##.....|#.........',
    sprung: '....##....|...####...|..######..|.########.|....##....|....##....|..........|..######..|.########.|..........',
    figur: '..######..|..#.##.#..|..######..|..##..##..|...####...|.########.|.#.####.#.|...####...|...#..#...|..##..##..',
    dose3d: '....##....|..######..|##########|#.######.#|#...##...#|#...##...#|#...##...#|##..##..##|..######..|....##....',
    regler: '..#.......|.###...#..|..#...###.|..#....#..|..#....#..|..#....#..|.###...#..|..#...###.|..#....#..|..........',
    fuellen: '##########|#.######.#|##.####.##|###.##.###|####..####|####..####|###.##.###|##.####.##|#.######.#|##########',
    minus: '..........|..........|..........|..........|.########.|.########.|..........|..........|..........|..........',
  };
  PB.symbol = function (n) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 10 10'); s.setAttribute('class', 'symbol'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('shape-rendering', 'crispEdges');
    let d = ''; (BILDER[n] || '').split('|').forEach((z, y) => { for (const m of z.matchAll(/#+/g)) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; });
    p.setAttribute('d', d); p.setAttribute('fill', 'currentColor'); s.append(p); return s;
  };
  PB.knopf = (text, sym, tu, klasse, extra) => h('button', Object.assign({ type: 'button', class: 'knopf ' + (klasse || ''), onclick: tu }, extra || {}), sym && PB.symbol(sym), text && h('span', {}, text));

  PB.regler = function (text, wert, min, max, tu, zeig) {
    const aus = h('output', {}, zeig ? zeig(wert) : wert);
    const r = h('input', { type: 'range', min, max, step: 1, value: wert, 'aria-label': text, oninput: () => { aus.textContent = zeig ? zeig(+r.value) : r.value; fuell(); tu(+r.value); } });
    const fuell = () => r.style.setProperty('--p', ((r.value - min) / (max - min)) * 100 + '%');
    fuell();
    return h('label', { class: 'regler' }, h('span', {}, text), aus, r);
  };

  let hinweisUhr;
  PB.hinweis = function (text) {
    const e = document.getElementById('hinweis'); e.textContent = text; e.hidden = false;
    clearTimeout(hinweisUhr); hinweisUhr = setTimeout(() => { e.hidden = true; }, 3200);
  };
  // Fenster über allem; gibt eine Schließen-Funktion zurück
  PB.fenster = function (titel, inhalt, klasse) {
    const d = h('dialog', { class: 'fenster ' + (klasse || ''), 'aria-label': titel }, h('h2', {}, titel), inhalt);
    document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
    return () => d.close();
  };
  PB.frage = function (titel, ja, tu) {
    const zu = PB.fenster(titel, h('div', { class: 'reihe' }, PB.knopf('Behalten', null, () => zu(), 'hell'), PB.knopf(ja, 'muell', () => { zu(); tu(); }, 'rot')));
  };
  PB.name = (ding, gespeichert) => h('input', { class: 'name', value: ding.name, maxlength: 24, 'aria-label': 'Name', spellcheck: 'false', onchange: (e) => { ding.name = e.target.value.trim() || ding.name; e.target.value = ding.name; gespeichert(); }, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } });

  // Rückgängig-Speicher
  PB.Verlauf = function (lesen, setzen) {
    let alt = [], neu = [];
    this.merken = () => { alt.push(lesen()); if (alt.length > 60) alt.shift(); neu = []; };
    this.zurueck = () => { if (alt.length) { neu.push(lesen()); setzen(alt.pop()); } };
    this.vor = () => { if (neu.length) { alt.push(lesen()); setzen(neu.pop()); } };
    this.leer = () => { alt = []; neu = []; };
  };
  PB.verlaufTasten = (v) => (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.target.matches('input:not([type=range])')) return;
    const k = e.key.toLowerCase();
    if (k === 'z') { e.preventDefault(); e.shiftKey ? v.vor() : v.zurueck(); } else if (k === 'y') { e.preventDefault(); v.vor(); }
  };
})();
