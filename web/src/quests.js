// Quest state machine, condition/action language, dialogue runner, inventory and world-state flags.
import { G, clamp, emit } from './util.js';
import { QUESTS, DIALOGUE, ITEMS, NAMES } from './data.js';
import { LOC } from './world.js';
import { sfx } from './audio.js';
import { clockText } from './env.js';
import { tr } from './i18n.js';

export function cond(s) {
  if (!s) return true;
  return s.split('&').every((raw) => {
    let c = raw.trim(), neg = false, r = false;
    if (c[0] === '!') { neg = true; c = c.slice(1); }
    if (c === 'bounty') r = G.bounty > 0;
    else if (c.startsWith('f:')) r = !!G.flags[c.slice(2)];
    else if (c.startsWith('q:')) { const [, id, st] = c.split(':'); const q = G.quests[id]; r = !!q && q.state === 'active' && q.stage === +st; }
    else if (c.startsWith('done:')) r = G.quests[c.slice(5)]?.state === 'done';
    else if (c.startsWith('started:')) r = !!G.quests[c.slice(8)];
    else if (c.startsWith('money>=')) { const v = c.slice(7); r = G.money >= (v === 'bounty' ? G.bounty : +v); }
    else if (c.startsWith('item:')) r = (G.inv[c.slice(5)] || 0) > 0;
    return neg ? !r : r;
  });
}
const fill = (t) => tr(t).replace(/\{bounty\}/g, G.bounty);

export function journal(text) { G.journal.unshift({ text, time: clockText() }); }
export function setFlag(k, v = true) {
  G.flags[k] = v; emit('flag', k);
  if (k === 'mercer_ruined' && v) { G.after.push(() => { G.ent.dismiss('abe'); if (G.mercerSaleSign) G.mercerSaleSign.visible = true; }); journal('Abe Mercer left the valley. A Blackwell "For Sale" sign stands at his gate.'); }
  if (k.startsWith('shard_')) {
    const n = Object.keys(G.flags).filter((f) => f.startsWith('shard_') && G.flags[f]).length;
    G.ui.toast(`Silence Archive ${n}/4 recovered`);
    if (n === 4 && !G.flags.archive_complete) { G.flags.archive_complete = true; G.ui.toast('Archive complete — the truth about the Great Silence is yours.', 'big'); journal('All four Silence Archive records found. ORACLE did not choose the collapse. Someone ordered it. (Secret ending progress)'); }
  }
}
export function addItem(id, n = 1) {
  G.inv[id] = (G.inv[id] || 0) + n;
  if (G.inv[id] <= 0) delete G.inv[id];
  const it = ITEMS[id];
  G.ui.toast(`${n > 0 ? '+' : ''}${n} ${it ? it.name : id}`);
  if (it && it.doc && n > 0) G.after.push(() => G.ui.showDoc(it.doc));
}

export function act(list) { for (const a of list || []) doAct(a); }
function doAct([k, ...p]) {
  const P = G.player;
  switch (k) {
    case 'flag': setFlag(p[0], p.length > 1 ? p[1] : true); break;
    case 'money': G.money = Math.max(0, G.money + p[0]); G.ui.toast(`${p[0] > 0 ? '+' : ''}${p[0]} FC`); sfx('coin'); break;
    case 'item': addItem(p[0], p[1]); break;
    case 'ammo': P.ammo[p[0]].reserve += p[1]; G.ui.toast(`+${p[1]} ${p[0]} rounds`); break;
    case 'rep': G.rep = clamp(G.rep + p[0], -100, 100); G.ui.toast(`Blackwood reputation ${p[0] > 0 ? '+' : ''}${p[0]}`); break;
    case 'start': startQuest(p[0]); break;
    case 'complete': completeQuest(p[0]); break;
    case 'note': G.ui.toast(p[0]); break;
    case 'journal': journal(p[0]); break;
    case 'sync': G.after.push(() => G.ent.syncNow()); G.ent.syncNow(); break;
    case 'train': emit('train'); break;
    case 'count': G.flags[p[0]] = (G.flags[p[0]] || 0) + (p[1] ?? 1); emit('flag', p[0]); break;
    case 'if': if (cond(p[0])) act(p[1]); break;
    case 'hostile': G.ent.setHostile(p[0]); break;
    case 'dismiss': G.after.push(() => G.ent.dismiss(p[0])); break;
    case 'kill': G.after.push(() => G.ent.kill(p[0], true)); break;
    case 'shop': G.after.push(() => G.ui.openShop(p[0])); break;
    case 'duel': G.after.push(() => P.startDuel()); break;
    case 'travel': G.after.push(() => P.fastTravel(p[0])); break;
    case 'upgrade': G.flags.saddle = true; G.ui.toast('Upgrade: Mercer saddle — horse stamina +40%'); break;
    case 'chapterEnd': G.after.push(() => G.ui.chapterEnd(p[0])); break;
    case 'timer': G.timer = { t: p[0], id: p[1] }; break;
    case 'timerStop': G.timer = null; break;
    case 'spawnWolves': G.ent.spawnWolves(); break;
    case 'freeHorses': G.ent.freeHorses(); break;
    case 'removeHorses': G.ent.removeHorses(); break;
    case 'payBounty': G.money -= G.bounty; G.bounty = 0; G.wanted = 0; G.ent.calmLaw(); G.ui.toast('Fine paid. Your slate is clean.'); break;
    case 'stationOutcome':
      if (G.flags.hollis_saved) { G.flags.station_open = true; journal('Hollis Grey lives. The telegraph proves Blackwell forged your desertion warrant. The station handcar now runs to Blackwood (fast travel).'); G.ui.toast('Fast travel unlocked: Old Pine Station ⇄ Blackwood'); }
      else journal('Hollis Grey died at his telegraph key. Old Pine Station is silent for good.');
      break;
  }
}

