// The Music Studio — AI helper.
// Parts (POST JSON with "part"):
//   suggest { song, ask, avoid }  -> 3 ideas, each with an action the app can apply in one tap
//   lyrics  { brief, title, section, line, others, tempo, ts, style, noteCount, avoid } -> 3 original lyric options
//   brief   { brief, title, style, tempo } -> fills in what the song is about, mood and three words
// Env: ANTHROPIC_API_KEY (required), CLAUDE_MODEL (lyrics, default Sonnet), CLAUDE_FAST_MODEL (suggestions, default Haiku)
// Nothing about users is stored.

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const FAST = process.env.CLAUDE_FAST_MODEL || "claude-haiku-5-5";
const HOURLY_LIMIT = 120;
const hits = new Map();

const INSTRUMENTS = ["Grand piano", "Electric piano", "Organ", "Harpsichord", "Celesta", "Violins", "Violas", "Cellos", "Double bass", "Harp", "Flute", "Oboe", "Clarinet", "Bassoon", "Trumpet", "French horn", "Trombone", "Tuba", "Glockenspiel", "Timpani", "Acoustic guitar", "Electric guitar", "Bass guitar", "Synth", "Choir", "Spanish guitar", "Marimba", "Sitar", "Tanpura", "Bansuri", "Oud", "Koto", "Guzheng", "Erhu", "Shakuhachi", "Kalimba", "Steel drums", "Bagpipes", "Tin whistle", "Fiddle", "Banjo", "Harmonica", "Accordion"];
const DRUMS = ["None", "Pop", "Rock", "Soft ballad", "R&B", "Hip-hop", "Jazz swing", "Country", "Waltz", "March", "Latin", "Reggae", "Blues shuffle"];
const STYLES = ["Pop", "R&B", "Rock", "Jazz swing", "Classical", "Full orchestra", "Country", "Hip-hop", "Soft ballad", "March", "World", "Blues", "Latin", "Reggae"];

async function anthropic(body) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify(body)
  });
  if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error("api_" + r.status + " " + t.slice(0, 200)); }
  return r.json();
}
async function callTool(system, tool, user, maxTokens, check, model) {
  const m = model || MODEL;
  const data = await anthropic({
    model: m, max_tokens: maxTokens, system,
    ...(/haiku/i.test(m) ? { thinking: { type: "disabled" } } : {}),
    tools: [tool], tool_choice: { type: "auto" },
    messages: [{ role: "user", content: user }]
  });
  const block = (data.content || []).find(b => b.type === "tool_use");
  if (block && block.input) { const inp = unstring(block.input); if (check(inp)) return inp; }
  const txt = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  const s = txt.indexOf("{"), e = txt.lastIndexOf("}");
  if (s >= 0 && e > s) { const j = JSON.parse(txt.slice(s, e + 1)); if (check(j)) return j; }
  throw new Error("bad_shape");
}
// some models send nested arrays/objects as JSON text; turn them back into real values
function unstring(o) {
  if (typeof o === "string") { const t = o.trim(); if ((t[0] === "[" && t.endsWith("]")) || (t[0] === "{" && t.endsWith("}"))) { try { return unstring(JSON.parse(t)); } catch (e) { return o; } } return o; }
  if (Array.isArray(o)) return o.map(unstring);
  if (o && typeof o === "object") { const r = {}; for (const k in o) r[k] = unstring(o[k]); return r; }
  return o;
}
async function tryTwice(fn, first, second) {
  try { return await fn(first); } catch (e) { console.error("retry:", e.message); return await fn(second); }
}
const clip = (s, n) => String(s == null ? "" : s).slice(0, n);
function limited(req) {
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x";
  const now = Date.now(), hr = 3600e3;
  const list = (hits.get(ip) || []).filter(t => now - t < hr);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > HOURLY_LIMIT;
}

