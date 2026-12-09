// Script export for recording voices: every spoken line (dialogue, barks, cutscene captions) with its clip id,
// speaker, English text and Tamil text. Run G.exportVoiceLines() in the browser console; it downloads
// voice-lines.json. Feed it to a voice model (or actors), save clips as assets/voice/<lang>/<id>.mp3 and list the ids
// in assets/voice/manifest.json. See README "Recording voices".
import { G } from './util.js';
import { DIALOGUE, BARKS, NAMES } from './data.js';
import { SCENES } from './cutscene.js';
import { tr } from './i18n.js';
import { lineId, splitSpeaker, DIR } from './voice.js';

export function collectLines() {
  const out = new Map();
  const add = (speaker, en, ta) => {
    if (!en || typeof en !== 'string') return;
    const id = lineId(en); if (out.has(id)) return;
    out.set(id, { id, speaker: NAMES?.[speaker] || speaker || 'narrator', en, ta: ta || tr(en), dir: DIR[en] || '' });
  };
  for (const n of Object.values(DIALOGUE)) for (const l of n.lines || []) add(l[0], l[1]);
  for (const [k, b] of Object.entries(BARKS)) for (const list of Array.isArray(b) ? [b] : Object.values(b)) for (const l of list) add(k, l);
  for (const [k, fn] of Object.entries(SCENES)) {
    let s = null; try { s = fn(); } catch { continue; }
    for (const sh of s?.shots || []) if (sh.cap) { const [who, line] = splitSpeaker(sh.cap), [, taLine] = splitSpeaker(tr(sh.cap)); add((who || 'narrator').toLowerCase(), line, taLine); }
  }
  return [...out.values()];
}
export function exportVoiceLines() {
  const lines = collectLines();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ count: lines.length, lines }, null, 1)], { type: 'application/json' }));
  a.download = 'voice-lines.json'; a.click();
  return lines.length;
}
G.exportVoiceLines = exportVoiceLines;