export function startQuest(id) {
  if (G.quests[id]) return;
  const q = QUESTS[id]; G.quests[id] = { state: 'active', stage: -1 };
  G.ui.toast(`${q.kind === 'main' ? 'Main story' : 'Side story'} — ${q.title}`, 'quest'); sfx('quest');
  journal(`${q.title}: ${q.desc}`);
  if (!G.tracked || q.kind === 'main' || G.quests[G.tracked]?.state !== 'active') G.tracked = id;
  enterStage(id, 0);
}
function enterStage(id, i) {
  const q = QUESTS[id], s = G.quests[id];
  if (i >= q.stages.length) return completeQuest(id);
  s.stage = i; const st = q.stages[i];
  if (st.skipIf && cond(st.skipIf)) return enterStage(id, i + 1);
  act(st.start);
  emit('objective');
}
export function completeQuest(id) {
  const s = G.quests[id] || (G.quests[id] = { stage: 0 });
  if (s.state === 'done') return;
  s.state = 'done';
  const q = QUESTS[id];
  G.ui.toast(`Completed — ${q.title}`, 'quest'); sfx('quest');
  act(q.done);
  if (G.tracked === id) { const next = Object.keys(G.quests).filter((k) => G.quests[k].state === 'active').sort((a, b) => (QUESTS[a].kind === 'main' ? -1 : 1) - (QUESTS[b].kind === 'main' ? -1 : 1)); G.tracked = next[0] || null; }
  emit('objective'); emit('save');
}
function objMet(o) {
  const P = G.player;
  if (o.reach) { const L = LOC[o.reach]; return Math.hypot(P.pos.x - L.x, P.pos.z - L.z) < (o.r ?? L.r + 10); }
  if (o.far) { const L = LOC[o.far[0]]; return Math.hypot(P.pos.x - L.x, P.pos.z - L.z) > o.far[1]; }
  if (o.n) return (G.flags[o.n[0]] || 0) >= o.n[1];
  if (o.flag) return !!G.flags[o.flag];
  if (o.clear) return G.ent.groupCleared(o.clear);
  if (o.herd) return G.ent.herdHome();
  if (o.any) return o.any.some(objMet);
  return false;
}
let qt = 0;
export function updateQuests(dt) {
  if (G.timer) {
    G.timer.t -= dt;
    if (G.timer.id === 'train' && G.timer.t < 95 && !G.flags.sab_wave) { setFlag('sab_wave'); G.ent.syncNow(); G.ui.toast('More saboteurs riding in from the east!', 'bad'); }
    if (G.timer.t <= 0) {
      if (G.timer.id === 'hollis') { setFlag('hollis_dead'); G.ent.kill('hollis', true); G.ui.toast('Hollis Grey has died.', 'big'); sfx('fail'); }
      if (G.timer.id === 'train') { setFlag('train_coming'); G.ui.toast('The train whistle — it is here!', 'big'); }
      G.timer = null;
    }
  }
  if ((qt -= dt) > 0) return; qt = 0.25;
  for (const id in G.quests) {
    const s = G.quests[id]; if (s.state !== 'active' || s.stage < 0) continue;
    const st = QUESTS[id].stages[s.stage];
    if (st && objMet(st.obj)) { G.ui.toast(`✓ ${st.text}`); enterStage(id, s.stage + 1); emit('save'); }
  }
}
export function currentObjective() {
  const id = G.tracked; if (!id || G.quests[id]?.state !== 'active') return null;
  const q = QUESTS[id], st = q.stages[G.quests[id].stage];
  return st ? { id, title: q.title, kind: q.kind, text: st.text.replace(/\{(\w+)\}/g, (_, k) => G.flags[k] || 0), target: st.target } : null;
}

// ---------------- dialogue ----------------
export function startDialogue(nodeId, npc) {
  G.dlg = { npc, node: null, start: nodeId }; G.mode = 'dialogue'; G.ui.dialogueOpen(npc);
  gotoNode(nodeId);
}
function gotoNode(id) {
  const n = DIALOGUE[id]; if (!n) return endDialogue();
  G.dlg.node = n; G.dlg.lines = n.lines.filter((l) => cond(l[2])); G.dlg.i = 0;
  showLine();
}
function showLine() {
  const d = G.dlg, l = d.lines[d.i];
  if (l) { G.ui.dialogueLine(tr(NAMES[l[0]] || l[0]), fill(l[1]), l[0] === 'elias', l[1].replace(/\{bounty\}/g, G.bounty), NAMES[l[0]] || l[0]); sfx('ui'); return; }
  const n = d.node;
  if (n.choices) {
    d.choices = n.choices.filter((c) => cond(c.if));
    G.ui.dialogueChoices(d.choices.map((c) => fill(c.t)));
    return;
  }
  act(n.a);
  if (n.next) gotoNode(n.next); else endDialogue();
}
export function dialogueAdvance() { const d = G.dlg; if (!d || d.choices) return; d.i++; showLine(); }
export function dialogueChoose(i) {
  const d = G.dlg, c = d && d.choices && d.choices[i]; if (!c) return;
  d.choices = null; sfx('ui');
  act(c.a);
  if (c.next) gotoNode(c.next); else endDialogue();
}
export function endDialogue() {
  G.dlg = null; G.ui.dialogueClose();
  if (G.mode === 'dialogue') G.mode = 'play';
  runAfter(); emit('objective');
}
export function runAfter() { const a = G.after.splice(0); for (const f of a) f(); }