// ---------- suggestions ----------
const SUGGEST_TOOL = {
  name: "ideas",
  description: "Exactly three short, specific ideas for the song, each with an action the app can apply.",
  input_schema: {
    type: "object",
    properties: {
      ideas: {
        type: "array", minItems: 3, maxItems: 3,
        items: {
          type: "object",
          properties: {
            label: { type: "string", description: "The idea as a short button label, max 40 characters, starting with a verb. e.g. 'Make the harmony a cello section'" },
            why: { type: "string", description: "Why it helps, max 45 characters, plain words" },
            action: {
              type: "object",
              description: "One of the action types listed in the instructions, with only the fields that type uses",
              properties: {
                type: { type: "string" }, value: { type: "number" }, part: { type: "string" }, inst: { type: "string" }, ens: { type: "string" }, size: { type: "string" }, artic: { type: "string" },
                kind: { type: "string" }, all: { type: "boolean" }, style: { type: "string" }, section: { type: "string" }, from: { type: "string" }, name: { type: "string" }, bars: { type: "number" },
                count: { type: "string" }, where: { type: "string" }, mode: { type: "string" }, screen: { type: "string" }, text: { type: "string" }, echo: { type: "number" }, rev: { type: "number" }, level: { type: "string" },
                preset: { type: "string" }, sub: { type: "string" }, fadeIn: { type: "number" }, fadeOut: { type: "number" }, punch: { type: "number" }, room: { type: "string" }, vol: { type: "number" }
              },
              required: ["type"]
            }
          },
          required: ["label", "why", "action"]
        }
      }
    },
    required: ["ideas"]
  }
};
const ACTIONS = `Allowed actions (use exact values):
- {"type":"tempo","value":40-200}
- {"type":"instrument","part":"<part name, or 'chords'>","inst":one of ${JSON.stringify(INSTRUMENTS)},"ens":"section"|"solo","size":"Small (4)"|"Chamber (12)"|"Full orchestra (30)","artic":"legato"|"pizzicato"|"tremolo" (strings only)}
- {"type":"harmony","kind":"third_below"|"third_above"|"sixth_below","all":true|false}
- {"type":"bass_line","style":"pop"|"whole"|"walk"}
- {"type":"chords_auto"}
- {"type":"chord_style","style":"Block"|"Sustained"|"Arpeggio"|"Strum","inst":<instrument>}
- {"type":"drums","style":one of ${JSON.stringify(DRUMS)}}
- {"type":"drums_skip","section":"<section name>"}
- {"type":"effect","part":"<part name>","echo":0-0.8,"rev":0-1}
- {"type":"dynamics","part":"<part name>","section":"<section name>","level":"p"|"mf"|"f"}
- {"type":"copy_section","from":"<section name>"}
- {"type":"add_section","name":"Intro"|"Verse"|"Chorus"|"Bridge"|"Solo"|"Outro","bars":2|4|8}
- {"type":"bgv","count":"One"|"A trio"|"A group","kind":"Oohs"|"Aahs"|"Harmony"|"Echo last word"|"Call and response","where":"Chorus only"|"Every section"|"Pick sections"}
- {"type":"lead","section":"<section name>","mode":"voice"|"music"|"both"}
- {"type":"style","name":one of ${JSON.stringify(STYLES)},"sub":optional flavor, e.g. "Organ-heavy rock","Guitar wall","Piano rock","Organ soul","Harp and flute","Movie magic"}
- {"type":"lyrics"} (opens lyric options for the current section)
- {"type":"layer","preset":"Organ pad"|"String pad"|"Piano arpeggio"|"Guitar strum"|"Synth pulse"|"Choir ooh"|"Harp arpeggio"|"Brass swells"|"Electric piano"|"Low drone"} (adds a background layer that follows the chords)
- {"type":"buildup"} (arranges layers/drums so the song starts small and builds to the last chorus)
- {"type":"master","fadeIn":0-8,"fadeOut":0-12,"punch":0-1,"room":"Dry"|"Studio"|"Concert hall"|"Church"|"Stadium","vol":0.3-1.2} (Control Room master settings; include only the fields you change)
- {"type":"go","screen":"vocal"|"studio"|"restyle"|"save"|"room"|"control"}
- {"type":"tip","text":"<one short how-to sentence>"} (only when no action fits; at most one tip)`;
function validAction(a, song) {
  if (!a || typeof a !== "object") return false;
  const partNames = (song.parts || []).map(p => String(p.name).toLowerCase());
  const secNames = (song.sections || []).map(s => s.name);
  switch (a.type) {
    case "tempo": return +a.value >= 40 && +a.value <= 200;
    case "instrument": return INSTRUMENTS.includes(a.inst) && (a.part === "chords" || partNames.includes(String(a.part).toLowerCase()));
    case "harmony": return ["third_below", "third_above", "sixth_below"].includes(a.kind || "third_below");
    case "bass_line": case "chords_auto": case "lyrics": return true;
    case "chord_style": return !a.inst || INSTRUMENTS.includes(a.inst);
    case "drums": return DRUMS.includes(a.style);
    case "drums_skip": case "copy_section": return secNames.includes(a.section || a.from);
    case "effect": case "dynamics": return partNames.includes(String(a.part).toLowerCase());
    case "add_section": return true;
    case "bgv": return true;
    case "lead": return secNames.includes(a.section) && ["voice", "music", "both"].includes(a.mode);
    case "style": return STYLES.includes(a.name);
    case "go": return ["vocal", "studio", "restyle", "save", "room", "control"].includes(a.screen);
    case "layer": return ["Organ pad", "String pad", "Piano arpeggio", "Guitar strum", "Synth pulse", "Choir ooh", "Harp arpeggio", "Brass swells", "Electric piano", "Low drone"].includes(a.preset);
    case "buildup": return true;
    case "master": return ["fadeIn", "fadeOut", "punch", "room", "vol"].some(k => a[k] != null) && (a.room == null || ["Dry", "Studio", "Concert hall", "Church", "Stadium"].includes(a.room));
    case "tip": return !!a.text;
    default: return false;
  }
}
async function suggest(body) {
  const song = body.song || {};
  const sys = `You are the friendly producer inside "The Music Studio", a web tool where people write songs on a staff, sing notes in, pick instruments, add lyrics and vocals. You see a summary of their song and the screen they are on. Give exactly 3 ideas that fit THIS song right now and move it forward: what's missing, what would sound better, or a fun creative turn. Match the user's level (${clip(song.level, 20) || "Moderate"}): Basic = plain words, no theory terms; Advanced = theory names are fine. Make each idea different. Never suggest something already done. Never mention copyrighted songs or artists. ${ACTIONS}`;
  const user = `Screen: ${clip(song.screen, 20)}. Current section: ${clip(song.current, 30)}.
Song summary (JSON): ${clip(JSON.stringify(song), 3500)}
${body.ask ? `The user asked: "${clip(body.ask, 200)}". Make all 3 ideas answer this.` : ""}
${(body.avoid || []).length ? `Don't repeat these: ${clip(JSON.stringify(body.avoid), 600)}` : ""}`;
  const out = await tryTwice(m => callTool(sys, SUGGEST_TOOL, user, 1200, j => Array.isArray(j.ideas) && j.ideas.length > 0, m), FAST, MODEL);
  const ideas = out.ideas.filter(i => i && validAction(i.action, song)).slice(0, 3).map(i => ({ label: clip(i.label, 48), why: clip(i.why, 60), action: i.action }));
  return { ideas };
}

