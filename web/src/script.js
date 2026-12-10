// Applies the script of record (script_data.js, generated from docs/script_localized.md) over the game's built-in
// dialogue, cutscene captions and barks: English text, Tamil text and voice direction for every line.
// Lines are matched by position inside each scene, so conditions, branches and actions stay where the game keeps them.
import { DIALOGUE, BARKS } from './data.js';
import './story.js';
import './life.js';
import { SCENES } from './cutscene.js';
import { addTA, TA } from './i18n.js';
import { splitSpeaker, DIR, TA_F } from './voice.js';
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
// [English, Tamil (man), Tamil (woman, or null when the same), voice direction]
const MORE_BARKS = {
  town: [
    ["Water's barely a trickle at the trough again... Has to be Blackwell's damn dams upstream.", "தொட்டியில தண்ணி சொட்டுச் சொட்டாத்தான் வருது... மேல பிளாக்வெல்காரங்க அணை போட்ட வேலைதான் இது.", "தொட்டியில தண்ணி பாதியா வத்திப் போச்சு... மேல பிளாக்வெல்காரங்க அணை கட்டுன வேலையாதான் இருக்கும்.", "Weary, frustrated sigh; bitter edge on \"Blackwell\""],
    ["Silas swears the stew's fresh today. Yeah—right before he said the exact same thing yesterday.", "இன்னிக்கு குழம்பு புதுசுன்னு சைலஸ் அடிச்சுச் சொல்றாரு. நேத்தும் இதே கதையைத்தான் விட்டாரு.", "இன்னிக்கு குழம்பு புதுசா வெச்சதுன்னு சைலஸ் சொல்றாரு... தினமும் இதே பாட்டைத்தான் பாடுவாரு.", "Dry, wry chuckle; tired neighborhood humor"],
    ["Watch your step on the boards, Carter—that third plank'll take your ankle right out.", "பார்த்து நட கார்ட்டர்... அந்த மூணாவது பலகை ஆடிக்கிட்டு இருக்கு, காலை உடைச்சுக்கும்.", "காலப் பார்த்து வை கார்ட்டர்... அந்த மூணாவது பலகை ஆடுது, தடுக்கி விழுந்துடப் போற.", "Casual, neighborly warning; warm local familiarity"]],
  law: [
    ["Keep that iron in the leather while you're in town, Carter. I've got enough headaches today.", "ஊருக்குள்ள துப்பாக்கியை உறையிலேயே வெச்சுக்கோ, கார்ட்டர். எனக்கு ஏற்கனவே தலைவலி போதும்.", null, "Firm, tired authority; not hostile, just stretched thin"],
    ["Spotted riders skirting the ridge last night. Keep your eyes peeled out there.", "நேத்து ராத்திரி மலைமுகட்டு ஓரமா குதிரைக்காரங்க நடமாட்டம் இருந்துச்சு. கொஞ்சம் உஷாராவே இரு.", null, "Low, gravelly, watchful; subtle urgency"]],
  settler: [
    ["Corn actually broke through this year... First green we've seen since the wells dried up.", "இந்த வருஷம் சோளம் முளைச்சு வந்திருக்குப்பா... கிணறு வத்துனதுக்கப்புறம் இப்போதான் பச்சையையே பாக்குறோம்.", "இந்த வருஷம் சோளம் தலைகாட்டியிருக்கு... கிணறு வத்திப் போனதுக்கப்புறம் இதுதான் முதல் தடவை.", "Quiet awe and hard-earned relief; slight catch in the throat"],
    ["Ain't much, but we share what we got. Pull up a crate if you're hungry.", "பெருசா ஒண்ணும் இல்ல, ஆனா இருக்கிறதைப் பகிர்ந்துக்குவோம். பசிச்சா உக்காருப்பா.", "இருக்கிறதைப் பகிர்ந்து சாப்பிடுவோம். பசியோட நிக்காத, வந்து உக்காரு.", "Warm, genuine hospitality; unpretentious and grounded"],
    ["My boy's got it in his head to ride like you. Told him he learns to hold a plough first.", "என் பையன் உன்னை மாதிரி குதிரை ஏறணும்னு ஒரே ஆசை. முதல்ல ஏர் பிடிக்கக் கத்துக்கடான்னு சொல்லி வெச்சிருக்கேன்.", "என் பையன் உன்னை மாதிரி குதிரை ஓட்டணும்னு அடம்பிடிக்கிறான். முதல்ல ஏர் உழக் கத்துக்கோன்னு சொல்லியிருக்கேன்.", "Half-amused, half-protective parental pride"]],
  drycreek: [
    ["Dry Creek always squares its debts, stranger. Usually in lead.", "டிரை க்ரீக் எப்பவும் கடனைத் தீர்த்துடும், அந்நியனே... பெரும்பாலும் தோட்டாவால.", null, "Cold, unhurried threat; slight pause before \"in lead\""],
    ["Keep moving. Nothing left out here for you except dust.", "நடையைக் கட்டு. இங்கே உனக்குப் பாக்க புழுதியைத் தவிர ஒண்ணும் மிச்சமில்லை.", null, "Flat, hostile dismissal; hand resting near belt"]],
  city: [
    ["Keep a smile on your face... Those towers never blink.", "முகத்துல சிரிப்பை வெச்சுக்கோ... அந்தக் கோபுரங்க கண்ணை மூடுறதே இல்லை.", "கொஞ்சம் சிரிச்ச மாதிரியே நட... மேல கோபுரங்க எப்பவும் நம்மளையே பாத்துக்கிட்டு இருக்கு.", "Hushed, nervous undertone; quick glance upward"],
    ["Rent jumped again this morning. Blackwell calls it a 'safety tax.' Sure feels like robbery.", "இன்னிக்கு காலையில வாடகை மறுபடியும் ஏறிடுச்சு. பாதுகாப்பு வரியாம்—பிளாக்வெல் சொல்றான்.", "வாடகை மறுபடியும் ஏத்திட்டாங்க. நம்ம பாதுகாப்புக்காகன்னு பிளாக்வெல்காரங்க கதை விடுறாங்க.", "Exhausted, bitter sarcasm; defeated shrug"],
    ["Mud like that on your boots? You're straight from the valley. Keep your head down if you know what's good for you.", "கால்ல ஒட்டியிருக்கிற சேறைப் பாத்தாலே தெரியுது, நீ பள்ளத்தாக்கு ஆளுன்னு. பொழைக்கணும்னா தலையைக் குனிஞ்சே போ.", "உன் பூட்ஸைப் பாத்தாலே தெரியுது நீ பள்ளத்தாக்குல இருந்து வந்தவன்னு. யாருக்கும் தெரியாம தலையைக் குனிஞ்சே நட.", "Low, urgent street-smart warning; whispered in passing"]],
  north: [
    ["Snow's coming early this year. The pines always feel it before we do.", "இந்த வருஷம் பனி சீக்கிரமே இறங்குது. நமக்கு முன்னாடியே பைன் மரங்களுக்குத் தெரிஞ்சிடும்.", "பனி சீக்கிரமே வரப்போகுது. நம்மள விட பைன் மரங்கதான் முதல்ல உணரும்.", "Calm, weathered mountain intuition; breath visible in cold air"],
    ["Leave your machines down in the valley, friend. Up here, wood keeps us alive.", "உன் இயந்திரங்களைப் பள்ளத்தாக்குலயே விட்டுட்டு வா, நண்பா. இங்கே விறகுதான் எங்களை உயிரோட வெச்சிருக்கு.", "இயந்திரங்களை எல்லாம் கீழ பள்ளத்தாக்குலயே விட்டுடு, நண்பா. இங்கே எங்களுக்குச் சூடு தர்றது விறகு மட்டும்தான்.", "Firm, unyielding Compact pride; quiet conviction"],
    ["When the wind starts whispering at night... don't you dare answer it.", "ராத்திரியில காத்து ஏதோ பேசுற மாதிரி கேக்கும்... தப்பித்தவறிகூட பதில் சொல்லிடாத.", "ராத்திரி நேரத்துல காத்து கூப்பிடுற மாதிரி சத்தம் கேக்கும்... திரும்பிக்கூட பாத்துடாத.", "Hushed, eerie superstition; chill in the voice"]],
};
for (const [id, list] of Object.entries(MORE_BARKS)) { const b = BARKS[id]; if (!b) continue; for (const [en, tm, tf, dir] of list) { (Array.isArray(b) ? b : b.any).push(en); put(en, tm, dir); if (tf) TA_F[en] = tf; } }
// lines spoken outside the script of record
put('Silas: Hot beans, cornbread, and a thick slab of beef. Eat up before it goes cold, Carter.', 'சைலஸ்: சுடச்சுட பீன்ஸ், சோள ரொட்டி, நல்லா வெந்த மாட்டிறைச்சித் துண்டு... ஆறுறதுக்குள்ள நல்லா சாப்பிடு, கார்ட்டர்.');
put('Hot beans, cornbread, and a thick slab of beef. Eat up before it goes cold, Carter.', '', 'Gruff, hearty tavern warmth; sliding a heavy plate across the bar');
addTA(ta);
