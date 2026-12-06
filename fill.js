/* The Music Studio — "Fill in a measure for me" (Play mode).
   Pick a measure: Mr. Paul writes 3 melody choices for it (hear each first), and the harmony and bass staffs
   are filled from that measure's chord. Only empty spots are filled unless you choose to replace. Undo always works. */
(function () {
  const MS = window.MS, S = MS.S, esc = MS.esc, A = () => window.MSA;
  const F = MS.fill = { bar: null, options: [], replace: false };
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const clone = o => JSON.parse(JSON.stringify(o));

  function timed(notes) { let t = 0; return (notes || []).map(n => { const r = { s: t, e: t + n.d, n }; t += n.d; return r; }); }
  function emptyIn(notes, bar, ts) { const st = bar * ts, en = st + ts; return !timed(notes).some(t => t.n.p != null && t.s < en - 1e-6 && t.e > st + 1e-6); }
  // turn whatever sounds inside the measure into silence (notes that stick in from either side are trimmed)
  function clearRegion(notes, bar, ts) {
    const st = bar * ts, en = st + ts, out = [];
    timed(notes).forEach(t => {
      if (t.e <= st + 1e-6 || t.s >= en - 1e-6 || t.n.p == null) { out.push(t.n); return; }
      if (t.s < st - 1e-6) out.push(Object.assign({}, t.n, { d: st - t.s }));
      out.push({ p: null, d: Math.min(t.e, en) - Math.max(t.s, st) });
      if (t.e > en + 1e-6) out.push(Object.assign({}, t.n, { d: t.e - en }));
    });
    return out;
  }
  // put new notes into an (empty) measure, keeping everything around it in place
  function place(notes, bar, ts, add) {
    const st = bar * ts, en = st + ts, T = timed(notes), used = T.length ? T[T.length - 1].e : 0;
    if (used <= st + 1e-6) { const out = notes.slice(); if (st - used > 1e-6) out.push({ p: null, d: st - used }); return out.concat(clone(add)); }
    const out = []; let done = false;
    T.forEach(t => {
      if (t.e <= st + 1e-6) out.push(t.n);
      else if (t.s >= en - 1e-6) { if (!done) { clone(add).forEach(x => out.push(x)); done = true; } out.push(t.n); }
      else { if (t.s < st - 1e-6) out.push({ p: null, d: st - t.s }); if (!done) { clone(add).forEach(x => out.push(x)); done = true; } if (t.e > en + 1e-6) out.push({ p: null, d: t.e - en }); }
    });
    if (!done) clone(add).forEach(x => out.push(x));
    return out;
  }
  function chordFor(s, sec, bar) {
    const c = (s.chords[sec.id] || [])[bar]; if (c) return c;
    try { return (MS.suggestChords(s, sec.id) || [])[bar] || ''; } catch (e) { return ''; }
  }
  function chordNotes(chord, role, ts) {
    const t = A().chordTones(chord) || { root: 0, tones: [0, 4, 7] };
    if (role === 'bass') { let r = 36 + t.root; if (r < 40) r += 12; const fifth = r + 7 > 57 ? r - 5 : r + 7; return ts === 4 ? [{ p: r, d: 2 }, { p: fifth, d: 2 }] : [{ p: r, d: 2 }, { p: fifth, d: 1 }]; }
    let p3 = 60 + (t.tones[1] % 12); if (p3 > 69) p3 -= 12; let p5 = 60 + ((t.tones[2] != null ? t.tones[2] : t.tones[0]) % 12); if (p5 > 71) p5 -= 12;
    return ts === 4 ? [{ p: p3, d: 2 }, { p: p5, d: 2 }] : [{ p: p3, d: 3 }];
  }
  const nm = p => window.MSS.name(p, S.song.key) + (Math.floor(p / 12) - 1);
  function notesIn(notes, bar, ts) { const st = bar * ts, en = st + ts; return timed(notes).filter(t => t.s >= st - 1e-6 && t.s < en - 1e-6).map(t => (t.n.p == null ? 'rest' : nm(t.n.p)) + ':' + t.n.d); }
  const mel = () => S.song.parts.find(p => p.role === 'melody');

  F.open = function () {
    if (!S.song) return MS.toast('Start a song first.');
    const s = S.song, sec = MS.sec(), m = mel(), ts = s.ts;
    MS.modal(`<div style="max-width:620px;margin:0 auto"><div class="row" style="justify-content:space-between"><h2 style="margin:0">✨ Fill in a measure for me</h2><button class="btn sm ghost" onclick="MS.closeModal()">Close</button></div>
      <div class="small" style="color:#ddd8cc;margin:8px 0 12px">Pick a measure in <b>${esc(sec.name)}</b>. Mr. Paul writes 3 melody choices for it, and fills the harmony and bass staffs from its chord. Only empty spots are filled. Undo always works.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${Array.from({ length: sec.bars }, (_, b) => { const e = !m || emptyIn(m.notes[sec.id] || [], b, ts), c = chordFor(s, sec, b); return `<button class="btn" style="flex-direction:column;gap:2px;min-width:92px;padding:8px 10px" onclick="MS.fill.pick(${b})"><b>Measure ${b + 1}</b><span class="tiny" style="color:${e ? 'var(--teal)' : 'var(--muted)'}">${e ? 'empty' : 'has notes'}${c ? ' · ' + esc(c) : ''}</span></button>`; }).join('')}</div></div>`);
  };
  F.pick = async function (bar) {
    const s = S.song, sec = MS.sec(), m = mel(), ts = s.ts; F.bar = bar;
    if (m && !emptyIn(m.notes[sec.id] || [], bar, ts)) {
      const v = await MS.ask(`Measure ${bar + 1} already has melody notes`, 'Write a new melody for it (your notes in that measure are replaced), or just fill the other staffs?', [['Write a new melody', 'replace', 'primary'], ['Fill only the other staffs', 'others', ''], ['Cancel', null, '']]);
      if (!v) return; if (v === 'others') return F.apply(null);
      F.replace = true;
    } else F.replace = false;
    MS.modal(`<div style="max-width:620px;margin:0 auto"><h2>✨ Measure ${bar + 1}</h2><div class="small muted" style="margin:10px 0">Mr. Paul is writing 3 choices…</div></div>`);
    try {
      const j = await MS.api({ part: 'fillMeasure', key: s.key, ts, chord: chordFor(s, sec, bar), level: S.level, prev: m ? notesIn(m.notes[sec.id] || [], bar - 1, ts) : [], next: m ? notesIn(m.notes[sec.id] || [], bar + 1, ts) : [] });
      F.options = j.options || [];
      if (!F.options.length) throw new Error('Mr. Paul could not write that one. Try again.');
      const c = chordFor(s, sec, bar);
      MS.modal(`<div style="max-width:620px;margin:0 auto"><div class="row" style="justify-content:space-between"><h2 style="margin:0">✨ Measure ${bar + 1}${c ? ' · ' + esc(c) : ''}</h2><button class="btn sm ghost" onclick="MS.closeModal()">Close</button></div>
        <div class="small" style="color:#ddd8cc;margin:8px 0">Hear each choice in place, then keep your favorite. The harmony and bass staffs get filled from the chord${c ? ' (' + esc(c) + ')' : ''} if they're empty.</div>
        ${F.options.map((o, k) => `<div class="opt" style="margin-top:8px"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><div style="min-width:0;flex:1"><b style="font-size:16px">${esc(o.label)}</b>${o.why ? `<div class="small" style="color:#ddd8cc">${fmt(o.why)}</div>` : ''}</div><div class="row" style="gap:6px"><button class="btn sm" onclick="MS.fill.hear(${k})">▶ Hear</button><button class="btn sm primary" onclick="MS.fill.apply(${k})">Use this</button></div></div></div>`).join('')}
        <div class="row" style="margin-top:12px"><button class="btn sm" onclick="MS.fill.pick(${bar})">↻ 3 new choices</button><button class="btn sm ghost" onclick="MS.fill.open()">◀ Pick another measure</button></div></div>`);
    } catch (e) { MS.modal(`<div style="max-width:520px;margin:0 auto"><h2>✨ Measure ${bar + 1}</h2><p>${esc(e.message || 'Mr. Paul is busy. Try again.')}</p><button class="btn" onclick="MS.closeModal()">Close</button></div>`); }
  };
  F.hear = function (k) {
    const s = S.song, sec = MS.sec(), m = mel(), o = F.options[k]; if (!o) return;
    const before = m && F.bar > 0 ? timed(m.notes[sec.id] || []).filter(t => t.s >= (F.bar - 1) * s.ts - 1e-6 && t.s < F.bar * s.ts - 1e-6).map(t => t.n) : [];
    A().previewSequence(before.concat(o.notes), m ? m.inst : 'Grand piano', s.tempo);
  };
  F.apply = function (k) {
    const sec = MS.sec(), bar = F.bar, o = k == null ? null : F.options[k]; let filled = [];
    MS.change(s => {
      const ts = s.ts, c = chordFor(s, sec, bar);
      if (c && !(s.chords[sec.id] || [])[bar]) { s.chords[sec.id] = s.chords[sec.id] || []; while (s.chords[sec.id].length < sec.bars) s.chords[sec.id].push(''); s.chords[sec.id][bar] = c; }
      s.parts.forEach(p => {
        let ns = p.notes[sec.id] || [];
        if (p.role === 'melody') { if (!o) return; if (F.replace) ns = clearRegion(ns, bar, ts); if (emptyIn(ns, bar, ts)) { p.notes[sec.id] = place(ns, bar, ts, o.notes); filled.push(p.name); } return; }
        if ((p.role === 'harmony' || p.role === 'bass') && c && emptyIn(ns, bar, ts)) { p.notes[sec.id] = place(ns, bar, ts, chordNotes(c, p.role, ts)); filled.push(p.name); }
      });
    });
    MS.closeModal();
    MS.toast(filled.length ? `Measure ${bar + 1} filled: ${filled.join(', ')}.${o && o.why ? ' ' + o.why.replace(/\*\*/g, '') : ''} Press Play to hear it, or Undo.` : `Nothing to fill in measure ${bar + 1}: those staffs already have notes there.`, 6000);
  };
})();