// ---------- lyrics ----------
const LYRIC_TOOL = {
  name: "lyric_options",
  description: "Three different original lyric options for one section of the user's song.",
  input_schema: {
    type: "object",
    properties: {
      ok: { type: "boolean", description: "false only if the request is hateful, sexual, harassing a real person, or asks to copy existing lyrics" },
      options: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", description: "The lyric lines, separated with \\n" } },
      say: { type: "string", description: "If not ok: one friendly sentence offering a different direction" }
    },
    required: ["ok"]
  }
};
async function lyrics(body) {
  const sec = body.section || {}, bars = Math.max(1, Math.min(16, +sec.bars || 4));
  const lines = bars <= 2 ? 2 : bars <= 4 ? "2 to 4" : "4";
  const notes = +body.noteCount || 0;
  const role = /chorus/i.test(sec.name) ? "This is the CHORUS: a short, catchy hook line that could repeat, the big idea of the song." :
    /verse/i.test(sec.name) ? "This is a VERSE: tell part of the story with specific, concrete images; new details, not the hook." :
    /bridge/i.test(sec.name) ? "This is the BRIDGE: a change of view or a turn in the story before the last chorus." :
    /intro|outro/i.test(sec.name) ? "This is the " + clip(sec.name, 20).toUpperCase() + ": very short, sets or closes the mood." : "Write lyrics that fit this section.";
  const sys = `You write song lyrics with users inside "The Music Studio". Write ONLY original lyrics. Never quote, paraphrase or imitate lines from existing published songs, and never name real artists or songs. Keep it suitable for a general audience (no explicit content). Write singable lines with a steady rhythm and simple, vivid words. Every option MUST rhyme: in 4 lines, lines 2 and 4 rhyme clearly (true rhymes like June/soon, door/before, not near-misses like love/come); in 2 lines, the two lines rhyme. A chorus repeats or returns to one short hook phrase. Each option should take a clearly different approach (different images, angle or rhyme). Write in the same language the user writes in.`;
  const user = `Song title: ${clip(body.title, 80)}
What it's about: ${clip(body.brief && body.brief.about, 300)}
Mood: ${clip(body.brief && body.brief.mood, 120)}
Three words: ${clip(body.brief && body.brief.words, 120)}
Style: ${clip(body.style, 30) || "not chosen"} · ${+body.tempo || 96} BPM
Section: ${clip(sec.name, 30)} (${bars} bars). ${role}
Write ${lines} lines per option.${notes ? ` The melody here has about ${notes} notes, so aim for roughly ${Math.max(4, Math.round(notes / (bars <= 2 ? 2 : 4)))} syllables per line.` : ""}
The user's line or description for this section: "${clip(body.line, 300)}" (use their words or idea if given)
Lyrics already written for other sections (keep the story and voice consistent, don't repeat their lines unless this is a repeated chorus): ${clip(JSON.stringify(body.others || {}), 1500)}
${(body.avoid || []).length ? `Give new options, different from: ${clip(JSON.stringify(body.avoid), 900)}` : ""}`;
  const out = await tryTwice(m => callTool(sys, LYRIC_TOOL, user, 900, j => j.ok === false || (Array.isArray(j.options) && j.options.length >= 2), m), MODEL, FAST);
  if (out.ok === false) return { options: [], message: clip(out.say, 200) || "Let's try a different direction for this one." };
  return { options: out.options.slice(0, 3).map(o => clip(o, 600).trim()) };
}

// ---------- song idea helper ----------
const BRIEF_TOOL = {
  name: "song_brief",
  description: "A short song idea.",
  input_schema: {
    type: "object",
    properties: {
      about: { type: "string", description: "What the song is about, one sentence, max 120 characters" },
      mood: { type: "string", description: "2 to 4 mood words" },
      words: { type: "string", description: "Three words, comma separated" },
      title: { type: "string", description: "A short, NEW original song title that fits the idea (never 'My Song')" }
    },
    required: ["about", "mood", "words"]
  }
};
async function brief(body) {
  const b = body.brief || {};
  const sys = `You help people find a song idea inside "The Music Studio". Keep it original, warm, specific and suitable for everyone. Build on anything the user already typed. Never reference real songs or artists.`;
  const user = `Already typed: about="${clip(b.about, 300)}", mood="${clip(b.mood, 120)}", words="${clip(b.words, 120)}". Style: ${clip(body.style, 30) || "any"}, ${+body.tempo || 96} BPM. Song title so far: "${clip(body.title, 80)}". Give one fresh idea.`;
  const out = await tryTwice(m => callTool(sys, BRIEF_TOOL, user, 400, j => !!j.about, m), FAST, MODEL);
  return { about: clip(out.about, 200), mood: clip(out.mood, 80), words: clip(out.words, 80), title: clip(out.title, 60) };
}

