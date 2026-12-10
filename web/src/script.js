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
// extra idle lines for the townsfolk, lawmen, settlers, Dry Creek, Saint Creek and the North (voiced; see assets/voice/ta)
const MORE_BARKS = {
  town: [["Water's been low at the trough. Blackwell's dams, I reckon.", 'தொட்டியில தண்ணி குறைஞ்சு போச்சு. பிளாக்வெல் அணை கட்டினதாலதான்னு நினைக்கிறேன்.'],
    ["Silas says the stew's fresh today. Silas says that every day.", 'இன்னிக்கு குழம்பு புதுசுன்னு சைலஸ் சொல்றார். அவர் தினமும் அதையேதான் சொல்றார்.'],
    ["Mind the boardwalk, Carter. Third plank's loose.", 'நடைபாதையைப் பாத்து நட, கார்ட்டர். மூணாவது பலகை ஆடுது.']],
  law: [['Holster it in town, Carter. Rules are rules.', 'ஊருக்குள்ள துப்பாக்கியை உறையில வெச்சுக்கோ, கார்ட்டர். விதின்னா விதிதான்.'],
    ['Saw riders on the ridge last night. Keep your eyes open.', 'நேத்து ராத்திரி மலைமுகட்டுல குதிரைக்காரங்களைப் பாத்தேன். கண்ணைத் திறந்து வெச்சுக்கோ.']],
  settler: [['The corn came up this year. First time since the wells went dry.', 'இந்த வருஷம் சோளம் முளைச்சிருக்கு. கிணறு வத்தினதுக்கப்புறம் இதுதான் முதல் தடவை.'],
    ["We share what we have here. Sit, if you're hungry.", 'இங்கே இருக்கிறதைப் பகிர்ந்துக்குவோம். பசிச்சா உக்காரு.'],
    ['My boy wants to ride like you. I told him to learn to plough first.', 'என் பையன் உன்னை மாதிரி குதிரை ஓட்டணும்னு ஆசைப்படுறான். முதல்ல ஏர் உழக் கத்துக்கச் சொன்னேன்.']],
  drycreek: [['Dry Creek pays its debts, stranger. In lead, mostly.', 'டிரை க்ரீக் கடனைத் தீர்த்துடும், அந்நியனே. பெரும்பாலும் தோட்டாவுல.'],
    ['Keep walking. Nothing to see here but dust.', 'நடந்துக்கிட்டே இரு. இங்கே பாக்க புழுதியைத் தவிர ஒண்ணும் இல்லை.']],
  city: [['Smile. The towers are always watching.', 'சிரி. கோபுரங்க எப்பவுமே பாத்துக்கிட்டு இருக்கு.'],
    ["Rent's up again. Blackwell says it's for our safety.", 'வாடகை மறுபடியும் ஏறிடுச்சு. நம்ம பாதுகாப்புக்காகன்னு பிளாக்வெல் சொல்றாங்க.'],
    ["Boots like that, you're from the valley. Keep your head down.", 'இப்படி பூட்ஸ் போட்டிருக்கேன்னா நீ பள்ளத்தாக்குக்காரன். தலையைக் குனிஞ்சே போ.']],
  north: [['Snow is coming early. The pines always know first.', 'பனி சீக்கிரமே வருது. பைன் மரங்களுக்குத்தான் முதல்ல தெரியும்.'],
    ['Leave the machines in the valley, friend. Up here we keep warm with wood.', 'இயந்திரங்களைப் பள்ளத்தாக்குலயே விட்டுடு, நண்பா. இங்கே விறகுதான் எங்களுக்குச் சூடு.'],
    ["The wind talks at night. Don't answer it.", 'ராத்திரியில காத்து பேசும். பதில் சொல்லாதே.']],
};
for (const [id, list] of Object.entries(MORE_BARKS)) { const b = BARKS[id]; if (!b) continue; for (const [en, t] of list) { (Array.isArray(b) ? b : b.any).push(en); put(en, t); } }
// lines spoken outside the script of record
put('Silas: Beans, cornbread and a slab of beef. Eat up, Carter.', 'சைலஸ்: பீன்ஸ், சோள ரொட்டி, ஒரு பெரிய மாட்டிறைச்சித் துண்டு. நல்லா சாப்பிடு, கார்ட்டர்.');
addTA(ta);
