/* The Music Studio — Learn mode: music class.
   Mr. Paul composes (or loads his starter tune), every symbol on the page can be tapped to learn it and hear it,
   notes can be changed with Before/After, Mr. Paul catches measures with the wrong number of beats,
   instruments per staff (Solo / Whole song), 10 styles, a tempo dial, saved versions, then the Control Room.
   Nothing here relies on saving: versions live for this visit only. */
(function () {
  const MS = window.MS, S = MS.S, esc = MS.esc, A = () => window.MSA, G = () => window.MSS, GL = () => window.MSG;
  const SP = 10; // staff space in px
  const KEYSIG = { 'C major': 0, 'G major': 1, 'D major': 2, 'A major': 3, 'F major': -1, 'B♭ major': -2, 'E♭ major': -3 };
  const BOTTOM = { treble: 30, bass: 18 };
  const SHARP_STEPS = { treble: [38, 35, 39, 36, 33, 37, 34], bass: [24, 21, 25, 22, 19, 23, 20] };
  const FLAT_STEPS = { treble: [34, 37, 33, 36, 32, 35, 31], bass: [20, 23, 19, 22, 18, 21, 17] };
  const DYN = { pp: 0.32, p: 0.45, mp: 0.6, mf: 0.74, f: 0.88, ff: 1 }; // loudest stays under the limit so nothing crackles
  const VMAX = 1.05;
  const TEMPOS = [['Largo', 40, 59, 52], ['Adagio', 60, 75, 68], ['Andante', 76, 95, 84], ['Moderato', 96, 115, 104], ['Allegro', 116, 150, 128], ['Presto', 151, 200, 168]];
  const wordFor = b => TEMPOS.find(t => b >= t[1] && b <= t[2]) || (b < 40 ? TEMPOS[0] : TEMPOS[5]);
  const bpmFor = w => (TEMPOS.find(t => t[0] === w) || TEMPOS[3])[3];
  const LSTYLES = { Classical: 'Classical', Pop: 'Pop', Jazz: 'Jazz swing', Rock: 'Rock', Country: 'Country', Latin: 'Latin', Blues: 'Blues', 'R&B': 'R&B', Reggae: 'Reggae', 'Hip-Hop': 'Hip-hop' };
  const STYLE_INFO = {
    Classical: 'Strings, harp and flowing **broken chords**, with no drums. The music breathes with the melody instead of a steady beat.',
    Pop: 'A steady **beat** on every count, simple strong chords and a bright lead. Built to be catchy.',
    Jazz: '**Swing** rhythm: eighth notes played long-short, long-short. A **walking bass** steps on every beat, and horns take the melody.',
    Rock: 'Electric guitars, **power chords** strummed hard and loud drums with the snare on beats 2 and 4. Big energy.',
    Country: 'Acoustic guitar strumming, a fiddle and a **two-step** beat: bass note, strum, bass note, strum.',
    Latin: 'Busy percussion like **congas** and shakers, bright brass and a dancing rhythm that pushes ahead of the beat.',
    Blues: 'A slow **shuffle** (swung rhythm), a walking bass and bluesy guitar and organ. The blues is the root of rock, jazz and R&B.',
    'R&B': 'A slow, smooth **groove** with a soft swing, electric piano and a choir pad. Relaxed but tight.',
    Reggae: 'The famous **off-beat chop**: the guitar plays short chords on beats 2 and 4 while the bass and drums stay laid back.',
    'Hip-Hop': 'A heavy **kick and snare** beat with a looped chord pattern underneath. The groove matters more than the melody.'
  };
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const clone = o => JSON.parse(JSON.stringify(o));
  const LN = MS.learn = { L: null, orig: null, versions: [], sel: null, card: null, say: null, before: null, beforeAt: null, tips: [], asks: [], log: [], busy: false, timers: [], mood: 'Happy', tsPick: 4, styleBefore: null, dirty: 0, savedAs: 0, rw: null };

  // ---------- notes ----------
  const n = (p, d, x) => Object.assign({ p, d, art: '', tie: false }, x || {});
  const R = d => n(null, d);
  const LEN_NAME = { 4: 'whole note', 3: 'dotted half note', 2: 'half note', 1.5: 'dotted quarter note', 1: 'quarter note', 0.5: 'eighth note' };
  const REST_NAME = { 4: 'whole rest', 3: 'dotted half rest', 2: 'half rest', 1.5: 'dotted quarter rest', 1: 'quarter rest', 0.5: 'eighth rest' };
  const DURS = [4, 3, 2, 1.5, 1, 0.5];
  const used = arr => arr.reduce((a, x) => a + x.d, 0);
  const nameOf = (p, key) => G().name(p, key) + (Math.floor(p / 12) - 1);

  // Mr. Paul's starter tune: "Morning Walk" (an original, F major, 4/4, Andante) with every symbol in it
  function starter() {
    const mel = [
      [n(65, 1), n(69, 1), n(72, 1), n(69, 1)],
      [n(70, 1), n(74, 1, { art: 'stac' }), n(74, 1, { art: 'stac' }), n(77, 1)],
      [n(76, 2), n(74, 0.5), n(72, 0.5), R(1)],
      [n(72, 3), R(1)],
      [n(74, 1, { art: 'acc' }), n(77, 1), n(81, 2)],
      [n(79, 1), n(77, 1), n(74, 1), n(71, 1)],
      [n(72, 2, { tie: true }), n(72, 1), n(76, 1)],
      [n(77, 4)]];
    const har = [
      [n(65, 2), n(69, 2)], [n(62, 2), n(65, 2)], [n(64, 2), n(67, 2)], [n(65, 3), R(1)],
      [n(65, 4)], [n(62, 2), n(65, 2)], [n(64, 2), n(70, 2)], [n(69, 4)]];
    const bas = [
      [n(41, 2), n(48, 2)], [n(46, 2), n(53, 2)], [n(48, 2), n(55, 2)], [n(41, 3), R(1)],
      [n(50, 2), n(45, 2)], [n(46, 2), n(53, 2)], [n(48, 2), n(52, 2)], [n(41, 4)]];
    return {
      title: 'Morning Walk', key: 'F major', ts: 4, tempoWord: 'Andante', bpm: 84,
      chords: ['F', 'Bb', 'C', 'F', 'Dm', 'Bb', 'C7', 'F'],
      staffs: [
        { id: 'mel', name: 'Melody', role: 'melody', clef: 'treble', inst: 'Grand piano', m: mel },
        { id: 'har', name: 'Harmony', role: 'harmony', clef: 'treble', inst: 'Violins', m: har },
        { id: 'bas', name: 'Bass', role: 'bass', clef: 'bass', inst: 'Cellos', m: bas }],
      marks: { dyn: [{ m: 0, b: 0, v: 'p' }, { m: 4, b: 0, v: 'mf' }, { m: 6, b: 0, v: 'f' }, { m: 7, b: 0, v: 'mp' }], hair: [{ t: 'cresc', m: 4, b: 0, tm: 5, tb: 4 }, { t: 'decresc', m: 6, b: 2, tm: 7, tb: 0 }], rit: 6, repeatA: true, fermata: true },
      style: null, cfg: null, by: "Mr. Paul's starter tune"
    };
  }

  // turn Mr. Paul's composed tune (from the server) into a Learn song, filling any missing part from the chords
  function fromComposed(j) {
    const ts = j.ts === 3 ? 3 : 4, chords = (j.chords || []).slice(0, 8);
    const full = d => { const out = []; let left = d; DURS.forEach(x => { while (left >= x - 1e-6 && !(x === 4 && ts === 3)) { out.push(R(x)); left -= x; } }); return out.length ? out : [R(ts)]; };
    const tones = c => { const t = A().chordTones(c) || { root: 0, tones: [0, 4, 7] }; return t; };
    const fill = (arr, gen) => Array.from({ length: 8 }, (_, i) => Array.isArray(arr && arr[i]) && arr[i].length ? arr[i].map(x => n(x.p, x.d, { art: x.art || '', tie: !!x.tie })) : gen(i));
    const mel = fill(j.mel, () => full(ts));
    const har = fill(j.har, i => { const t = tones(chords[i]); let p = 60 + t.tones[1 % t.tones.length]; if (p > 69) p -= 12; return ts === 4 ? [n(p, 4)] : [n(p, 3)]; });
    const bas = fill(j.bas, i => { const t = tones(chords[i]); let r = 36 + t.root; if (r < 41) r += 12; return ts === 4 ? [n(r, 2), n(r + 7 > 57 ? r - 5 : r + 7, 2)] : [n(r, 3)]; });
    return {
      title: j.title || 'A New Tune', key: j.key || 'C major', ts, tempoWord: j.tempoWord || 'Moderato', bpm: bpmFor(j.tempoWord),
      chords: chords.concat(Array(8).fill('')).slice(0, 8),
      staffs: [
        { id: 'mel', name: 'Melody', role: 'melody', clef: 'treble', inst: 'Grand piano', m: mel },
        { id: 'har', name: 'Harmony', role: 'harmony', clef: 'treble', inst: 'Violins', m: har },
        { id: 'bas', name: 'Bass', role: 'bass', clef: 'bass', inst: 'Cellos', m: bas }],
      marks: { dyn: (j.dyn && j.dyn.length ? j.dyn : [{ m: 0, b: 0, v: 'mp' }]), hair: j.hair || [], rit: j.rit == null ? 6 : j.rit, repeatA: true, fermata: true },
      style: null, cfg: null, by: 'Composed by Mr. Paul (AI) for you', explain: j.explain || ''
    };
  }

  function ensure() { if (!LN.L) { LN.L = starter(); LN.orig = clone(LN.L); setSay('info', `Welcome to music class. This is my tune <b>"${esc(LN.L.title)}"</b>. Press <b>▶ Play</b> to hear it, then tap any symbol on the music to learn what it means. Tap a note to change it.`); } }

  // ---------- volume from dynamics and hairpins ----------
  function velAt(L, m, b) {
    const ts = L.ts, t = m * ts + b, marks = (L.marks.dyn || []).map(x => ({ t: x.m * ts + x.b, v: DYN[x.v] || 1 })).sort((a, c) => a.t - c.t);
    const levelAt = tt => { let v = 1; marks.forEach(x => { if (x.t <= tt + 1e-6) v = x.v; }); return v; };
    let v = levelAt(t);
    (L.marks.hair || []).forEach(h => {
      const s0 = h.m * ts + h.b, s1 = h.tm * ts + h.tb; if (s1 <= s0 || t < s0 || t > s1) return;
      const from = levelAt(s0), nx = marks.find(x => x.t >= s1 - 0.01), to = nx ? nx.v : (h.t === 'cresc' ? Math.min(1, from * 1.3) : from / 1.3);
      v = from + (to - from) * ((t - s0) / (s1 - s0));
    });
    return v;
  }
  // a staff's measures → a list of notes the sound engine plays (staccato short, accents louder, ties joined)
  function flat(L, st, m0, m1, opts) {
    const out = [];
    for (let m = m0; m < m1; m++) {
      let b = 0;
      (st.m[m] || []).forEach(x => {
        const v = (opts && opts.flatVel) ? 0.8 : Math.min(VMAX, velAt(L, m, b) * (x.art === 'acc' ? 1.25 : 1));
        if (x.p == null) out.push({ p: null, d: x.d });
        else if (x.art === 'stac') out.push({ p: x.p, d: x.d * 0.45, v }, { p: null, d: x.d * 0.55 });
        else out.push({ p: x.p, d: x.d, v, tie: x.tie });
        b += x.d;
      });
    }
    const merged = [];
    out.forEach(x => { const last = merged[merged.length - 1]; if (last && last.tie && x.p != null && last.p === x.p) { last.d += x.d; last.tie = x.tie; } else merged.push(Object.assign({}, x)); });
    return merged.map(x => ({ p: x.p, d: x.d, v: x.v }));
  }

  // ---------- Learn song → studio song (for the sound engine and the Control Room) ----------
  const PCOL = { melody: '#f2b33d', harmony: '#4fc3b8', bass: '#f08a6b' };
  function build(L, o) {
    o = o || {};
    const s = MS.blankSong(); s.title = L.title; s.composer = 'Mr. Paul (AI) and you'; s.key = L.key; s.ts = L.ts; s.tempo = Math.round(L.bpm); s.source = 'mine';
    const a = MS.id('s'), a2 = MS.id('s'), b = MS.id('s');
    const hold = !!(L.marks.fermata && !o.noHold && !o.onlyA);
    s.sections = [{ id: a, name: 'Part A', bars: 4 }];
    if (o.repeat && L.marks.repeatA && !o.onlyA) s.sections.push({ id: a2, name: 'Part A (repeat)', bars: 4, link: a });
    if (!o.onlyA) s.sections.push({ id: b, name: 'Part B', bars: hold ? 5 : 4 });
    s.parts = L.staffs.map(st => MS.newPart(st.name, st.role, st.inst, PCOL[st.role], { clef: st.clef, vol: st.role === 'melody' ? 0.85 : st.role === 'harmony' ? 0.6 : 0.75, rev: 0.3 }));
    L.staffs.forEach((st, i) => {
      const p = s.parts[i];
      p.notes[a] = flat(L, st, 0, 4);
      if (s.sections.some(x => x.id === a2)) p.notes[a2] = clone(p.notes[a]);
      if (!o.onlyA) {
        const nb = flat(L, st, 4, 8);
        if (hold) { for (let k = nb.length - 1; k >= 0; k--) if (nb[k].p != null) { nb[k].d += L.ts; break; } }
        p.notes[b] = nb;
      }
      p.dyn[a] = 'mf'; p.dyn[a2] = 'mf'; p.dyn[b] = 'mf'; // loudness is carried note by note (pp to ff, crescendos, accents)
    });
    s.chords[a] = L.chords.slice(0, 4); if (s.sections.some(x => x.id === a2)) s.chords[a2] = s.chords[a].slice();
    if (!o.onlyA) { s.chords[b] = L.chords.slice(4, 8); if (hold) s.chords[b].push(L.chords[7] || ''); }
    if (L.cfg) { s.drums = clone(L.cfg.drums); s.chordPart = clone(L.cfg.chordPart); s.perc = clone(L.cfg.perc); s.layers = clone(L.cfg.layers || []); }
    else { s.drums.style = 'None'; s.chordPart.on = false; s.layers = []; }
    s.style = L.style || '';
    if (o.only === 'drums') { s.parts.forEach(p => p.mute = true); s.chordPart.on = false; s.layers = []; }
    else if (o.only) { const p = s.parts[L.staffs.findIndex(x => x.id === o.only)]; if (p) p.solo = true; s.drums.mute = true; if (s.perc) s.perc.mute = true; }
    return s;
  }

  // ---------- playback ----------
  let raf = 0, playInfo = null;
  function clearTimers() { LN.timers.forEach(t => clearTimeout(t)); LN.timers = []; }
  LN.stop = function () { A().stop(); clearTimers(); cancelAnimationFrame(raf); playInfo = null; try { if (A().ctx().state === 'suspended') A().ctx().resume(); } catch (e) { } phHide(); const b = document.getElementById('lnPause'); if (b) b.textContent = '⏸ Pause'; };
  LN.pause = function () {
    try { const c = A().ctx(); if (c.state === 'running') { c.suspend(); document.getElementById('lnPause').textContent = '▶ Resume'; } else { c.resume(); document.getElementById('lnPause').textContent = '⏸ Pause'; } } catch (e) { }
  };
  LN.play = function (o) {
    ensure(); LN.stop(); o = o || {};
    const L = o.L || LN.L, song = build(L, { repeat: !o.onlyA, only: o.only, onlyA: o.onlyA });
    A().play(MS.playable(song)); playInfo = { repeat: !o.onlyA && L.marks.repeatA, ts: L.ts };
    const tick = () => { const beat = A().playhead(); if (beat == null || !playInfo) { phHide(); return; } let m = Math.floor(beat / playInfo.ts); if (playInfo.repeat) m = m < 4 ? m : m - 4; phShow(Math.max(0, Math.min(7, m))); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  };
  function phShow(m) { const r = document.getElementById('lnPh'), c = LN.cols && LN.cols[m]; if (!r || !c) return; r.setAttribute('x', c.x); r.setAttribute('y', c.y); r.setAttribute('width', c.w); r.setAttribute('height', c.h); r.style.display = ''; }
  function phHide() { const r = document.getElementById('lnPh'); if (r) r.style.display = 'none'; }
  // a short phrase on its own (for "Hear it" and Before/After). Notes carry beats; tempo per piece.
  function seq(notes, inst, bpm) { LN.stop(); A().previewSequence(notes, inst || 'Grand piano', bpm || LN.L.bpm); }
  const atTempo = (notes, bpm) => notes.map(x => ({ p: x.p, d: x.d * 60 / bpm, v: x.v })); // beats → seconds-as-beats at 60 BPM
  const gap = s => [{ p: null, d: s }];
  const melInst = () => LN.L.staffs[0].inst;
  const phrase = (m0, m1, si, flatVel) => flat(LN.L, LN.L.staffs[si || 0], m0, m1, { flatVel });

  // ---------- the dictionary: every symbol, in plain English ----------
  const T = {
    treble: { name: 'Treble clef', what: 'The **treble clef** (also called the G clef) sits at the start of the staff and tells you the notes are in the higher range. Its curl wraps around the second line, which is the note **G**.', when: 'Used for higher instruments and voices: melody, flute, violin, trumpet, the right hand on piano.', adv: 'Lines from bottom to top are E-G-B-D-F; spaces spell F-A-C-E.', hear: () => seq([67, 71, 74, 79, 83].map(p => ({ p, d: 1, v: 0.8 })), melInst(), 100) },
    bass: { name: 'Bass clef', what: 'The **bass clef** (also called the F clef) tells you the notes are in the lower range. Its two dots sit around the fourth line, which is the note **F**.', when: 'Used for low instruments: bass guitar, cello, tuba, the left hand on piano.', adv: 'Lines from bottom to top are G-B-D-F-A; spaces are A-C-E-G.', hear: () => seq([43, 47, 50, 53, 57].map(p => ({ p, d: 1, v: 0.8 })), LN.L.staffs[2].inst, 100) },
    keysig: { name: 'Key signature', what: L => `The **key signature** is the group of sharps or flats right after the clef. ${KEYSIG[L.key] ? `Here it says **${esc(L.key)}**, so ${KEYSIG[L.key] < 0 ? 'every B is played as B-flat' : 'every F is played as F-sharp'} unless a sign says otherwise.` : 'This piece is in C major, which has no sharps or flats.'}`, when: 'It tells you the **home note** of the piece and saves writing the same sharp or flat over and over.', adv: 'Flats appear in the order B-E-A-D-G-C-F, sharps F-C-G-D-A-E-B.', hear: () => { const k = G().keyAcc(LN.L.key); const root = { 'C major': 60, 'G major': 67, 'F major': 65, 'D major': 62 }[LN.L.key] || 60; const sc = [0, 2, 4, 5, 7, 9, 11, 12].map(i => ({ p: root + i, d: 0.5, v: 0.8 })); seq(sc, melInst(), 100); } },
    timesig: { name: 'Time signature', what: L => `The **time signature** is the two numbers at the start. The top number (**${L.ts}**) is how many beats are in each **measure**. The bottom number (4) means a quarter note gets one beat.`, when: L => L.ts === 3 ? '3/4 feels like a waltz: ONE-two-three.' : '4/4 is the most common time in music: ONE-two-three-four. It is also called common time.', adv: 'Every measure must add up to exactly this many beats. Mr. Paul checks that for you.', hear: () => { LN.stop(); const ts = LN.L.ts, spb = 60000 / LN.L.bpm; for (let i = 0; i < ts * 2; i++) LN.timers.push(setTimeout(() => A().click(i % ts === 0), i * spb)); } },
    measure: { name: 'Measure (bar)', what: L => `A **measure** (or **bar**) is the space between two bar lines. In ${L.ts}/4 time, every measure holds ${L.ts} beats.`, when: 'Measures help musicians count and keep their place, like sentences in a paragraph.', adv: 'Bar numbers above the staff help a band find the same spot.', hear: null },
    tempo: { name: 'Tempo marking', what: L => `The **tempo** word tells you how fast to play. **${esc(L.tempoWord)}** means ${({ Largo: 'very slow and broad', Adagio: 'slow and calm', Andante: 'at a walking pace', Moderato: 'at a medium speed', Allegro: 'fast and cheerful', Presto: 'very fast' })[L.tempoWord]}. The number is **beats per minute (BPM)**.`, when: 'Tempo words are Italian because Italian composers set the rules centuries ago: Largo, Adagio, Andante, Moderato, Allegro, Presto.', adv: 'Turn the tempo dial to hear the same notes as a lullaby or a chase.', hear: () => { const ph = phrase(0, 2); seq(atTempo(ph, 52).concat(gap(0.8), atTempo(ph, 168)), melInst(), 60); setSay('info', 'You heard the same two measures at **Largo** (very slow), then at **Presto** (very fast). Same notes, totally different feeling.'); } },
    rit: { name: 'Ritardando (rit.)', what: '**Ritardando**, written **rit.**, means gradually slow down. The dashes show how long to keep slowing.', when: 'Used near the end of a piece so it settles in gently instead of stopping short.', adv: 'Its opposite is accelerando (accel.): gradually speed up. In the full song playback, Mr. Paul plays it straight; tap Hear it to hear the slowdown.', hear: () => { const L = LN.L, ph = phrase(L.marks.rit || 6, 8); let k = 1; const out = ph.map(x => { const y = { p: x.p, d: x.d * 60 / L.bpm * k, v: x.v }; k *= 1.12; return y; }); seq(out, melInst(), 60); } },
    repeat: { name: 'Repeat signs', what: 'The thick and thin lines with two dots are **repeat signs**. When you reach the end repeat (dots on the left), go back to the start repeat (dots on the right) and play that part again.', when: 'Composers use repeats to save writing the same music twice. Here, Part A (measures 1 to 4) plays twice.', adv: 'Repeating a part is how songs get verses and choruses: familiar music that listeners can hang on to.', hear: () => { const ph = phrase(0, 2); seq(ph.concat(ph), melInst()); } },
    final: { name: 'Final bar line', what: 'A thin line followed by a thick line is the **final bar line**. It means the piece is over.', when: 'At the very end of every piece of written music.', adv: '', hear: () => seq(phrase(6, 8), melInst()) },
    fermata: { name: 'Fermata', what: 'The **fermata** (the eye-shaped sign) means hold this note longer than its normal length, until it feels right to stop.', when: 'Often on the last note, so the piece ends with a big, satisfying hold.', adv: 'How long to hold is up to the performer or conductor. Mr. Paul holds it about twice as long.', hear: () => { const ph = phrase(7, 8); const held = ph.map(x => Object.assign({}, x, { d: x.d * 2 })); seq(ph.concat(gap(1), held), melInst()); setSay('info', 'First the last note at its normal length, then with the **fermata**: held about twice as long.'); } },
    stac: { name: 'Staccato', what: 'A small dot above or below a note is **staccato**: play it short and separated, like a little bounce.', when: 'Use it for playful, bouncy or crisp music.', adv: 'The opposite is **legato**: smooth and connected.', hear: () => { const L = LN.L, m = (LN.sel && LN.sel.m) || 1, notes = (L.staffs[0].m[m] || []).filter(x => x.p != null); const leg = notes.map(x => ({ p: x.p, d: x.d, v: 0.8 })), st = []; notes.forEach(x => st.push({ p: x.p, d: x.d * 0.4, v: 0.8 }, { p: null, d: x.d * 0.6 })); seq(leg.concat(gap(1), st), melInst()); setSay('info', 'First **legato** (smooth), then **staccato** (short and bouncy).'); } },
    acc: { name: 'Accent', what: 'The **accent** sign (>) means play this note louder and stronger than the notes around it.', when: 'Use it to make one note pop out, like a punch or a surprise.', adv: '', hear: () => { const ph = phrase(4, 5, 0, true); const plain = ph.map(x => Object.assign({}, x, { v: 0.7 })), acc = ph.map((x, i) => Object.assign({}, x, { v: i === 0 ? 1.05 : 0.65 })); seq(plain.concat(gap(1), acc), melInst()); setSay('info', 'First with no accent, then with the **accent** on the first note.'); } },
    tie: { name: 'Tie', what: 'A **tie** is a curved line joining two notes of the same pitch. Play them as one long note: don\'t play the second one again.', when: 'Used to make a note last longer than one note value can show, or to hold a note across a bar line.', adv: 'A curve between two different pitches is a slur, which means play smoothly.', hear: () => { seq([{ p: 72, d: 2, v: 0.8 }, { p: 72, d: 1, v: 0.8 }, { p: null, d: 1 }, { p: 72, d: 3, v: 0.8 }], melInst()); setSay('info', 'First two separate notes, then the same two notes **tied**: one long sound.'); } },
    chord: { name: 'Chord symbol', what: c => `The letters above the staff are **chord symbols**. **${esc(c)}** means play the ${esc(c)} chord: three or more notes played together that fit the melody.`, when: 'Guitar and piano players read chord symbols to play the harmony. Letters alone are major (happy-sounding), "m" means minor (sadder), and "7" adds a spicy extra note.', adv: 'Chords built on the 1st, 4th and 5th notes of the key are the backbone of most songs.', hear: c => { const t = A().chordTones(c) || { root: 0, tones: [0, 4, 7] }; let r = 60 + t.root; if (r > 66) r -= 12; const ts = t.tones.map(pc => { let x = r + ((pc - t.root + 12) % 12); return x; }).sort((a, b) => a - b); seq(ts.map(p => ({ p, d: 0.5, v: 0.8 })), 'Grand piano', 100); LN.timers.push(setTimeout(() => ts.forEach(p => A().preview(p, 'Grand piano', { dur: 1.6 })), ts.length * 300 + 300)); } },
    natural: { name: 'Natural sign', what: 'The **natural sign** (♮) cancels a sharp or flat. The note goes back to its plain letter for the rest of the measure.', when: 'Composers use it to add color: a note from outside the key that leans toward the next note.', adv: 'Notes from outside the key are called **chromatic** notes.', hear: () => seq([{ p: 70, d: 1, v: 0.8 }, { p: 71, d: 1, v: 0.8 }, { p: 72, d: 2, v: 0.8 }], melInst(), 90) },
    sharp: { name: 'Sharp', what: 'A **sharp** (♯) raises a note by a half step: the very next key up on a piano.', when: 'Used when the music needs a note from outside the key, or in the key signature.', adv: '', hear: () => seq([{ p: 65, d: 1, v: 0.8 }, { p: 66, d: 1, v: 0.8 }], melInst(), 90) },
    flat: { name: 'Flat', what: 'A **flat** (♭) lowers a note by a half step: the very next key down on a piano.', when: 'Used when the music needs a note from outside the key, or in the key signature.', adv: '', hear: () => seq([{ p: 71, d: 1, v: 0.8 }, { p: 70, d: 1, v: 0.8 }], melInst(), 90) },
    cresc: { name: 'Crescendo', what: 'The opening wedge (<) is a **crescendo**: get gradually louder.', when: 'Used to build excitement toward a big moment.', adv: 'It can also be written as the word cresc.', hear: () => { const ph = phrase(4, 6, 0, true); const k = ph.length; seq(ph.map((x, i) => Object.assign({}, x, { v: 0.3 + 0.72 * i / Math.max(1, k - 1) })), melInst()); } },
    decresc: { name: 'Decrescendo', what: 'The closing wedge (>) is a **decrescendo** (also called diminuendo): get gradually softer.', when: 'Used to calm things down or fade toward an ending.', adv: 'It can also be written as decresc. or dim.', hear: () => { const ph = phrase(6, 8, 0, true); const k = ph.length; seq(ph.map((x, i) => Object.assign({}, x, { v: 1.02 - 0.72 * i / Math.max(1, k - 1) })), melInst()); } }
  };
  const DYN_T = { pp: ['pianissimo', 'very soft'], p: ['piano', 'soft'], mp: ['mezzo-piano', 'medium soft'], mf: ['mezzo-forte', 'medium loud'], f: ['forte', 'loud'], ff: ['fortissimo', 'very loud'] };
  function dynTerm(v) {
    const [it, en] = DYN_T[v];
    return { name: `${v} = ${it}`, what: `**${it}** (written **${v}**) means play ${en}. Musicians use Italian words for loudness, called **dynamics**.`, when: 'Dynamics give music shape and feeling: soft parts make the loud parts feel bigger.', adv: 'From softest to loudest: pp, p, mp, mf, f, ff.', hear: () => { const ph = phrase(0, 2, 0, true), lv = DYN[v], other = v.includes('f') && v !== 'mf' ? 'p' : 'f'; seq(ph.map(x => Object.assign({}, x, { v: lv })).concat(gap(1), ph.map(x => Object.assign({}, x, { v: DYN[other] }))), melInst()); setSay('info', `First **${it}** (${en}), then **${DYN_T[other][0]}** for comparison.`); } };
  }
  function lenTerm(d, rest) {
    const nm = rest ? REST_NAME[d] : LEN_NAME[d], beats = d === 1 ? '1 beat' : d + ' beats';
    const what = rest ? `A **${nm}** is a silence that lasts ${beats}. Rests are just as important as notes: they let the music breathe.`
      : ({ 4: 'A **whole note** is an open oval with no stem. It lasts 4 beats.', 3: 'A **dotted half note** is a half note with a dot. The dot adds half its value: 2 + 1 = 3 beats.', 2: 'A **half note** is an open oval with a stem. It lasts 2 beats.', 1.5: 'A **dotted quarter note** lasts 1½ beats: the dot adds half a beat.', 1: 'A **quarter note** is a filled-in oval with a stem. It lasts 1 beat.', 0.5: 'An **eighth note** has a flag on its stem. It lasts half a beat, so two fit in one beat.' })[d];
    return { name: nm[0].toUpperCase() + nm.slice(1), what, when: rest ? 'Used for a breath, a pause before a big moment, or to make rhythms more interesting.' : 'Longer notes feel calm and strong; shorter notes feel busy and quick.', adv: 'Every measure must add up to the top number of the time signature.', hear: () => { const bpm = LN.L.bpm, p = 72; const cnt = { 4: 1, 3: 1, 2: 2, 1.5: 2, 1: 4, 0.5: 8 }[d]; let notes = []; for (let i = 0; i < cnt; i++) notes.push(rest ? { p: null, d } : { p, d, v: 0.8 }); if (d === 1.5) notes = [{ p, d: 1.5, v: 0.8 }, { p: 74, d: 0.5, v: 0.8 }, { p, d: 1.5, v: 0.8 }, { p: 74, d: 0.5, v: 0.8 }]; if (d === 3) notes.push({ p: 74, d: 1, v: 0.8 }); if (rest) notes = [{ p, d: 1, v: 0.8 }, { p: null, d }, { p, d: 1, v: 0.8 }]; LN.stop(); const spb = 60000 / bpm; let tot = notes.reduce((a, x) => a + x.d, 0); for (let i = 0; i < Math.ceil(tot); i++) LN.timers.push(setTimeout(() => A().click(i === 0), i * spb)); A().previewSequence(notes, melInst(), bpm); } };
  }
  function termFor(k) {
    if (k.startsWith('dyn:')) return dynTerm(k.slice(4));
    if (k.startsWith('chord:')) { const c = k.slice(6), t = T.chord; return { name: 'Chord: ' + c, what: t.what(c), when: t.when, adv: t.adv, hear: () => t.hear(c) }; }
    if (k.startsWith('len:')) return lenTerm(+k.slice(4), false);
    if (k.startsWith('rest:')) return lenTerm(+k.slice(5), true);
    return T[k];
  }

  // ---------- Mr. Paul's bar and the card under the music ----------
  function setSay(type, html, acts) { LN.say = { type, html, acts: acts || [] }; }
  function sayHtml() {
    const s = LN.say; if (!s) return '';
    return `<div class="lnsay ${s.type}"><span class="lnface">🧑‍🏫</span><div class="lnsaytxt"><b>Mr. Paul:</b> ${s.html}</div>${s.acts.length ? `<div class="row" style="gap:6px">${s.acts.map((a, i) => `<button class="btn sm ${i === 0 ? 'primary' : ''}" onclick="MS.learn.act(${i})">${esc(a[0])}</button>`).join('')}</div>` : ''}</div>`;
  }
  LN.act = i => { const a = LN.say && LN.say.acts[i]; if (a) a[1](); };
  LN.term = function (k) { const t = termFor(k); if (!t) return; LN.card = { k }; LN.sel = null; paint(); };
  LN.hear = function () { const c = LN.card; if (!c) return; const t = termFor(c.k); if (t && t.hear) t.hear(); };
  const val = (x, L) => typeof x === 'function' ? x(L) : x;
  function cardHtml() {
    const L = LN.L;
    if (LN.rw) return rwHtml();
    if (LN.sel) return editHtml();
    if (!LN.card) return `<div class="lncard empty"><b>Tap anything on the music</b> (a clef, a note, a dynamic like <i>p</i>, a dot, a wedge, a chord letter) and Mr. Paul explains it here, with a ▶ Hear it button. Tap a note to change it.</div>`;
    const t = termFor(LN.card.k); if (!t) return '';
    return `<div class="lncard"><div class="row" style="justify-content:space-between;gap:8px"><h3 style="margin:0">${esc(t.name)}</h3><div class="row" style="gap:6px">${t.hear ? '<button class="btn sm primary" onclick="MS.learn.hear()">▶ Hear it</button>' : ''}<button class="btn sm ghost" onclick="MS.learn.closeCard()">✕ Close</button></div></div>
      <p><b>What it is:</b> ${fmt(val(t.what, L))}</p><p><b>When composers use it:</b> ${fmt(val(t.when, L))}</p>${S.level !== 'Basic' && t.adv ? `<p class="small muted"><b>${S.level === 'Advanced' ? 'Going deeper' : 'One more thing'}:</b> ${fmt(t.adv)}</p>` : ''}</div>`;
  }
  LN.closeCard = () => { LN.card = null; LN.sel = null; paint(); };

  // ---------- editing a note ----------
  const noteAt = sel => LN.L.staffs[sel.s].m[sel.m][sel.i];
  LN.pick = function (s, m, i) { LN.sel = { s, m, i }; LN.card = null; const x = noteAt(LN.sel); paint(); if (x && x.p != null) A().preview(x.p, LN.L.staffs[s].inst, { dur: 0.45 }); };
  function editHtml() {
    const L = LN.L, sel = LN.sel, st = L.staffs[sel.s], x = st.m[sel.m] && st.m[sel.m][sel.i]; if (!x) return '';
    const isRest = x.p == null, nm = isRest ? REST_NAME[x.d] || 'rest' : `${nameOf(x.p, L.key)} · ${LEN_NAME[x.d] || x.d + ' beats'}`;
    const lens = (L.ts === 3 ? [3, 2, 1.5, 1, 0.5] : DURS).map(d => `<button class="btn sm ${x.d === d ? 'primary' : ''}" onclick="MS.learn.edit('len',${d})" title="${esc(LEN_NAME[d])}">${G().icon(d, x.d === d ? '#1a1405' : '#f3efe6', isRest)}<span>${esc((isRest ? REST_NAME[d] : LEN_NAME[d]).replace(/ (note|rest)$/, ''))}</span></button>`).join('');
    const lt = isRest ? lenTerm(x.d, true) : lenTerm(x.d, false);
    return `<div class="lncard edit"><div class="row" style="justify-content:space-between;gap:8px"><h3 style="margin:0">${esc(st.name)}, measure ${sel.m + 1}: ${esc(nm)}</h3><button class="btn sm ghost" onclick="MS.learn.closeCard()">✕ Close</button></div>
      <p class="small" style="margin:6px 0">${fmt(lt.what)} <a href="#" onclick="MS.learn.term('${isRest ? 'rest' : 'len'}:${x.d}');return false" style="color:var(--teal)">More</a></p>
      <div class="lntools">${isRest ? '' : `<button class="btn" onclick="MS.learn.edit('up')">▲ Higher</button><button class="btn" onclick="MS.learn.edit('down')">▼ Lower</button>`}
        <button class="btn" onclick="MS.learn.edit('${isRest ? 'note' : 'rest'}')">${isRest ? '🎵 Make it a note' : '🤫 Make it a rest'}</button>
        <button class="btn" onclick="MS.learn.edit('add')">＋ Add a note after</button><button class="btn" onclick="MS.learn.edit('del')">🗑 Remove</button>
        ${isRest ? '' : `<button class="btn ${x.art === 'stac' ? 'primary' : ''}" onclick="MS.learn.edit('stac')">• Staccato</button><button class="btn ${x.art === 'acc' ? 'primary' : ''}" onclick="MS.learn.edit('acc')">&gt; Accent</button><button class="btn ${x.tie ? 'primary' : ''}" onclick="MS.learn.edit('tie')">⁀ Tie</button>`}</div>
      <div class="label" style="margin-top:8px">Note length</div><div class="lntools">${lens}</div>
      ${sel.s === 0 ? `<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" onclick="MS.learn.rewrite(${sel.m})">✨ Rewrite this measure</button><span class="tiny muted">Mr. Paul writes 3 choices for measure ${sel.m + 1}</span></div>` : ''}
      ${LN.before ? `<div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" onclick="MS.learn.ba('before')">▶ Before</button><button class="btn sm" onclick="MS.learn.ba('after')">▶ After</button><span class="tiny muted">Hear your last change</span></div>` : ''}
      <div class="tiny muted" style="margin-top:6px">Tip: the ▲ ▼ arrow keys move the note up and down.</div></div>`;
  }
  LN.edit = function (op, arg) {
    const L = LN.L, sel = LN.sel; if (!sel) return; const st = L.staffs[sel.s], meas = st.m[sel.m], x = meas[sel.i]; if (!x) return;
    const before = clone(L), old = clone(x);
    if (op === 'up' || op === 'down') { if (x.p == null) return; const sp = G().spell(x.p, L.key); let np = G().stepToMidi(sp.step + (op === 'up' ? 1 : -1), L.key); const lo = st.clef === 'bass' ? 36 : 55, hi = st.clef === 'bass' ? 64 : 88; if (np < lo || np > hi) return setSay('info', 'That is as far as this staff goes. Try another note.'); x.p = np; }
    else if (op === 'len') x.d = arg;
    else if (op === 'rest') { x.p = null; x.art = ''; x.tie = false; }
    else if (op === 'note') { const prev = meas.slice(0, sel.i).reverse().find(y => y.p != null) || meas.find(y => y.p != null); x.p = prev ? prev.p : (st.clef === 'bass' ? 48 : 72); }
    else if (op === 'add') { meas.splice(sel.i + 1, 0, n(x.p == null ? (st.clef === 'bass' ? 48 : 72) : x.p, x.d >= 2 ? 1 : x.d)); sel.i++; }
    else if (op === 'del') { if (meas.length === 1) { meas[0] = R(L.ts); } else { meas.splice(sel.i, 1); sel.i = Math.max(0, sel.i - 1); } }
    else if (op === 'stac') x.art = x.art === 'stac' ? '' : 'stac';
    else if (op === 'acc') x.art = x.art === 'acc' ? '' : 'acc';
    else if (op === 'tie') x.tie = !x.tie;
    LN.before = before; LN.beforeAt = { s: sel.s, m: sel.m }; LN.dirty++; LN.savedAs = 0;
    const msg = explain(op, old, noteAt(sel) || old, L);
    LN.log.push(`Measure ${sel.m + 1} (${st.name}): ${msg.replace(/<[^>]+>/g, '')}`); if (LN.log.length > 30) LN.log.shift();
    const prob = check(sel.s, sel.m);
    if (prob) setSay('warn', prob.html, [['Fix it for me', () => fixMeasure(sel.s, sel.m)], ['I\'ll fix it myself', () => { setSay('info', 'Go for it. Change a note length or add a rest until the measure turns back to normal.'); paint(); }]]);
    else { const extra = afterChecks(sel.s, sel.m); setSay('info', msg + (extra ? ' ' + extra : '') + ' Tap <b>▶ Before</b> and <b>▶ After</b> to hear the difference.', [['▶ Before', () => LN.ba('before')], ['▶ After', () => LN.ba('after')]]); }
    if (x && x.p != null && (op === 'up' || op === 'down' || op === 'note')) A().preview(x.p, st.inst, { dur: 0.4 });
    paint();
  };
  LN.ba = function (which) {
    const at = LN.beforeAt; if (!at) return; const src = which === 'before' ? LN.before : LN.L, m0 = Math.max(0, at.m - 1), m1 = Math.min(8, at.m + 2);
    seq(flat(src, src.staffs[at.s], m0, m1), src.staffs[at.s].inst, src.bpm);
  };
  function explain(op, a, b, L) {
    if (op === 'up' || op === 'down') { const d = b.p - a.p, st = Math.abs(d); return `You moved the note ${d > 0 ? 'up' : 'down'} from <b>${nameOf(a.p, L.key)}</b> to <b>${nameOf(b.p, L.key)}</b>. ${st <= 2 ? 'A move to the next note is called a **step**: smooth and singable.' : 'A jump like that is called a **leap**: it grabs attention.'}`.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
    if (op === 'len') return b.d > a.d ? `You made it a <b>${LEN_NAME[b.d] || b.d + ' beats'}</b>, longer than before. Longer notes slow the line down and make it feel calmer.` : `You made it a <b>${LEN_NAME[b.d] || b.d + ' beats'}</b>, shorter than before. Shorter notes make the line busier and quicker.`;
    if (op === 'rest') return 'You turned the note into a <b>rest</b>: a breath of silence. Silence can be just as powerful as sound.';
    if (op === 'note') return 'You turned the rest into a note. Now that spot sings instead of breathing.';
    if (op === 'add') return 'You added a note. More notes in the same space make the rhythm busier.';
    if (op === 'del') return 'You removed a note.';
    if (op === 'stac') return b.art === 'stac' ? 'You made it <b>staccato</b>: short and bouncy.' : 'You took off the staccato, so it is smooth again (<b>legato</b>).';
    if (op === 'acc') return b.art === 'acc' ? 'You added an <b>accent</b>: that note now punches out louder.' : 'You took off the accent.';
    if (op === 'tie') return b.tie ? 'You added a <b>tie</b> to the next note. If it is the same pitch, they now sound as one long note.' : 'You took off the tie.';
    return 'Changed.';
  }
  // ---------- Mr. Paul's checks ----------
  function check(si, m) {
    const L = LN.L, st = L.staffs[si], u = used(st.m[m]), ts = L.ts;
    if (Math.abs(u - ts) < 1e-6) return null;
    const fmtB = b => (b % 1 ? b.toFixed(1) : b) + ' beat' + (b === 1 ? '' : 's');
    return { u, html: u > ts ? `Hold on! <b>Measure ${m + 1}</b> of the ${st.name.toLowerCase()} now has <b>${fmtB(u)}</b>, but ${ts}/4 only fits ${ts}. That's ${fmtB(u - ts)} too many. Make a note shorter or remove one.` : `<b>Measure ${m + 1}</b> of the ${st.name.toLowerCase()} now has <b>${fmtB(u)}</b>, but ${ts}/4 needs ${ts}. Add ${fmtB(ts - u)} with a longer note or a rest.` };
  }
  function fixMeasure(si, m) {
    const L = LN.L, meas = L.staffs[si].m[m], ts = L.ts; let u = used(meas);
    if (u > ts) { let keep = [], acc = 0; for (const x of meas) { if (acc >= ts - 1e-6) break; const room = ts - acc; if (x.d <= room + 1e-6) { keep.push(x); acc += x.d; } else { const d = DURS.find(y => y <= room + 1e-6); if (d) { x.d = d; keep.push(x); acc += d; } break; } } L.staffs[si].m[m] = keep; meas.length = 0; keep.forEach(k => meas.push(k)); u = acc; }
    let left = ts - used(L.staffs[si].m[m]); DURS.forEach(d => { while (left >= d - 1e-6 && !(d === 4 && ts === 3)) { L.staffs[si].m[m].push(R(d)); left -= d; } });
    LN.sel = null; setSay('info', `Fixed. <b>Measure ${m + 1}</b> has exactly ${ts} beats again. Mr. Paul trimmed the extra or filled the gap with a rest. Tap <b>▶ Play</b> to hear it.`); paint();
  }
  function afterChecks(si, m) {
    const L = LN.L, st = L.staffs[si];
    if (si === 0 && m === 7) { const last = st.m[7].filter(x => x.p != null).pop(); const home = { 'C major': 0, 'G major': 7, 'F major': 5, 'D major': 2 }[L.key]; if (last && last.p % 12 !== home) return `<br>💡 The tune now ends on <b>${nameOf(last.p, L.key)}</b>, not the home note (${L.key.split(' ')[0]}). Hear how it sounds unfinished? Ending on the home note sounds like "the end."`; }
    const ps = st.m[m].filter(x => x.p != null).map(x => x.p); for (let i = 1; i < ps.length; i++) if (Math.abs(ps[i] - ps[i - 1]) > 12) return '<br>💡 That is a leap of more than an octave. It can sound exciting, but it is hard to sing.';
    return '';
  }
  const badMeasures = () => { const L = LN.L, out = {}; L.staffs.forEach((st, si) => st.m.forEach((m, mi) => { if (Math.abs(used(m) - L.ts) > 1e-6) out[si + ',' + mi] = 1; })); return out; };

  // ---------- drawing the music ----------
  function glyph(name, x, y, c, sc) { return G().glyph(name, x, y, c, sc); }
  const baseOf = d => [4, 2, 1, 0.5, 0.25].find(b => b <= d + 1e-6) || 0.25;
  function noteSvg(d, x, y, y0, step, mid, bottom, c, lc) {
    let s = ''; const lo = bottom, hi = bottom + 8;
    for (let st = lo - 2; st >= step; st -= 2) { const ly = y0 + 4 * SP - (st - bottom) * SP / 2; s += `<line x1="${x - 9}" x2="${x + 9}" y1="${ly}" y2="${ly}" stroke="${lc}" stroke-width="1.2"/>`; }
    for (let st = hi + 2; st <= step; st += 2) { const ly = y0 + 4 * SP - (st - bottom) * SP / 2; s += `<line x1="${x - 9}" x2="${x + 9}" y1="${ly}" y2="${ly}" stroke="${lc}" stroke-width="1.2"/>`; }
    const base = baseOf(d), dotted = Math.abs(d - base * 1.5) < 1e-6, hw = 295 * SP / 250, hx = x - hw / 2;
    s += glyph(base === 4 ? 'noteheadWhole' : base === 2 ? 'noteheadHalf' : 'noteheadBlack', hx, y, c);
    let up = step < mid;
    if (base < 4) { const sx = up ? hx + hw - 0.6 : hx + 0.6, sy2 = up ? y - 3.5 * SP : y + 3.5 * SP; s += `<line x1="${sx}" x2="${sx}" y1="${y}" y2="${sy2}" stroke="${c}" stroke-width="1.3"/>`; if (base <= 0.5) s += glyph(up ? 'flag8thUp' : 'flag8thDown', sx - 0.6, sy2, c); }
    if (dotted) s += `<circle cx="${hx + hw + 8}" cy="${(step % 2 === 0) ? y - SP / 2 : y}" r="2.2" fill="${c}"/>`;
    return s;
  }
  function restSvg(d, x, y0, c) {
    const base = baseOf(d), name = base === 4 ? 'restWhole' : base === 2 ? 'restHalf' : base === 1 ? 'restQuarter' : 'rest8th';
    const y = base === 4 ? y0 + SP : y0 + 2 * SP, w = GL()[name].w * SP / 250;
    let s = glyph(name, x - w / 2, y, c);
    if (Math.abs(d - base * 1.5) < 1e-6) s += `<circle cx="${x + w / 2 + 4}" cy="${y0 + 1.5 * SP}" r="1.8" fill="${c}"/>`;
    return s;
  }
  function dynSvg(v, x, y, c) {
    const parts = { pp: ['dynamicPiano', 'dynamicPiano'], p: ['dynamicPiano'], mp: ['dynamicMezzo', 'dynamicPiano'], mf: ['dynamicMezzo', 'dynamicForte'], f: ['dynamicForte'], ff: ['dynamicForte', 'dynamicForte'] }[v];
    let s = '', xx = x; parts.forEach(g => { s += glyph(g, xx, y, c, 1.25); xx += (GL()[g].w * SP / 250) * 1.25 + 1; }); return { s, w: xx - x };
  }
  const hit = (k, x, y, w, h, title) => `<rect class="lnhit" data-k="${esc(k)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="5"><title>${esc(title || '')}</title></rect>`;
  function draw(width) {
    const L = LN.L, ts = L.ts, ink = '#141414', line = '#2a2a2a', paper = '#fbfaf6';
    const ksN = Math.abs(KEYSIG[L.key] || 0), headFirst = Math.max(116, 14 + 34 + ksN * 11 + 30), headRest = Math.max(116, 14 + 34 + ksN * 11 + 6);
    const mpl = width >= 700 ? 4 : width >= 480 ? 2 : 1, lines = 8 / mpl, sysH = 390, H = lines * sysH + 10;
    const bad = badMeasures(), out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${H}" width="100%" height="${H}" style="display:block;background:${paper};border-radius:10px;touch-action:manipulation" role="img" aria-label="Music: ${esc(L.title)}">`];
    out.push(`<rect id="lnPh" x="0" y="0" width="0" height="0" fill="rgba(242,179,61,.22)" style="display:none"/>`);
    const heads = L.staffs.map(() => []), cols = []; LN._X = {};
    for (let Ln = 0; Ln < lines; Ln++) {
      const top = Ln * sysH, ys = [top + 78, top + 78 + 40 + 80, top + 78 + 40 + 80 + 40 + 76], x0 = 8, head = Ln === 0 ? headFirst : headRest, xh = x0 + head, x1 = width - 10;
      // busy measures get more room: width follows how many (and how short) the notes are, across all staffs
      const wts = []; for (let b = 0; b < mpl; b++) { const m = Ln * mpl + b; wts.push(Math.max(70, ...L.staffs.map(st => (st.m[m] || []).reduce((q, x) => q + 14 + 26 * Math.pow(x.d, 0.6), 0)))); }
      const wsum = wts.reduce((q, w) => q + w, 0) || 1, mws = wts.map(w => (x1 - xh) * (0.35 / mpl + 0.65 * w / wsum)), mxs = mws.map((w, i) => xh + mws.slice(0, i).reduce((q, v) => q + v, 0));
      // system bracket
      out.push(`<line x1="${x0}" x2="${x0}" y1="${ys[0]}" y2="${ys[2] + 4 * SP}" stroke="${line}" stroke-width="2"/>`);
      L.staffs.forEach((st, si) => {
        const y0 = ys[si], clef = st.clef, bottom = BOTTOM[clef];
        for (let i = 0; i < 5; i++) out.push(`<line x1="${x0}" x2="${x1}" y1="${y0 + i * SP}" y2="${y0 + i * SP}" stroke="${line}" stroke-width="1"/>`);
        out.push(`<text x="${x0 + 2}" y="${y0 - (si === 0 ? 70 : 42)}" fill="#555" style="font:700 11px Inter,system-ui,sans-serif">${esc(st.name)} · ${esc(st.inst)}</text>`);
        out.push(clef === 'treble' ? glyph('gClef', x0 + 4, y0 + 3 * SP, ink) : glyph('fClef', x0 + 4, y0 + SP, ink));
        out.push(hit(clef, x0 + 2, y0 - 14, 30, 4 * SP + 28, clef === 'treble' ? 'Treble clef' : 'Bass clef'));
        const steps = (KEYSIG[L.key] || 0) > 0 ? SHARP_STEPS[clef] : FLAT_STEPS[clef];
        for (let i = 0; i < ksN; i++) { const y = y0 + 4 * SP - (steps[i] - bottom) * SP / 2; out.push(glyph((KEYSIG[L.key] || 0) > 0 ? 'accidentalSharp' : 'accidentalFlat', x0 + 38 + i * 11, y, ink)); }
        if (ksN) out.push(hit('keysig', x0 + 34, y0 - 10, ksN * 11 + 8, 4 * SP + 20, 'Key signature'));
        if (Ln === 0) { const tx = x0 + 42 + ksN * 11 + (ksN ? 4 : 0); out.push(glyph('timeSig' + ts, tx, y0 + SP, ink), glyph('timeSig4', tx, y0 + 3 * SP, ink)); out.push(hit('timesig', tx - 4, y0 - 4, 26, 4 * SP + 8, 'Time signature')); }
        for (let b = 0; b < mpl; b++) {
          const m = Ln * mpl + b, mx = mxs[b], mw = mws[b], notes = st.m[m] || [], u = used(notes), tot = Math.max(ts, u);
          if (bad[si + ',' + m]) out.push(`<rect x="${mx + 2}" y="${y0 - 14}" width="${mw - 4}" height="${4 * SP + 28}" rx="6" fill="rgba(220,53,40,.16)" stroke="#d6453a" stroke-width="1.5"/>`);
          out.push(`<rect class="lnmeas" data-k="measure" x="${mx}" y="${y0 - 6}" width="${mw}" height="${4 * SP + 12}" fill="transparent"/>`);
          const isFinal = m === 7, endRep = L.marks.repeatA && m === 3, xr = mx + mw;
          if (isFinal) out.push(`<line x1="${xr - 6}" x2="${xr - 6}" y1="${y0}" y2="${y0 + 4 * SP}" stroke="${line}" stroke-width="1.2"/><rect x="${xr - 3.5}" y="${y0}" width="3.5" height="${4 * SP}" fill="${ink}"/>`, hit('final', xr - 10, y0 - 4, 12, 4 * SP + 8, 'Final bar line'));
          else if (endRep) out.push(`<circle cx="${xr - 13}" cy="${y0 + 1.5 * SP}" r="2.3" fill="${ink}"/><circle cx="${xr - 13}" cy="${y0 + 2.5 * SP}" r="2.3" fill="${ink}"/><line x1="${xr - 7}" x2="${xr - 7}" y1="${y0}" y2="${y0 + 4 * SP}" stroke="${line}" stroke-width="1.2"/><rect x="${xr - 4}" y="${y0}" width="4" height="${4 * SP}" fill="${ink}"/>`, hit('repeat', xr - 18, y0 - 4, 20, 4 * SP + 8, 'Repeat sign'));
          else out.push(`<line x1="${xr}" x2="${xr}" y1="${y0}" y2="${y0 + 4 * SP}" stroke="${line}" stroke-width="1.2"/>`);
          if (L.marks.repeatA && m === 0) out.push(`<rect x="${mx + 1}" y="${y0}" width="4" height="${4 * SP}" fill="${ink}"/><line x1="${mx + 8}" x2="${mx + 8}" y1="${y0}" y2="${y0 + 4 * SP}" stroke="${line}" stroke-width="1.2"/><circle cx="${mx + 14}" cy="${y0 + 1.5 * SP}" r="2.3" fill="${ink}"/><circle cx="${mx + 14}" cy="${y0 + 2.5 * SP}" r="2.3" fill="${ink}"/>`, hit('repeat', mx - 1, y0 - 4, 19, 4 * SP + 8, 'Repeat sign'));
          // notes
          const padL = (L.marks.repeatA && m === 0) ? 26 : 16, avail = mw - padL - 18;
          // printed-music spacing: longer notes get more room, short notes never collide
          const ons = []; { let b0 = 0, acc = 0; notes.forEach(x => { ons.push({ b: b0, d: x.d, w: 14 + 26 * Math.pow(x.d, 0.6) }); b0 += x.d; }); const W = ons.reduce((q, o) => q + o.w, 0) || 1; ons.forEach(o => { o.x = mx + padL + acc / W * avail; acc += o.w; o.x2 = mx + padL + acc / W * avail; }); }
          const X = bt => { if (!ons.length) return mx + padL + (bt / ts) * avail; const o = ons.find(q => bt >= q.b - 1e-6 && bt < q.b + q.d - 1e-6); if (o) return o.x + (bt - o.b) / o.d * (o.x2 - o.x); return bt <= 0 ? ons[0].x : ons[ons.length - 1].x2 - 8; };
          let bt = 0; const accState = {}, ka = G().keyAcc(L.key), mid = bottom + 4;
          notes.forEach((x, i) => {
            const px = X(bt), selNow = LN.sel && LN.sel.s === si && LN.sel.m === m && LN.sel.i === i;
            if (selNow) out.push(`<rect x="${px - 11}" y="${y0 - 26}" width="24" height="${4 * SP + 52}" rx="6" fill="rgba(242,179,61,.38)"/>`);
            if (x.p == null) { out.push(restSvg(x.d, px, y0, ink)); heads[si].push({ m, i, x: px, y: y0 + 2 * SP, L: Ln, rest: true }); out.push(`<rect class="lnhit" data-n="${si},${m},${i}" x="${px - 10}" y="${y0 - 2}" width="20" height="${4 * SP + 4}" rx="5"><title>${esc(REST_NAME[x.d] || 'rest')}</title></rect>`); }
            else {
              const sp = G().spell(x.p, L.key), y = y0 + 4 * SP - (sp.step - bottom) * SP / 2, kk = sp.letter + Math.floor(sp.step / 7);
              const expect = accState[kk] != null ? accState[kk] : (ka[sp.letter] || 0);
              if (sp.acc !== expect) { const gn = sp.acc > 0 ? 'accidentalSharp' : sp.acc < 0 ? 'accidentalFlat' : 'accidentalNatural'; out.push(glyph(gn, px - 18, y, ink)); out.push(hit(sp.acc > 0 ? 'sharp' : sp.acc < 0 ? 'flat' : 'natural', px - 22, y - 14, 12, 26, sp.acc > 0 ? 'Sharp' : sp.acc < 0 ? 'Flat' : 'Natural sign')); accState[kk] = sp.acc; }
              out.push(noteSvg(x.d, px, y, y0, sp.step, mid, bottom, ink, line));
              out.push(`<rect class="lnhit" data-n="${si},${m},${i}" x="${px - 10}" y="${y - 10}" width="20" height="20" rx="5"><title>${esc(nameOf(x.p, L.key) + ' ' + (LEN_NAME[x.d] || ''))}</title></rect>`);
              const up = sp.step < mid, below = up; // articulation goes on the notehead side, away from the stem
              if (x.art === 'stac') { const ay = below ? y + 11 : y - 11; out.push(`<circle cx="${px}" cy="${ay}" r="2.4" fill="${ink}"/>`, hit('stac', px - 8, ay - 8, 16, 16, 'Staccato')); }
              if (x.art === 'acc') { const ay = below ? Math.max(y + 14, y0 + 4 * SP + 8) : Math.min(y - 14, y0 - 8); out.push(`<path d="M${px - 6} ${ay - 4} L${px + 6} ${ay} L${px - 6} ${ay + 4}" fill="none" stroke="${ink}" stroke-width="1.6"/>`, hit('acc', px - 10, ay - 9, 20, 18, 'Accent')); }
              heads[si].push({ m, i, x: px, y, L: Ln, p: x.p, tie: x.tie, up });
            }
            bt += x.d;
          });
          if (si === 0) cols[m] = { x: mx, y: ys[0] - 30, w: mw, h: ys[2] + 4 * SP + 24 - (ys[0] - 30) };
          // chord symbols and bar numbers above the melody
          if (si === 0) {
            if (L.chords[m]) { const c = L.chords[m].replace('b', '♭'); out.push(`<text x="${mx + padL - 6}" y="${y0 - 28}" fill="${ink}" style="font:700 15px Inter,system-ui,sans-serif">${esc(c)}</text>`, hit('chord:' + L.chords[m], mx + padL - 9, y0 - 44, c.length * 10 + 12, 22, 'Chord ' + c)); }
            if (S.level !== 'Basic' && b === 0) out.push(`<text x="${mx + 2}" y="${y0 - 8}" fill="#777" style="font:600 10px Inter,system-ui,sans-serif">${m + 1}</text>`);
          }
          // remember x per beat for marks
          (LN._X = LN._X || {})[si + ',' + m] = { X, y0, L: Ln, mx, mw };
        }
      });
    }
    // ties
    heads.forEach(list => list.forEach((h, k) => { if (!h.tie) return; const nx = list[k + 1]; if (!nx || nx.rest || nx.p !== h.p || nx.L !== h.L) return; const dy = h.up ? 9 : -9; out.push(`<path d="M${h.x + 5} ${h.y + dy} Q ${(h.x + nx.x) / 2} ${h.y + dy * 1.9} ${nx.x - 5} ${h.y + dy}" fill="none" stroke="${ink}" stroke-width="1.6"/>`, hit('tie', (h.x + nx.x) / 2 - 14, h.y + dy - 8, 28, 18, 'Tie')); }));
    // marks on the melody staff
    const X = (m, b) => { const r = LN._X['0,' + m]; return r ? { x: r.X(Math.min(b, L.ts)), y0: r.y0, L: r.L, end: r.mx + r.mw } : null; };
    const first = X(0, 0);
    if (first) { const tw = `${L.tempoWord} · ${Math.round(L.bpm)} BPM`; out.push(`<text x="${first.x - 6}" y="${first.y0 - 52}" fill="${ink}" style="font:700 15px Georgia,serif">${esc(tw)}</text>`, hit('tempo', first.x - 9, first.y0 - 68, tw.length * 8.2, 22, 'Tempo')); }
    if (L.marks.rit != null) { const r = X(L.marks.rit, 0); if (r) { out.push(`<text x="${r.x - 4}" y="${r.y0 - 50}" fill="${ink}" style="font:italic 700 14px Georgia,serif">rit.</text><line x1="${r.x + 22}" x2="${r.end - 6}" y1="${r.y0 - 54}" y2="${r.y0 - 54}" stroke="${ink}" stroke-dasharray="4 4"/>`, hit('rit', r.x - 6, r.y0 - 66, 34, 22, 'Ritardando')); } }
    (L.marks.dyn || []).forEach(d => { const p = X(d.m, d.b); if (!p) return; const y = p.y0 + 4 * SP + 34, g = dynSvg(d.v, p.x - 6, y, ink); out.push(g.s, hit('dyn:' + d.v, p.x - 9, y - 18, g.w + 8, 24, DYN_T[d.v][0])); });
    (L.marks.hair || []).forEach(h => {
      const a = X(h.m, h.b), z = X(h.tm, h.tb); if (!a || !z) return; const y = a.y0 + 4 * SP + 22;
      const seg = (xa, xb, yy) => { const lx = xa + 4, rx = xb - 4; if (rx - lx < 12) return; const open = h.t === 'cresc'; out.push(open ? `<path d="M${rx} ${yy - 6} L${lx} ${yy} L${rx} ${yy + 6}" fill="none" stroke="${ink}" stroke-width="1.4"/>` : `<path d="M${lx} ${yy - 6} L${rx} ${yy} L${lx} ${yy + 6}" fill="none" stroke="${ink}" stroke-width="1.4"/>`, hit(h.t, lx, yy - 10, rx - lx, 20, h.t === 'cresc' ? 'Crescendo' : 'Decrescendo')); };
      if (a.L === z.L) seg(a.x + 22, z.x, y); else { seg(a.x + 22, a.end, y); const zr = LN._X['0,' + h.tm]; seg(zr.mx + 10, z.x, zr.y0 + 4 * SP + 22); }
    });
    if (L.marks.fermata) { const last = heads[0].filter(h => h.m === 7 && !h.rest).pop(); if (last) { const r = LN._X['0,7'], fy = Math.min(L.chords[7] ? r.y0 - 50 : r.y0 - 14, last.y - 20); out.push(`<path d="M${last.x - 11} ${fy} A 11 9 0 0 1 ${last.x + 11} ${fy}" fill="none" stroke="${ink}" stroke-width="2"/><circle cx="${last.x}" cy="${fy - 3}" r="2.2" fill="${ink}"/>`, hit('fermata', last.x - 14, fy - 14, 28, 18, 'Fermata')); } }
    out.push('</svg>');
    LN.cols = cols;
    return out.join('');
  }

  // ---------- instruments, styles, tempo ----------
  const INST_LIST = () => Object.keys(A().INST);
  LN.inst = function (si, v) { LN.L.staffs[si].inst = v; LN.dirty++; LN.savedAs = 0; LN.log.push(`${LN.L.staffs[si].name} instrument → ${v}`); A().preview(si === 2 ? 48 : 67, v, { dur: 0.6 }); setSay('info', `The ${LN.L.staffs[si].name.toLowerCase()} is now played by <b>${esc(v)}</b>. Tap <b>▶ Solo</b> to hear it alone, then <b>▶ Whole song</b> to hear how it fits.`); paint(); };
  LN.solo = id => LN.play({ only: id });
  LN.style = function (name) {
    const L = LN.L; LN.styleBefore = clone(L); LN.dirty++; LN.savedAs = 0;
    if (name === 'Original') { const o = LN.orig; L.staffs.forEach((st, i) => { st.inst = o.staffs[i].inst; if (st.role === 'bass') st.m = clone(o.staffs[i].m); }); L.cfg = null; L.style = null; L.bpm = o.bpm; L.tempoWord = o.tempoWord; setSay('info', 'Back to Mr. Paul\'s original arrangement.'); paint(); LN.play({ onlyA: true }); return; }
    const s = build(L, { noHold: true }); MS.applyStyle(s, LSTYLES[name], null);
    L.cfg = { drums: clone(s.drums), chordPart: clone(s.chordPart), perc: clone(s.perc), layers: clone(s.layers || []) };
    L.bpm = s.tempo; L.tempoWord = wordFor(s.tempo)[0]; L.style = name;
    s.parts.forEach(p => { const st = L.staffs.find(x => x.role === p.role); if (st) st.inst = p.inst; });
    const bp = s.parts.find(p => p.role === 'bass'), secs = s.sections;
    if (bp) { const all = []; secs.forEach(sc => (bp.notes[sc.id] || []).forEach(x => all.push(x))); const ms = []; let cur = [], acc = 0; all.forEach(x => { cur.push(n(x.p, x.d)); acc += x.d; if (acc >= L.ts - 1e-6) { ms.push(cur); cur = []; acc = 0; } }); if (ms.length >= 8) L.staffs.find(x => x.role === 'bass').m = ms.slice(0, 8); }
    LN.log.push('Style → ' + name);
    setSay('info', `Now it's <b>${esc(name)}</b>. The melody stays the same; the accompaniment, instruments and tempo change to fit the style. ${fmt(STYLE_INFO[name])}`, [['▶ Before', () => LN.play({ L: LN.styleBefore, onlyA: true })], ['▶ After', () => LN.play({ onlyA: true })]]);
    paint(); LN.play({ onlyA: true });
  };
  LN.tempo = function (v, done) {
    const L = LN.L; L.bpm = +v; const w = wordFor(L.bpm)[0], changed = w !== L.tempoWord; L.tempoWord = w;
    const lab = document.getElementById('lnTempoLbl'); if (lab) lab.innerHTML = `<b>${esc(w)}</b> · ${Math.round(L.bpm)} BPM`;
    if (done) { LN.dirty++; LN.savedAs = 0; LN.log.push(`Tempo → ${w} (${Math.round(L.bpm)} BPM)`); setSay('info', `Tempo: <b>${esc(w)}</b>, ${Math.round(L.bpm)} beats per minute. ${({ Largo: 'Very slow and broad, like a lullaby.', Adagio: 'Slow and calm.', Andante: 'A walking pace.', Moderato: 'A comfortable medium speed.', Allegro: 'Fast and cheerful.', Presto: 'Very fast, like a chase!' })[w]} Same notes, new feeling. Press <b>▶ Play</b>.`); paint(); }
  };

  // ---------- compose, tips, ask ----------
  LN.compose = async function () {
    if (LN.busy) return;
    if (LN.versions.length && !(await MS.ask('Compose a new tune?', 'Your saved versions of this tune will be cleared. Use one in the Control Room first if you want to keep it.', [['Yes, new tune', true, 'primary'], ['Cancel', null, '']]))) return;
    LN.busy = true; LN.stop(); setSay('info', `<span class="lnhg"></span> Mr. Paul is composing a <b>${esc(LN.mood.toLowerCase())}</b> tune in ${LN.tsPick}/4. About 15 to 30 seconds…`); paint();
    try {
      const j = await MS.api({ part: 'compose', mood: LN.mood, level: S.level, ts: LN.tsPick });
      LN.L = fromComposed(j); LN.orig = clone(LN.L); LN.versions = []; LN.sel = null; LN.card = null; LN.before = null; LN.tips = []; LN.log = []; LN.dirty = 0; LN.savedAs = 0; LN.rw = null;
      const bad = Object.keys(badMeasures());
      setSay(bad.length ? 'warn' : 'info', `Here's <b>"${esc(LN.L.title)}"</b>. ${esc(LN.L.explain || '')} ${bad.length ? `<br>Oops: I put the wrong number of beats in ${bad.length} measure${bad.length > 1 ? 's' : ''} (shown in red). Can you fix ${bad.length > 1 ? 'them' : 'it'}? Tap a note in the red measure and change its length, or tap <b>Fix them for me</b>.` : 'Press <b>▶ Play</b>, then tap any symbol to learn it.'}`, bad.length ? [['Fix them for me', () => { bad.forEach(k => { const [s, m] = k.split(',').map(Number); fixMeasure(s, m); }); }]] : []);
    } catch (e) { setSay('warn', esc(e.message || 'Mr. Paul could not compose right now.') + ' You can keep exploring this tune.'); }
    LN.busy = false; paint();
  };
  LN.starter = function () { LN.stop(); LN.L = starter(); LN.orig = clone(LN.L); LN.versions = []; LN.sel = null; LN.card = null; LN.before = null; LN.log = []; LN.dirty = 0; LN.savedAs = 0; LN.rw = null; LN.tips = []; setSay('info', `Back to my starter tune, <b>"${esc(LN.L.title)}"</b>.`); paint(); };
  LN.clearEdits = async function () {
    if (LN.dirty) {
      const v = await MS.ask('Clear your edits?', 'This puts the tune back the way Mr. Paul wrote it. Your saved versions are not touched. Save your changes as a version first?', [['Save them, then clear', 'save', 'primary'], ['Clear without saving', 'clear', 'danger'], ['Cancel', null, '']]);
      if (!v) return; if (v === 'save') LN.save(true);
    }
    LN.stop(); LN.L = clone(LN.orig); LN.sel = null; LN.card = null; LN.before = null; LN.rw = null; LN.dirty = 0; LN.savedAs = 0;
    setSay('info', 'Your edits are cleared. The tune is back the way Mr. Paul wrote it, so you can experiment again. Your saved versions are still below.'); paint();
  };
  LN.hearOrig = () => LN.play({ L: LN.orig });
  function summaryOf(L) {
    return { title: L.title, key: L.key, ts: L.ts + '/4', tempo: L.tempoWord + ' ' + Math.round(L.bpm) + ' BPM', style: L.style || 'Mr. Paul\'s original', chords: L.chords.join(' | '),
      instruments: L.staffs.map(s => s.name + ': ' + s.inst).join(', '),
      staffs: L.staffs.map(st => ({ staff: st.id, name: st.name, measures: st.m.map((m, i) => 'm' + (i + 1) + ': ' + m.map((x, k) => (k + 1) + '.' + (x.p == null ? 'rest' : nameOf(x.p, L.key)) + '(' + x.d + (x.art ? ',' + x.art : '') + (x.tie ? ',tie' : '') + ')').join(' ')).join(' / ') })),
      marks: { dynamics: (L.marks.dyn || []).map(d => 'm' + (d.m + 1) + ':' + d.v).join(' '), hairpins: (L.marks.hair || []).map(h => h.t + ' m' + (h.m + 1) + '-m' + (h.tm + 1)).join(' '), rit: 'm' + ((L.marks.rit || 6) + 1) },
      wrongMeasures: Object.keys(badMeasures()) };
  }
  LN.ideas = async function () {
    LN.tips = [{ loading: true }]; paint();
    try { const j = await MS.api({ part: 'learnTips', level: S.level, song: summaryOf(LN.L) }); LN.tips = j.ideas || []; } catch (e) { LN.tips = [{ label: e.message || 'Mr. Paul is busy. Try again in a moment.', why: '' }]; }
    paint();
  };
  LN.doIdea = function (k) {
    const t = LN.tips[k], a = t && t.action; if (!a) return;
    const L = LN.L, before = clone(L), si = Math.max(0, L.staffs.findIndex(x => x.id === (a.staff || 'mel'))), m = (a.m || 1) - 1;
    if (a.type === 'style') return LN.style(a.value);
    if (a.type === 'tempo') { LN.tempo(bpmFor(a.value), true); return LN.play({ onlyA: true }); }
    if (a.type === 'inst') return LN.inst(si, a.value);
    const meas = L.staffs[si].m[m]; if (!meas) return setSay('info', 'That idea points to a measure that is not there anymore. Ask for 3 new ideas.');
    const targets = a.i ? [meas[a.i - 1]].filter(Boolean) : meas.filter(x => x.p != null);
    if (!targets.length) return setSay('info', 'That note is not there anymore. Ask for 3 new ideas.');
    targets.forEach(x => { if (a.type === 'art' && x.p != null) x.art = a.value === 'none' ? '' : a.value; if (a.type === 'len') x.d = a.value; if (a.type === 'pitch' && x.p != null) x.p = a.value; });
    LN.before = before; LN.beforeAt = { s: si, m }; LN.dirty++; LN.savedAs = 0; LN.log.push('Mr. Paul\'s idea: ' + t.label);
    const prob = check(si, m);
    if (prob) setSay('warn', `Done: ${fmt(t.label)}. ` + prob.html, [['Fix it for me', () => fixMeasure(si, m)], ['▶ After', () => LN.ba('after')]]);
    else setSay('info', `Done: <b>${fmt(t.label)}</b>. ${fmt(t.why || '')} Tap <b>▶ Before</b> and <b>▶ After</b> to hear the difference.`, [['▶ Before', () => LN.ba('before')], ['▶ After', () => LN.ba('after')], ['Undo', () => { LN.L = LN.before; LN.before = null; LN.dirty = Math.max(0, LN.dirty - 1); setSay('info', 'Undone.'); paint(); }]]);
    paint();
  };
  function quickTips() {
    const L = LN.L, out = [], bad = Object.keys(badMeasures());
    if (bad.length) { const [s0, m0] = bad[0].split(',').map(Number); out.push({ label: `Fix measure ${m0 + 1} (${L.staffs[s0].name.toLowerCase()})`, why: 'It has the wrong number of beats.', go: () => fixMeasure(s0, m0) }); }
    if (!L.style) out.push({ label: 'Hear it as Jazz', why: 'Same melody, swing rhythm and a walking bass.', go: () => LN.style('Jazz') });
    else if (L.style !== 'Reggae') out.push({ label: 'Hear it as Reggae', why: 'Listen for the off-beat chop on beats 2 and 4.', go: () => LN.style('Reggae') });
    out.push(L.bpm < 116 ? { label: 'Speed it up to Allegro', why: 'Same notes, faster and brighter.', go: () => { LN.tempo(128, true); LN.play({ onlyA: true }); } } : { label: 'Slow it down to Andante', why: 'Same notes at a walking pace.', go: () => { LN.tempo(84, true); LN.play({ onlyA: true }); } });
    out.push({ label: 'Hear the bass by itself', why: 'The bass is the floor the whole song stands on.', go: () => LN.solo('bas') });
    if (L.staffs[0].inst !== 'Flute') out.push({ label: 'Give the melody to a flute', why: 'A new tone color changes the mood.', go: () => LN.inst(0, 'Flute') });
    return out.slice(0, 3);
  }
  LN.quick = k => { const q = quickTips()[k]; if (q) q.go(); };

  // ---------- rewrite one measure of the melody (Mr. Paul offers 3 choices) ----------
  LN.rewrite = async function (m) {
    const L = LN.L, st = L.staffs[0];
    const toN = arr => arr.map(x => (x.p == null ? 'rest' : nameOf(x.p, L.key)) + ':' + x.d);
    LN.rw = { m, loading: true, options: [] }; LN.sel = null; paint();
    try {
      const j = await MS.api({ part: 'fillMeasure', key: L.key, ts: L.ts, chord: L.chords[m] || '', level: S.level, prev: m > 0 ? toN(st.m[m - 1]) : [], next: m < 7 ? toN(st.m[m + 1]) : [] });
      LN.rw = { m, options: (j.options || []).map(o => ({ label: o.label, why: o.why, notes: o.notes.map(x => n(x.p, x.d)) })) };
      if (!LN.rw.options.length) LN.rw.err = 'Mr. Paul could not write that one. Try again.';
    } catch (e) { LN.rw = { m, options: [], err: e.message || 'Mr. Paul is busy. Try again.' }; }
    paint();
  };
  LN.rwHear = k => { const L = LN.L, r = LN.rw, o = r.options[k]; if (!o) return; const tmp = clone(L); tmp.staffs[0].m[r.m] = clone(o.notes); seq(flat(tmp, tmp.staffs[0], Math.max(0, r.m - 1), Math.min(8, r.m + 2)), L.staffs[0].inst, L.bpm); };
  LN.rwUse = k => {
    const L = LN.L, r = LN.rw, o = r.options[k]; if (!o) return;
    LN.before = clone(L); LN.beforeAt = { s: 0, m: r.m }; L.staffs[0].m[r.m] = clone(o.notes); LN.dirty++; LN.savedAs = 0; LN.log.push(`Rewrote measure ${r.m + 1} (${o.label})`);
    setSay('info', `Measure ${r.m + 1} now uses the <b>${esc(o.label)}</b> option. ${fmt(o.why || '')}`, [['▶ Before', () => LN.ba('before')], ['▶ After', () => LN.ba('after')], ['Undo', () => { LN.L = LN.before; LN.before = null; LN.dirty = Math.max(0, LN.dirty - 1); setSay('info', 'Undone.'); paint(); }]]);
    LN.rw = null; paint();
  };
  LN.rwClose = () => { LN.rw = null; paint(); };
  function rwHtml() {
    const r = LN.rw; if (!r) return '';
    return `<div class="lncard edit"><div class="row" style="justify-content:space-between;gap:8px"><h3 style="margin:0">✨ Rewrite measure ${r.m + 1}</h3><button class="btn sm ghost" onclick="MS.learn.rwClose()">✕ Close</button></div>
      ${r.loading ? '<p class="small"><span class="lnhg"></span> Mr. Paul is writing 3 choices for this measure…</p>' : r.err ? `<p class="small">${esc(r.err)}</p>` : `<p class="small muted" style="margin:4px 0">Hear each one in place, then keep your favorite. Undo is always there.</p>` + r.options.map((o, k) => `<div class="lnopt"><div style="flex:1;min-width:0"><b>${esc(o.label)}</b>${o.why ? `<div class="small" style="color:#ddd8cc">${fmt(o.why)}</div>` : ''}</div><button class="btn sm" onclick="MS.learn.rwHear(${k})">▶ Hear</button><button class="btn sm primary" onclick="MS.learn.rwUse(${k})">Use this</button></div>`).join('')}</div>`;
  }

  LN.ask = async function () {
    const ta = document.getElementById('lnAsk'); const q = ta && ta.value.trim(); if (!q) return; ta.value = '';
    const ctx = LN.card ? (termFor(LN.card.k) || {}).name : LN.sel ? 'a note in measure ' + (LN.sel.m + 1) : '';
    LN.asks.unshift({ q, a: null }); paint();
    try { const j = await MS.api({ part: 'learnAsk', q, level: S.level, song: summaryOf(LN.L), context: ctx }); LN.asks[0].a = j.answer; } catch (e) { LN.asks[0].a = e.message || 'Mr. Paul is busy. Try again.'; }
    paint();
  };

  // ---------- versions → Control Room ----------
  const labelOf = L => `${L.style || 'Original'}, ${L.tempoWord}, ${L.staffs[0].inst} melody`;
  LN.save = function (quiet) {
    if (LN.versions.length >= 6) { setSay('info', 'You have 6 saved versions, the most for one visit. Use one in the Control Room, or play them to compare.'); paint(); return; }
    LN.versions.push({ L: clone(LN.L), label: labelOf(LN.L) + (LN.dirty ? `, ${LN.dirty} change${LN.dirty > 1 ? 's' : ''}` : '') }); LN.savedAs = LN.versions.length; LN.dirty = 0;
    if (!quiet) { setSay('info', `Saved as <b>version ${LN.versions.length}</b>: ${esc(labelOf(LN.L))}. Keep experimenting and save more, up to 6. Tap <b>↺ Clear my edits</b> anytime to start again from Mr. Paul's tune.`); paint(); }
  };
  LN.playV = i => LN.play({ L: LN.versions[i].L, onlyA: false });
  LN.loadV = i => { LN.stop(); LN.L = clone(LN.versions[i].L); LN.sel = null; LN.card = null; LN.dirty = 0; LN.savedAs = i + 1; setSay('info', `Version ${i + 1} is back on the music stand. Change it some more or take it to the Control Room.`); paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  LN.useV = async function (i) {
    const L = i == null ? LN.L : LN.versions[i].L;
    if (Object.keys(badMeasures()).length && i == null && !(await MS.ask('Some measures are red', 'A few measures have the wrong number of beats, so parts may not line up. Take it anyway?', [['Take it anyway', true, 'primary'], ['Let me fix them', null, '']]))) return;
    LN.stop(); const s = build(L, { repeat: true, forStudio: true }); s.title = L.title + (L.style ? ' (' + L.style + ')' : '');
    MS.openSong(s); MS.go('control');
    MS.toast('Your tune is in the Control Room. Add background layers, mix it, then Save and download.', 4000);
  };
  LN.summary = async function () {
    MS.modal(`<div style="max-width:720px;margin:0 auto"><h2>Mr. Paul's Music Lesson Summary</h2><div class="small muted" style="margin:10px 0"><span class="lnhg"></span> Mr. Paul is writing your summary…</div></div>`);
    try {
      const j = await MS.api({ part: 'learnSummary', level: S.level, song: summaryOf(LN.L), versions: LN.versions.map((v, i) => (i + 1) + '. ' + v.label), log: LN.log.slice(-20) });
      LN.sum = j; const sec = (h, b) => b ? `<h3 style="margin:14px 0 4px">${h}</h3>${b}` : '';
      const html = `<p>${fmt(j.greeting)}</p>${sec('Your piece', `<p>${fmt(j.aboutSong)}</p>`)}${j.journey && j.journey.length ? sec('Your versions', j.journey.map(x => `<p style="border-left:3px solid var(--amber);padding-left:10px"><b>Version ${x.n}:</b> ${fmt(x.lesson)}</p>`).join('')) : ''}${sec('What your changes taught you', `<p>${fmt(j.learned)}</p>`)}${sec('Music words you learned', `<dl>${(j.terms || []).map(t => `<dt><b>${esc(t.term)}</b></dt><dd style="margin:0 0 6px">${fmt(t.def)}</dd>`).join('')}</dl>`)}${sec('Try next time', `<ul>${(j.tryNext || []).map(x => `<li>${fmt(x)}</li>`).join('')}</ul>`)}<p><i>${fmt(j.closing)}</i></p>`;
      LN.sumHtml = html;
      MS.modal(`<div style="max-width:720px;margin:0 auto"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Mr. Paul's Music Lesson Summary</h2><button class="btn sm ghost" onclick="MS.closeModal()">Close</button></div><div class="lnsum">${html}</div>
        <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" onclick="MS.learn.copySum()">📋 Copy to another AI</button><button class="btn" onclick="MS.learn.printSum()">📄 Download as PDF</button></div><div class="tiny muted" id="lnCopyNote"></div></div>`);
    } catch (e) { MS.modal(`<div style="max-width:520px;margin:0 auto"><h2>Mr. Paul's Music Lesson Summary</h2><p>${esc(e.message || 'Mr. Paul is busy. Try again in a moment.')}</p><button class="btn" onclick="MS.closeModal()">Close</button></div>`); }
  };
  const sumText = () => { const d = document.createElement('div'); d.innerHTML = LN.sumHtml || ''; return d.innerText; };
  LN.copySum = async function () { const t = 'Here is a music lesson summary from my music teacher. Please give it another look: add anything important, correct anything that seems off, and suggest what I could learn next.\n\n' + sumText(); try { await navigator.clipboard.writeText(t); document.getElementById('lnCopyNote').textContent = 'Copied. Paste it into ChatGPT, Gemini or any AI for another look.'; } catch (e) { document.getElementById('lnCopyNote').textContent = 'Copy did not work in this browser.'; } };
  LN.printSum = function () { const w = window.open('', '_blank'); if (!w) return MS.toast('Allow pop-ups to download the PDF.'); w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Music Lesson Summary</title><style>body{font-family:Georgia,serif;max-width:740px;margin:24px auto;padding:0 18px;line-height:1.5;color:#222}h1,h3{color:#1d2b4a}@media print{button{display:none}}</style></head><body><button onclick="print()" style="float:right;padding:8px 14px">Save as PDF / Print</button><h1>Mr. Paul's Music Lesson Summary</h1><div style="color:#666">"${esc(LN.L.title)}" · The Music Studio, NuSparkLearnWow.com</div>${LN.sumHtml || ''}<p style="color:#888;font-size:12px">Mr. Paul's tunes and lessons are made with AI.</p></body></html>`); w.document.close(); setTimeout(() => { try { w.print(); } catch (e) { } }, 500); };

  // ---------- the screen ----------
  function paint() { if (S.screen === 'learn') { const y = window.scrollY; MS.render(); window.scrollTo(0, y); } }
  LN.setMood = v => { LN.mood = v; };
  LN.setTs = v => { LN.tsPick = +v; };
  MS.screens.learn = {
    html() {
      ensure(); const L = LN.L, styles = ['Original'].concat(Object.keys(LSTYLES));
      const status = LN.savedAs && !LN.dirty ? `✔ Saved as version ${LN.savedAs}` : LN.dirty ? `You've made ${LN.dirty} change${LN.dirty > 1 ? 's' : ''} · not saved yet` : `This is Mr. Paul's tune, just as he wrote it`;
      const qt = quickTips();
      return `<div class="row small muted" style="margin-bottom:10px"><a href="#" onclick="MS.go('home');return false">Home</a><span>›</span><span style="color:var(--ink)">Learn mode</span></div>
      <div class="card col lnhead"><div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h1 style="font-size:28px;margin:0">🎓 Learn mode: music class</h1><div class="small muted">${esc(L.by || '')}: <b style="color:var(--ink)">"${esc(L.title)}"</b> · ${esc(L.key)} · ${L.ts}/4 · ${esc(L.tempoWord)}${L.style ? ' · ' + esc(L.style) : ''}</div></div>
        <div class="row" style="gap:6px;flex-wrap:wrap"><label class="small muted">Mood <select class="lnsel" onchange="MS.learn.setMood(this.value)">${['Happy', 'Calm', 'Playful', 'Heroic', 'Dreamy', 'Spooky'].map(m => `<option ${m === LN.mood ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <label class="small muted">Time <select class="lnsel" onchange="MS.learn.setTs(this.value)"><option value="4" ${LN.tsPick === 4 ? 'selected' : ''}>4/4</option><option value="3" ${LN.tsPick === 3 ? 'selected' : ''}>3/4 (waltz)</option></select></label>
        <button class="btn primary" onclick="MS.learn.compose()" ${LN.busy ? 'disabled' : ''}>🎼 Mr. Paul, compose a new tune</button><button class="btn sm" onclick="MS.learn.starter()">Starter tune</button></div></div></div>
      <div class="lnmain">
        <div class="lnleft card col lnscore">
          <div class="row lntrans" style="gap:8px;flex-wrap:wrap"><button class="btn primary" onclick="MS.learn.play()">▶ Play whole song</button><button class="btn" id="lnPause" onclick="MS.learn.pause()">⏸ Pause</button><button class="btn" onclick="MS.learn.stop()">■ Stop</button>
            <div class="lntempo"><span class="small muted">Tempo</span><input type="range" min="40" max="200" value="${Math.round(L.bpm)}" oninput="MS.learn.tempo(this.value)" onchange="MS.learn.tempo(this.value,true)" aria-label="Tempo dial"><span id="lnTempoLbl" class="small"><b>${esc(L.tempoWord)}</b> · ${Math.round(L.bpm)} BPM</span></div></div>
          <div class="lnstatus ${LN.dirty ? 'dirty' : ''}"><span>${status}</span><span class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" onclick="MS.learn.save()">💾 Save my changes</button><button class="btn sm" onclick="MS.learn.clearEdits()">↺ Clear my edits</button><button class="btn sm" onclick="MS.learn.hearOrig()">▶ Hear the original</button></span></div>
          <div id="lnScore" class="lnstage"></div>
        </div>
        <div class="lnright">
          ${sayHtml()}
          ${cardHtml()}
          <div class="card col lntry"><div class="row" style="justify-content:space-between"><div class="label">💡 Try this</div><button class="btn sm" onclick="MS.learn.ideas()">${LN.tips.length ? '3 new ideas' : "Mr. Paul's 3 ideas"}</button></div>
            ${LN.tips.length ? (LN.tips[0].loading ? '<div class="small muted"><span class="lnhg"></span> Mr. Paul is looking at your tune…</div>' : LN.tips.map((t, i) => `<div class="lntip"><b>${i + 1}. ${fmt(t.label)}</b>${t.why ? `<div class="small" style="color:#ddd8cc">${fmt(t.why)}</div>` : ''}${t.action ? `<button class="btn sm primary" style="margin-top:6px" onclick="MS.learn.doIdea(${i})">✨ Do it for me</button>` : ''}</div>`).join('')) : '<div class="small muted">Tap for 3 ideas from Mr. Paul about this tune, each with a <b>Do it for me</b> button.</div>'}
            <div class="label" style="margin-top:6px">Quick tips</div>
            ${qt.map((q, k) => `<button class="lnquick" onclick="MS.learn.quick(${k})"><b>${esc(q.label)}</b><span>${esc(q.why)}</span></button>`).join('')}</div>
        </div>
      </div>
      <div class="lngrid">
        <div class="card col"><div class="label">Instruments on every staff</div><div class="small muted">Pick an instrument for each staff. ▶ Solo plays it alone; ▶ Whole song plays everything.</div>
          ${L.staffs.map((st, si) => `<div class="lnrow"><b>${esc(st.name)}</b><select class="lnsel" onchange="MS.learn.inst(${si},this.value)">${INST_LIST().map(k => `<option ${k === st.inst ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select><button class="btn sm" onclick="MS.learn.solo('${st.id}')">▶ Solo</button></div>`).join('')}
          ${L.cfg && L.cfg.drums && L.cfg.drums.style !== 'None' ? `<div class="lnrow"><b>Drums</b><span class="small muted">${esc(L.cfg.drums.style)} beat (set by the style)</span><button class="btn sm" onclick="MS.learn.solo('drums')">▶ Solo</button></div>` : `<div class="tiny muted">Pick a style like Pop or Rock to add drums.</div>`}
          <button class="btn primary" onclick="MS.learn.play()">▶ Whole song</button></div>
        <div class="card col"><div class="label">Styles: same tune, new sound</div><div class="small muted">The melody stays the same. The accompaniment, instruments and tempo change to fit.</div>
          <div class="lnstyles">${styles.map(s => `<button class="pill ${(L.style || 'Original') === s ? 'on' : ''}" onclick="MS.learn.style(${esc(JSON.stringify(s))})">${esc(s)}</button>`).join('')}</div>
          ${L.style ? `<div class="lnstylecard"><b>What makes it ${esc(L.style)}:</b> ${fmt(STYLE_INFO[L.style])}</div>` : ''}</div>
      </div>
      <div class="card col" style="margin-top:14px"><div class="label">Ask Mr. Paul</div><div class="tiny muted">Example: why does the tune sound finished at the end?</div>
        <div class="row" style="gap:8px;align-items:flex-end"><textarea id="lnAsk" rows="2" class="lnta" aria-label="Ask Mr. Paul" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();MS.learn.ask()}"></textarea><button class="btn primary" onclick="MS.learn.ask()">Ask</button></div>
        ${LN.asks.slice(0, 4).map(a => `<div class="lnans"><b>You:</b> ${esc(a.q)}<br>${a.a == null ? '<span class="lnhg"></span> Mr. Paul is thinking…' : '<b>Mr. Paul:</b> ' + fmt(a.a)}</div>`).join('')}</div>
      <div class="card col lnnext"><div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap"><div><div class="t">Happy with your tune?</div><div class="small">Save it as a version (up to 6), then take your favorite to the <b>Control Room</b>, where the engineer and producer add background layers, balance the instruments, add echo and reverb, and get it ready to download as an MP3.</div></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" onclick="MS.learn.save()">💾 Save this version</button><button class="btn primary" onclick="MS.learn.useV()">✔ Use this tune → Control Room</button><button class="btn" onclick="MS.learn.summary()">📝 My lesson summary</button></div></div>
        ${LN.versions.length ? `<div class="lnvers">${LN.versions.map((v, i) => `<div class="lnver"><span class="num">${i + 1}</span><div style="min-width:0;flex:1"><b>Version ${i + 1}</b><div class="tiny muted">${esc(v.label)}</div></div><button class="btn sm" onclick="MS.learn.playV(${i})">▶</button><button class="btn sm" onclick="MS.learn.loadV(${i})">Open</button><button class="btn sm primary" onclick="MS.learn.useV(${i})">Use → Control Room</button></div>`).join('')}</div>` : ''}</div>`
        + MS.footer('Learn mode: Mr. Paul\'s tunes are original and made with AI, so a measure may come out wrong; spotting it is part of the lesson. Saved versions last for this visit only.');
    },
    after() {
      const el = document.getElementById('lnScore'); if (!el) return;
      el.innerHTML = draw(Math.max(320, Math.min(1180, el.clientWidth || 900)));
      el.onclick = e => {
        const nEl = e.target.closest('[data-n]'); if (nEl) { const [s, m, i] = nEl.dataset.n.split(',').map(Number); LN.pick(s, m, i); return; }
        const k = e.target.closest('[data-k]'); if (k) { if (k.dataset.k === 'measure' && LN.sel) { LN.sel = null; paint(); return; } LN.term(k.dataset.k); }
      };
    }
  };
  document.addEventListener('keydown', e => {
    if (S.screen !== 'learn' || !LN.sel || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
    if (e.key === 'ArrowUp') { e.preventDefault(); LN.edit('up'); } else if (e.key === 'ArrowDown') { e.preventDefault(); LN.edit('down'); } else if (e.key === 'Escape') LN.closeCard();
  });
  window.addEventListener('resize', () => { if (S.screen === 'learn') { clearTimeout(LN._rz); LN._rz = setTimeout(paint, 200); } });
})();