// ---------- scan sheet music (photo → melody + chords) ----------
const SCAN_TOOL = {
  name: "lead_sheet",
  description: "The melody and chord symbols read from a photo of sheet music.",
  input_schema: {
    type: "object",
    properties: {
      ok: { type: "boolean", description: "false if the image is not readable sheet music" },
      reason: { type: "string", description: "If not ok: one friendly sentence on what to fix (e.g. 'The photo is blurry. Try again in better light, holding the phone flat.')" },
      title: { type: "string", description: "Song title if printed on the page, else empty" },
      keySignature: { type: "string", description: "Number of sharps or flats, e.g. '0', '1#', '2#', '3#', '1b', '2b', '3b', '4b'" },
      timeSignature: { type: "string", description: "e.g. '4/4', '3/4', '2/4', '6/8', 'C' (common time), '2/2'" },
      clef: { type: "string", description: "'treble' or 'bass' (the melody staff)" },
      tempo: { type: "number", description: "Beats per minute if a metronome mark is printed, else 0" },
      pickupBeats: { type: "number", description: "If the first bar is a pickup (anacrusis), how many beats long it is; else 0" },
      bars: {
        type: "array", maxItems: 48,
        items: {
          type: "object",
          properties: {
            chords: { type: "array", items: { type: "string" }, description: "Chord symbols written over this bar, in order (e.g. ['C', 'G7']). Empty if none." },
            notes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  pitch: { type: "string", description: "Scientific pitch with accidental as actually sounded, using # or b (e.g. 'E4', 'F#4', 'Bb3'), or 'rest'" },
                  beats: { type: "number", description: "Length in quarter-note beats: whole 4, dotted half 3, half 2, dotted quarter 1.5, quarter 1, dotted eighth 0.75, eighth 0.5, sixteenth 0.25; triplet eighth 0.333" },
                  tie: { type: "boolean", description: "true if tied to the next note" }
                },
                required: ["pitch", "beats"]
              }
            }
          },
          required: ["notes"]
        }
      },
      truncated: { type: "boolean", description: "true if the page had more bars than you returned" }
    },
    required: ["ok"]
  }
};
const SCAN_LIMIT = 25; const scanHits = new Map();
function scanLimited(req) {
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x", now = Date.now();
  const list = (scanHits.get(ip) || []).filter(t => now - t < 3600e3); list.push(now); scanHits.set(ip, list);
  if (scanHits.size > 5000) scanHits.clear();
  return list.length > SCAN_LIMIT;
}
function normChord(c) {
  const m = /^\s*([A-Ga-g])([#b♯♭]?)(.*)$/.exec(String(c || "")); if (!m) return "";
  const root = m[1].toUpperCase() + (m[2] === "♯" ? "#" : m[2] === "♭" ? "b" : m[2]);
  let q = m[3].replace(/\(.*?\)/g, "").replace(/\/.*$/, "").trim().toLowerCase();
  let out = "";
  if (/^(maj7|ma7|maj9|ma9|Δ|△|maj13)/i.test(q)) out = "maj7";
  else if (/^(m7b5|ø|min7b5|-7b5)/.test(q) || /^(dim|o|°)/.test(q)) out = "dim";
  else if (/^(m7|min7|-7|m9|min9|m11)/.test(q)) out = "m7";
  else if (/^(m|min|-)/.test(q)) out = "m";
  else if (/^(sus2)/.test(q)) out = "sus2";
  else if (/^(sus|7sus|sus4)/.test(q)) out = /^7/.test(q) ? "7" : "sus4";
  else if (/^(7|9|11|13|dom)/.test(q)) out = "7";
  const flatName = { Db: "D♭", Eb: "E♭", Gb: "G♭", Ab: "A♭", Bb: "B♭", "D#": "E♭", "A#": "B♭", "G#": "A♭", "C#": "C#", "F#": "F#", Cb: "B", Fb: "E", "E#": "F", "B#": "C" };
  return (flatName[root] || root) + out;
}
async function scan(body) {
  const img = String(body.image || "");
  const mm = /^data:(image\/(jpeg|png|webp|gif));base64,(.+)$/.exec(img);
  if (!mm) return { ok: false, reason: "That picture didn't come through. Please try another photo." };
  if (mm[3].length > 6e6) return { ok: false, reason: "That picture is too big. Try a smaller photo or a screenshot." };
  const sys = `You read sheet music from photos for "The Music Studio". Transcribe ONLY the melody (the top line of the main staff) and the chord symbols written above it. Ignore lyrics completely, never output any words from the page except the title. Read carefully bar by bar: clef, key signature, time signature, each note's pitch (apply the key signature and any accidentals in the bar) and its length. Each full bar's beats must add up to the time signature. Return up to 48 bars. If the image is not sheet music or is too unclear to read, set ok to false and say what to fix.`;
  const data = await anthropic({
    model: MODEL, max_tokens: 8000, system: sys,
    tools: [SCAN_TOOL], tool_choice: { type: "tool", name: "lead_sheet" },
    messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: mm[1], data: mm[3] } }, { type: "text", text: "Read the melody and chord symbols from this sheet music." }] }]
  });
  const block = (data.content || []).find(b => b.type === "tool_use");
  const out = block && unstring(block.input);
  if (!out) throw new Error("bad_shape");
  if (out.ok === false || !Array.isArray(out.bars) || !out.bars.length) return { ok: false, reason: clip(out.reason, 200) || "I couldn't read music in that picture. Try a clearer, flatter photo of one page." };
  const bars = out.bars.slice(0, 48).map(b => ({
    chords: (Array.isArray(b.chords) ? b.chords : []).map(normChord).filter(Boolean).slice(0, 4),
    notes: (Array.isArray(b.notes) ? b.notes : []).slice(0, 32).map(n => ({ pitch: clip(n.pitch, 6), beats: Math.max(0.125, Math.min(8, +n.beats || 1)), tie: !!n.tie }))
  }));
  return { ok: true, title: clip(out.title, 80), keySignature: clip(out.keySignature, 4), timeSignature: clip(out.timeSignature, 6), clef: out.clef === "bass" ? "bass" : "treble", tempo: Math.max(0, Math.min(240, +out.tempo || 0)), pickupBeats: Math.max(0, +out.pickupBeats || 0), bars, truncated: !!out.truncated };
}


