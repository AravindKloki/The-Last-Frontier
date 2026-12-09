// Applies the script of record (script_data.js, generated from docs/script_localized.md) over the game's built-in
// dialogue, cutscene captions and barks: English text, Tamil text and voice direction for every line.
// Lines are matched by position inside each scene, so conditions, branches and actions stay where the game keeps them.
import { DIALOGUE, BARKS } from './data.js';
import './story.js';
import './life.js';
import { SCENES } from './cutscene.js';
import { addTA, TA } from './i18n.js';
import { splitSpeaker, DIR } from './voice.js';
import { SCRIPT } from './script_data.js';

// English line -> voice direction ("[Quiet, raspy, weary]"), used by voice playback and the voice-line export
export const DIRECTION = DIR;
const ta = {};
const put = (en, t, dir) => { if (!en) return; if (t) ta[en] = t; if (dir) DIRECTION[en] = dir.replace(/^\[|\]$/g, ''); };

for (const [id, s] of Object.entries(SCRIPT.nodes)) {
  const n = DIALOGUE[id]; if (!n) continue;
  (n.lines || []).forEach((l, i) => { const L = s.lines[i]; if (!L?.en) return; l[1] = L.en; put(L.en, L.ta, L.dir); });
  (n.choices || []).forEach((c, i) => { const C = s.choices[i]; if (!C?.en) return; c.t = C.en; put(C.en, C.ta); });
}
for (const [id, groups] of Object.entries(SCRIPT.barks)) {
  const b = BARKS[id]; if (!b) continue;
  for (const [g, list] of Object.entries(groups)) {
    const dst = Array.isArray(b) ? b : b[g]; if (!dst) continue;
    list.forEach((L, i) => { if (L.en && i < dst.length) { dst[i] = L.en; put(L.en, L.ta, L.dir); } });
  }
}
// cutscene captions are "Speaker: line" (or bare narration); keep each caption's speaker prefix and its Tamil prefix
for (const [id, list] of Object.entries(SCRIPT.scenes)) {
  const make = SCENES[id]; if (!make) continue;
  SCENES[id] = (...a) => {
    const s = make(...a); let i = 0;
    for (const sh of s?.shots || []) {
      if (!sh.cap) continue; const L = list[i++]; if (!L?.en) continue;
      // the epilogue's last line changes with the ending: the script carries only the default (Shutdown) wording
      if (id === 'epilogue' && i === 2 && !/quiet again/.test(sh.cap)) continue;
      const [who] = splitSpeaker(sh.cap), [taWho] = splitSpeaker(TA[sh.cap] || '');
      const cap = who ? `${who}: ${L.en}` : L.en;
      if (L.ta) TA[cap] = who && taWho ? `${taWho}: ${L.ta}` : L.ta;
      put(L.en, '', L.dir); sh.cap = cap;
    }
    return s;
  };
}
addTA(ta);