// ---------- Mr. Paul answers a question ----------
const TEACH_TOOL = {
  name: "teacher_answer",
  description: "Mr. Paul's short answer to the user's question.",
  input_schema: {
    type: "object",
    properties: {
      answer: { type: "string", description: "2 to 4 short sentences, warm and direct, like a good music teacher" },
      steps: { type: "array", maxItems: 4, items: { type: "string" }, description: "Optional: up to 4 short steps naming the exact buttons in The Music Studio" },
      word: { type: "string", description: "Optional: one music term the answer is about, e.g. Chorus, Harmony, Tempo" }
    },
    required: ["answer"]
  }
};
async function teacher(body) {
  const level = clip(body.level, 20) || "Basic";
  const sys = `You are Mr. Paul, the music teacher inside "The Music Studio", a web tool where people write songs on a staff, sing notes in, pick instruments, add chords, drums, lyrics and vocals, mix in the Control Room and download an MP3. Rooms: The Music Room (lessons), The Studio (notes, harmony, chords, bass, drums), The Vocal Room (lyrics, recording, background singers), Restyle, The Control Room (layers, build grid, mixing board, master), Save and download, Studio Talk (music words). Every screen has Undo at the bottom. Answer the user's question in plain words for their level (${level}): Basic = no theory words without explaining them; Advanced = theory terms are fine. Be direct and encouraging, like a confident teacher: tell them exactly what to do. If the question is not about music or this tool, say kindly that you only help with music and the studio. Never reproduce lyrics of existing songs or name copyrighted songs to copy.`;
  const user = `Screen: ${clip(body.screen, 20)}. Their current next step: ${clip(body.step, 200)}
Song summary (JSON): ${clip(JSON.stringify(body.song || {}), 2500)}
Question: "${clip(body.q, 240)}"`;
  const out = await tryTwice(m => callTool(sys, TEACH_TOOL, user, 700, j => typeof j.answer === "string" && j.answer.length > 0, m), FAST, MODEL);
  return { answer: clip(out.answer, 700), steps: (Array.isArray(out.steps) ? out.steps : []).slice(0, 4).map(x => clip(x, 140)), word: clip(out.word, 30) };
}


// ---------- Learn mode ----------
// compose { mood, level, ts } -> an original 8-measure tune full of music symbols to explore
// learnTips { song, level } -> 3 teaching ideas; learnSummary { song, versions, log, level, name } -> Mr. Paul's Music Lesson Summary
// learnAsk { q, song, level, context } -> an answer
const LKEYS = ["C major", "G major", "F major", "D major"];
const TEMPO_WORDS = ["Largo", "Adagio", "Andante", "Moderato", "Allegro", "Presto"];
const DURS = [4, 3, 2, 1.5, 1, 0.5];
function toMidi(n) {
  const m = /^([A-Ga-g])\s*([#b♯♭]?)\s*(\d)$/.exec(String(n || "").trim()); if (!m) return null;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()];
  const acc = m[2] === "#" || m[2] === "♯" ? 1 : m[2] === "b" || m[2] === "♭" ? -1 : 0;
  return (+m[3] + 1) * 12 + base + acc;
}
const snapD = d => { d = Number(d) || 1; return DURS.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a, 1); };
function cleanMeasures(arr, lo, hi) {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const m = Array.isArray(arr) && Array.isArray(arr[i]) ? arr[i] : [];
    const ns = m.slice(0, 12).map(x => {
      if (!x || typeof x !== "object") return null;
      const rest = /rest/i.test(String(x.n || "")); let p = rest ? null : toMidi(x.n);
      if (!rest && p == null) return null;
      if (p != null) { while (p < lo) p += 12; while (p > hi) p -= 12; }
      return { p, d: snapD(x.d), art: x.art === "stac" || x.art === "acc" ? x.art : "", tie: !!x.tie && p != null };
    }).filter(Boolean);
    out.push(ns.length ? ns : null);
  }
  return out;
}
const COMPOSE_TOOL = {
  name: "compose", description: "An original short piece of music written for learning, measure by measure.",
  input_schema: { type: "object", properties: {
    title: { type: "string" }, key: { type: "string", enum: LKEYS }, ts: { type: "integer", enum: [3, 4] }, tempoWord: { type: "string", enum: TEMPO_WORDS },
    chords: { type: "array", items: { type: "string" }, description: "8 chord names, one per measure, like F, Bb, C7, Dm" },
    melody: { type: "array", description: "8 measures; each is an array of notes {n:'F4' or 'rest', d: beats, art:'stac'|'acc'|'' , tie: true if tied to the next note}", items: { type: "array", items: { type: "object" } } },
    harmony: { type: "array", items: { type: "array", items: { type: "object" } } },
    bass: { type: "array", items: { type: "array", items: { type: "object" } } },
    dynamics: { type: "array", items: { type: "object" }, description: "[{m:1-8, b:beat from 0, v:'pp'|'p'|'mp'|'mf'|'f'|'ff'}]" },
    hairpins: { type: "array", items: { type: "object" }, description: "[{t:'cresc'|'decresc', m, b, tm, tb}]" },
    rit: { type: "integer", description: "measure number where ritardando starts, 6-8" },
    explain: { type: "string" } }, required: ["title", "key", "ts", "tempoWord", "chords", "melody"] }
};
async function compose(body) {
  const level = clip(body.level, 20) || "Basic", mood = clip(body.mood, 40) || "happy", ts = body.ts === 3 ? 3 : 4;
  const sys = `You are Mr. Paul, a music teacher. You compose short ORIGINAL pieces for students to study in an interactive music class. Never copy or imitate an existing song or melody.
Write exactly 8 measures in ${ts}/4 time. Measures 1-4 are part A (it will be repeated), measures 5-8 are part B.
Every measure must add up to exactly ${ts} beats in every part. Allowed note lengths in beats: 4 (whole, only in 4/4), 3 (dotted half), 2 (half), 1.5 (dotted quarter), 1 (quarter), 0.5 (eighth). Count carefully.
Notes are written like F4, Bb4, C#5 (middle C is C4), or "rest". Melody range C4 to A5. Harmony range C4 to A4. Bass range E2 to C4.
The key must be one of: ${LKEYS.join(", ")}. Use simple chords that fit the key, one per measure. End part B on the home note (the tonic) as a long note.
So the student can explore many symbols, include in the melody: at least 2 staccato notes (art:"stac"), 1 accented note (art:"acc"), 1 tie (tie:true on the first of two same-pitch notes), 1 dotted note, at least 2 eighth notes, 1 rest, and if it sounds good 1 accidental. Give the harmony and bass simple half or whole notes that fit the chords.
Dynamics: start with a soft or medium marking, include at least 3 markings and one crescendo and one decrescendo hairpin. Add a ritardando near the end.
Mood: ${mood}. Pick a tempo word that fits the mood. Give it a short original title. "explain" is 1-2 friendly sentences on how you built it, for a ${level} student.`;
  const out = await tryTwice(m => callTool(sys, COMPOSE_TOOL, `Compose the piece. Mood: ${mood}.`, 3500, j => Array.isArray(j.melody) && j.melody.length >= 6, m), MODEL, MODEL);
  const key = LKEYS.includes(out.key) ? out.key : "C major";
  const chords = (Array.isArray(out.chords) ? out.chords : []).slice(0, 8).map(c => String(c || "").trim().replace(/♭/g, "b").replace(/♯/g, "#")).map(c => /^[A-G][b#]?(m|maj7|m7|7|dim|sus4|sus2|6)?$/.test(c) ? c : "");
  while (chords.length < 8) chords.push("");
  const dyn = (Array.isArray(out.dynamics) ? out.dynamics : []).filter(x => x && ["pp", "p", "mp", "mf", "f", "ff"].includes(x.v)).slice(0, 8).map(x => ({ m: Math.max(0, Math.min(7, (x.m | 0) - 1)), b: Math.max(0, Math.min(ts - 0.5, Number(x.b) || 0)), v: x.v }));
  const hair = (Array.isArray(out.hairpins) ? out.hairpins : []).filter(x => x && (x.t === "cresc" || x.t === "decresc")).slice(0, 4).map(x => ({ t: x.t, m: Math.max(0, Math.min(7, (x.m | 0) - 1)), b: Math.max(0, Math.min(ts, Number(x.b) || 0)), tm: Math.max(0, Math.min(7, ((x.tm || x.m) | 0) - 1)), tb: Math.max(0, Math.min(ts, Number(x.tb) || ts)) }));
  return {
    title: clip(out.title, 60) || "A New Tune", key, ts: out.ts === 3 ? 3 : ts, tempoWord: TEMPO_WORDS.includes(out.tempoWord) ? out.tempoWord : "Moderato", chords,
    mel: cleanMeasures(out.melody, 60, 81), har: cleanMeasures(out.harmony, 57, 72), bas: cleanMeasures(out.bass, 40, 60),
    dyn, hair, rit: out.rit ? Math.max(5, Math.min(7, (out.rit | 0) - 1)) : 6, explain: clip(out.explain, 400)
  };
}
const TIPS_TOOL = { name: "tips", description: "Three teaching ideas, each with an action the app can do for the student", input_schema: { type: "object", properties: { ideas: { type: "array", items: { type: "object", properties: {
  label: { type: "string" }, why: { type: "string" },
  action: { type: "object", properties: { type: { type: "string", enum: ["art", "len", "pitch", "style", "tempo", "inst", "none"] }, staff: { type: "string", enum: ["mel", "har", "bas"] }, m: { type: "integer" }, i: { type: "integer" }, value: { type: "string" } }, required: ["type"], description: "What 'Do it for me' does. type: art (staccato/accent on one note or a whole measure), len (change one note's length), pitch (change one note), style, tempo, inst, or none. staff: mel|har|bas. m: measure 1-8. i: note number in that measure starting at 1 (leave out for the whole measure). value: for art 'stac'|'acc'|'none'; for len beats (0.5,1,1.5,2,3,4); for pitch a note like 'G5'; for style one of Classical, Pop, Jazz, Rock, Country, Latin, Blues, R&B, Reggae, Hip-Hop; for tempo one of Largo, Adagio, Andante, Moderato, Allegro, Presto; for inst an instrument name." }
  }, required: ["label", "why", "action"] } } }, required: ["ideas"] } };
const LSTYLE_NAMES = ["Classical", "Pop", "Jazz", "Rock", "Country", "Latin", "Blues", "R&B", "Reggae", "Hip-Hop"];
function cleanAction(a) {
  if (!a || typeof a !== "object") return null;
  const ALIAS = { staccato: "stac", accent: "acc", accents: "acc", remove: "none", melody: "mel", harmony: "har", bass: "bas" };
  a = Object.assign({}, a); ["value", "staff"].forEach(k => { const v = String(a[k] == null ? "" : a[k]).trim(); if (ALIAS[v.toLowerCase()]) a[k] = ALIAS[v.toLowerCase()]; });
  const t = String(a.type || ""), staff = ["mel", "har", "bas"].includes(a.staff) ? a.staff : "mel", m = Math.max(1, Math.min(8, a.m | 0 || 1)), i = a.i ? Math.max(1, a.i | 0) : 0;
  if (t === "art" && ["stac", "acc", "none"].includes(a.value)) return { type: t, staff, m, i, value: a.value };
  if (t === "len" && DURS.includes(Number(a.value)) && i) return { type: t, staff, m, i, value: Number(a.value) };
  if (t === "pitch" && toMidi(a.value) != null && i) return { type: t, staff, m, i, value: toMidi(a.value) };
  if (t === "style" && LSTYLE_NAMES.includes(a.value)) return { type: t, value: a.value };
  if (t === "tempo" && TEMPO_WORDS.includes(a.value)) return { type: t, value: a.value };
  if (t === "inst" && INSTRUMENTS.includes(a.value)) return { type: t, staff, value: a.value };
  return null;
}
async function learnTips(body) {
  const level = clip(body.level, 20) || "Basic";
  const sys = `You are Mr. Paul, a warm music teacher. A ${level} student is exploring a short piece in Learn mode. They can move, add and remove notes, change note lengths, add staccato or accents, change instruments, styles and tempo.
Give exactly 3 different, specific ideas they can try right now on THIS piece, each a short instruction (under 14 words) naming the measure and what to change, plus a one-sentence "why" that teaches a music idea with the music word in **bold**. Plain English for Basic.
Give each idea an "action" so the app can do it for them. Measures and note numbers refer to the piece as given (notes are numbered from 1 in each measure). Every idea must be ONE action: one note's length or pitch, staccato or accent on one note or a whole measure, a style, a tempo word, or one staff's instrument. Only use actions that exactly match the label, and name the exact note number in the label (for example "note 2 of measure 6"), never "the last note" or "notes 2 and 3".`;
  const out = await tryTwice(m => callTool(sys, TIPS_TOOL, "The piece: " + clip(JSON.stringify(body.song || {}), 3500), 1200, j => Array.isArray(j.ideas) && j.ideas.length > 0, m), FAST, MODEL);
  return { ideas: out.ideas.slice(0, 3).map(x => ({ label: clip(x.label, 120), why: clip(x.why, 220), action: cleanAction(x.action) })) };
}
// fillMeasure { key, ts, chord, prev, next, level, mood } -> 3 melody options for one measure, each exactly ts beats
const FILL_TOOL = { name: "options", description: "Three melody options for one measure", input_schema: { type: "object", properties: { options: { type: "array", items: { type: "object", properties: {
  label: { type: "string" }, why: { type: "string" }, notes: { type: "array", items: { type: "object" }, description: "notes {n:'E5' or 'rest', d: beats}" } }, required: ["label", "notes"] } } }, required: ["options"] } };
function fitBeats(ns, ts) {
  const out = []; let acc = 0;
  for (const x of ns) { if (acc >= ts - 1e-6) break; const room = ts - acc; const d = Math.min(x.d, room); const dd = DURS.find(v => v <= d + 1e-6) || 0.5; out.push({ p: x.p, d: Math.min(dd, room) }); acc += Math.min(dd, room); }
  let left = ts - acc; DURS.forEach(v => { while (left >= v - 1e-6) { out.push({ p: null, d: v }); left -= v; } });
  return out;
}
async function fillMeasure(body) {
  const level = clip(body.level, 20) || "Basic", ts = body.ts === 3 ? 3 : 4, key = clip(body.key, 20) || "C major", chord = clip(body.chord, 12);
  const sys = `You are Mr. Paul, a music teacher helping a ${level} student who is stuck on one measure of their own song. Write 3 different ORIGINAL melody options for that one measure.
Key: ${key}. Time: ${ts}/4, so each option must add up to exactly ${ts} beats. Allowed lengths: 4, 3, 2, 1.5, 1, 0.5 beats. Notes like E5, F#4 (middle C is C4), range C4 to A5, or "rest".
${chord ? `The chord in this measure is ${chord}: lean on its notes, especially on beat 1.` : ""} Connect smoothly from the notes before it and lead into the notes after it.
Option 1 "Simple": calm, mostly steps and longer notes. Option 2 "Busier": more rhythm, some eighth notes. Option 3 "Surprise": a leap or an unexpected rhythm that still fits.
"why" is one short sentence teaching what the option does, with the music word in **bold**.`;
  const user = `Notes before this measure: ${clip(JSON.stringify(body.prev || []), 400)}\nNotes after: ${clip(JSON.stringify(body.next || []), 400)}`;
  const out = await tryTwice(m => callTool(sys, FILL_TOOL, user, 1400, j => Array.isArray(j.options) && j.options.length > 0, m), FAST, MODEL);
  return { options: out.options.slice(0, 3).map(o => {
    let ns = (Array.isArray(o.notes) ? o.notes : []).map(x => { if (!x || typeof x !== "object") return null; const rest = /rest/i.test(String(x.n || "")); let p = rest ? null : toMidi(x.n); if (!rest && p == null) return null; if (p != null) { while (p < 60) p += 12; while (p > 81) p -= 12; } return { p, d: snapD(x.d) }; }).filter(Boolean);
    return { label: clip(o.label, 40) || "Option", why: clip(o.why, 200), notes: fitBeats(ns, ts) };
  }).filter(o => o.notes.some(x => x.p != null)) };
}
const SUM_TOOL = { name: "summary", description: "Music lesson summary", input_schema: { type: "object", properties: {
  greeting: { type: "string" }, aboutSong: { type: "string" }, journey: { type: "array", items: { type: "object", properties: { n: { type: "integer" }, lesson: { type: "string" } } } },
  learned: { type: "string" }, terms: { type: "array", items: { type: "object", properties: { term: { type: "string" }, def: { type: "string" } } } },
  tryNext: { type: "array", items: { type: "string" } }, closing: { type: "string" } }, required: ["greeting", "aboutSong", "terms"] } };
async function learnSummary(body) {
  const level = clip(body.level, 20) || "Basic", name = clip(body.name, 40);
  const sys = `You are Mr. Paul, a warm music teacher. Write a student's Music Lesson Summary for today's Learn mode class: a teacher's note, full and generous (about twice as long as a normal note), specific to what they did. Plain English for a ${level} student, with key music words in **bold**.
Return: greeting (2-3 sentences${name ? ", using the name " + name : ""}), aboutSong (4-6 sentences: the key, time signature, tempo, style and what makes the piece work), journey (one entry per saved version, 2-3 sentences each on what it shows and what it taught), learned (4-6 sentences on what their changes taught them), terms (6-8 music words from today with plain-English definitions), tryNext (4 short ideas for next time), closing (1-2 encouraging sentences).`;
  const user = `The piece: ${clip(JSON.stringify(body.song || {}), 2500)}\nSaved versions: ${clip(JSON.stringify(body.versions || []), 800)}\nWhat they changed today: ${clip(JSON.stringify(body.log || []), 1500)}`;
  const out = await tryTwice(m => callTool(sys, SUM_TOOL, user, 3200, j => typeof j.greeting === "string", m), MODEL, MODEL);
  return { greeting: clip(out.greeting, 500), aboutSong: clip(out.aboutSong, 1200), journey: (Array.isArray(out.journey) ? out.journey : []).slice(0, 6).map(j => ({ n: j.n | 0, lesson: clip(j.lesson, 500) })),
    learned: clip(out.learned, 1200), terms: (Array.isArray(out.terms) ? out.terms : []).slice(0, 8).map(t => ({ term: clip(t.term, 40), def: clip(t.def, 240) })),
    tryNext: (Array.isArray(out.tryNext) ? out.tryNext : []).slice(0, 4).map(x => clip(x, 160)), closing: clip(out.closing, 300) };
}
async function learnAsk(body) {
  const level = clip(body.level, 20) || "Basic";
  const sys = `You are Mr. Paul, a warm music teacher in Learn mode of The Music Studio. Answer the ${level} student's question in 2-6 short sentences, plain English, music words in **bold**. Stay on music and the piece. If you need more detail to answer well, ask one short clarifying question instead.`;
  const out = await tryTwice(m => callTool(sys, TEACH_TOOL, `The piece: ${clip(JSON.stringify(body.song || {}), 2500)}\nThey are looking at: ${clip(body.context, 300)}\nQuestion: "${clip(body.q, 300)}"`, 700, j => typeof j.answer === "string" && j.answer.length > 0, m), FAST, MODEL);
  return { answer: clip(out.answer, 900) };
}

// ---------- handler ----------
module.exports = async (req, res) => {
  if (!(await require("./_lwgate")(req, res, "music-studio"))) return;
  if (!allowedRequest(req)) return blockRequest(res);
  if (req.method === "GET") return res.json({ ok: true, anthropic_key_set: !!process.env.ANTHROPIC_API_KEY, model: MODEL, fast_model: FAST });
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "missing_key", message: "The AI helper isn't set up yet." });
  if (limited(req)) return res.status(429).json({ error: "slow_down", message: "That's a lot of ideas for one hour! Take a short break and come back soon." });
  const body = req.body || {};
  try {
    if (body.part === "suggest") return res.json(await suggest(body));
    if (body.part === "lyrics") return res.json(await lyrics(body));
    if (body.part === "brief") return res.json(await brief(body));
    if (body.part === "teacher") return res.json(await teacher(body));
    if (body.part === "compose") return res.json(await compose(body));
    if (body.part === "learnTips") return res.json(await learnTips(body));
    if (body.part === "learnSummary") return res.json(await learnSummary(body));
    if (body.part === "learnAsk") return res.json(await learnAsk(body));
    if (body.part === "fillMeasure") return res.json(await fillMeasure(body));
    if (body.part === "scan") { if (scanLimited(req)) return res.status(429).json({ error: "slow_down", message: "That's a lot of scans for one hour. Take a short break and try again soon." }); return res.json(await scan(body)); }
    return res.status(400).json({ error: "unknown_part" });
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: "failed", detail: String(e && e.message || e).slice(0, 160), message: "The AI helper lost its place. Please try again." });
  }
};

// ---------- website lock ----------
// Only answer this tool's own pages and Paul's websites, so nobody else can run it on his credits.
// Add more sites in Vercel with an ALLOWED_SITES setting (comma separated); set LOCK_OFF to 1 to switch the lock off.
function allowedRequest(req) {
  if (String(process.env.LOCK_OFF || "") === "1") return true;
  const sites = ["nusparkpublishing.com", "nusparkmarketing.com", "nusparklearnwow.com"]
    .concat(String(process.env.ALLOWED_SITES || "").split(",").map(s => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter(Boolean));
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase().split(":")[0];
  const ok = u => {
    try {
      const h = new URL(u).hostname.toLowerCase();
      return h === host || h === "localhost" || h === "127.0.0.1" || sites.some(d => h === d || h.endsWith("." + d));
    } catch (e) { return false; }
  };
  const origin = req.headers.origin, ref = req.headers.referer || req.headers.referrer;
  if (origin && origin !== "null") return ok(origin);
  if (ref) return ok(ref);
  return req.method === "GET";
}
function blockRequest(res) {
  res.statusCode = 403;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ error: "not_allowed", message: "This tool only works on NuSpark websites." }));
}
