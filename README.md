# The Last Frontier

*When civilization falls, humanity does not disappear. It changes.*

An open-world, third-person action RPG set in 2189, 117 years after the Great Silence. Elias Carter comes home to Blackwood Valley to find his family ranch seized and his brother Daniel gone.

## Play the prototype

The whole story, all eight chapters from "The Return" to "A New Beginning" plus the side stories, is playable in any modern desktop browser. Dialogue is in Tamil by default; English is one setting away. It needs no install, but it must be served over HTTP because it uses JavaScript modules:

```bash
cd web && python3 -m http.server 8000
```

Then open <http://localhost:8000>. Play with keyboard and mouse or an Xbox controller.

| Key | Action |
|---|---|
| W A S D · Mouse | Move / ride · look |
| Shift | Sprint / gallop |
| C | Crouch (stealth) |
| Right / left mouse | Aim / shoot |
| 1 2 3 · R | Knife, revolver, carbine · reload |
| Q | Reflex implant (slow time) |
| E | Interact, talk, takedown from behind |
| F · H | Mount / dismount · whistle for horse |
| T | Drink tonic |
| J · M · I | Journal · map · satchel |
| Esc | Pause, save, load, settings |

**Xbox controller** (or any gamepad with the standard layout, plugged in or over Bluetooth; press a button once so the browser sees it):

| Button | Action |
|---|---|
| Left stick (click) | Move / ride (sprint, gallop) |
| Right stick (click) | Look (crouch) |
| LT · RT | Aim · shoot |
| A | Jump · continue dialogue · confirm |
| B | Crouch · back out of menus |
| X · Y | Interact, talk, takedown · mount / dismount |
| LB · RB | Reflex implant · next weapon (in the journal: switch tabs) |
| D-pad | ↑ whistle for horse · ↓ reload · ← tonic · → next weapon. In menus and dialogue it moves the highlight. |
| Start · View | Pause · map |

Menus, settings sliders, dialogue replies and cutscene skipping all work from the pad. The pad also rumbles when you fire or get hit.

## Documents

- [Game Design Document](docs/GDD.md): the full AAA vision (6 regions, 8 chapters, 4 endings).
- [Build Plan](docs/PLAN.md): what the prototype proves, then the Unreal Engine 5 prototype and vertical-slice milestones.

## Layout

```
docs/        design document and build plan
web/         playable 3D prototype (Three.js)
  src/data.js      all quests, dialogue, characters, items
  src/world.js     terrain, settlements, collisions
  src/entities.js  NPC and wildlife AI
  src/player.js    movement, horse, combat, duel
  src/quests.js    quest/dialogue engine
  src/ui.js        HUD and menus
  src/data2.js     Chapter 2 content;  src/story.js  Chapters 3–8 (story_ta.js: their Tamil)
  src/cutscene.js  in-engine cutscenes
  src/life.js      townsfolk with homes, jobs and daily routines
  src/scenery.js   model-based forests, badland spires, the river bridge
  src/horses.js    the rigged horse (idle/walk/trot blended by speed) and hitched horses
  src/gamepad.js   Xbox / standard controller: menus, dialogue, cutscenes, rumble
  src/voice.js     voice-over: recorded clips first, then the browser's speech engine
  src/script.js    applies the localized script (script_data.js) over the game's lines
  src/music.js     adaptive score: region themes, combat, cutscene cues, stings
  src/lights.js    virtual lights shared through a small pool of real ones
  src/cull.js      distance culling, scaled by lens zoom
tools/import_script.py   docs/script_localized.md → web/src/script_data.js
```

## Story, cutscenes and everyday life

- **Chapters 3–8** follow the design document's missions 14–45. Chapter 3 is the Gathering at Eagle's Rest, Ruth's rescue, the payroll train and Daniel's Lantern Society papers. Chapter 4 is Saint Creek: the checkpoint, the Copper Kettle market, Dr. Evelyn Shaw and Tower 9. Chapter 5 is the frozen north: Hollow Pines, the Iron Compact, the transmitter relay puzzle and the Snowbound Vault. Chapter 6 covers Marcus Vale's betrayal and the fall of Blackwood. Chapter 7 is the war council, Fort Blackwell and the choice at ORACLE's core. Chapter 8 is the aftermath and home.
- **Four endings**, chosen at ORACLE's core: shut it down, lock it to water and grain under a frontier council, let Daniel wake it, or destroy it. Earlier choices, such as the council's charter, Vale's alliance and whether you trusted Daniel, change who stands with you and what the epilogue shows.
- **Cutscenes** are filmed in the live world with letterbox bars and voiced captions. A new game opens with a fly-over of the valley. Further cutscenes open each chapter and play at the brothers' reunion, at ORACLE's core and in the epilogue. Space, Enter, Esc or a click skips.
- **Everyday life:** about forty residents across Blackwood, Willow Flats, Saint Creek and Hollow Pines each have a name, a home, a job and a timetable. Shopkeepers open and close, farmers work the fields, drinkers drift to the saloon at dusk, and children play until they are called in. Everyone sleeps indoors. Routines keep running while you are away. People far from the player are hidden and skip ahead, so the extra people cost little.
- **Main characters:** Elias is a scanned, fully textured man in waistcoat and tie under his hat. The model is re-rigged onto the game's skeleton, so every walk, aim, ride and fall animation drives it. Every ridden horse is a rigged, textured horse. Its idle, walk and trot are cut from the model's own animation and blended by speed, and the saddle rides on its spine bone. Saddled horses wait at hitching rails in the towns.
- **Scenery:** firs and broadleaf trees near the camera are real models (billboard firs further out). Sandstone spires fill the red badlands, and the road crosses the river gorge on a walkable plank bridge.

## Script, music and performance

- **The script** lives in `docs/script_localized.md`: English, Tamil and a voice-acting direction for every cutscene line, dialogue node, choice and bark. After editing it, run `python3 tools/import_script.py`. The game takes its text from the generated `script_data.js`, and the speech engine follows each line's direction for pace and pitch.
- **Cutscenes** follow `docs/Cutscene_Storyboard_Bible.pdf`. Each shot has a lens (focal length sets the field of view), a colour grade, a dip from black, timed sound cues and slow motion where the bible asks for it, all inside 2.39:1 letterbox bars. A shot holds while its line is still being spoken.
- **Recorded songs** (`web/assets/music`) carry the story's key places and scenes, and the table in `src/music.js` maps each one:
  - *Firelight Epilogue* (two takes): Blackwood Valley, Lone Pine, the title screen, the opening, the campfire (quiet, highs cut) and the epilogue (slow fade-in).
  - *Stubbornly Standing*: Willow Flats, Eagle's Rest, the Gathering, Martha's first meeting and the council.
  - *Closed Doors*: Saint Creek, the Stacks, the checkpoint, the Blackwell outpost, Mags and Evelyn.
  - *Frost on the Wire*: the North, Hollow Pines, the northern road and the Elder.
  - *Weighted Silence*: Dustfall and the reunion (from its bare opening, carrying on into the brothers' conversation). The alliance starts at 20 s and ORACLE's core at 112 s, where the brass and the machine pulse build.

  A song continues across a cut when the next scene uses the same song.
- **Music** elsewhere is an original score built from synthesized instruments, with no samples. The valley has fingerpicked guitar and harmonica. The towns have a stride piano. The north has bells, strings and choir. Saint Creek has a pulse of bass and piano, and the machine ruins have a drone. Night thins every theme out, and combat brings drums and a harmonica motif. Cutscenes play the main theme (a whistled song over guitar), a rising "elevation" swell at the reunion and the alliance, an elegy, or dread at the core. Themes cross-fade at bar lines and duck under dialogue, and open-country music leaves stretches of silence. Previews are in `music_previews/`.
- **Performance:** every lantern, muzzle flash and fire is a virtual light. The nearest few each frame borrow a real light from a fixed pool (3–8 by quality), so shaders never recompile. Objects beyond a distance set by their size and the lens are skipped. Large landmarks load a light far version first and stream the full model in when you approach. In Blackwood this took 4,115 draw calls to 663, and render time per frame from 98 ms to 14 ms.

## Landmarks, voices and subtitles

Photo-scanned and hand-made models from Sketchfab are built into the world and its story:

- **The Drowned House** stands in Mercy Reservoir, south of Blackwood, where Blackwell dammed the river. Row out from the dock and climb to the attic, where Daniel hid his Lantern Society papers.
- **The Forgotten Fortress** is a walled hill town in the Ironpeak snow whose people swore off every machine. Knock at the south gate.
- **Eagle's Rest** is a cliff-top village on a crag beyond the western ridge. Ride the mule lift from the Rustlers' road up to the ledge where the Gathering camps, and read the roster on the war table.
- **The Stacks** are tenements piled up the mountain behind Saint Creek. The black-market hatch is at their foot, by the city's south gate.
- Also from imported models: the **Sunrise Monastery**, the **Trapper's Cabin**, the **Ashford Drill Yard** and the training kit at Fort Blackwell.

Each landmark ships with a baked height grid (`*.bin`), so its streets, island and plazas are walkable ground. Photo-scanned surfaces dim at night and take snow in the north.

**Voice-over.** Every line of dialogue, bark and subtitle is spoken through the browser's speech engine. Each character keeps their own voice, pitch and pace.
- Tamil lines use a Tamil voice when the device has one: Microsoft Edge on Windows (Pallavi or Valluvar, natural voices) or Android (Google Tamil).
- Without a Tamil voice, the English line is read while the Tamil subtitle stays on screen.
- Settings → Voice-over turns it on or off and sets its volume and speed.

**Subtitles** sit in the lower third in a soft box, with the speaker's name on its own line. They are sized to the screen, and Tamil text gets its own size and line height.

## Recording voices

Out of the box, characters speak through the browser's speech engine, so how they sound depends on the voices your device has. Recorded clips replace those voices line by line:

1. Start the game, open the browser console and run `G.exportVoiceLines()`. It downloads `voice-lines.json`: every spoken line with its `id`, speaker, English text and Tamil text.
2. Generate a clip for each line with any voice model (or record actors). Save it as `web/assets/voice/en/<id>.mp3`, and save Tamil clips as `web/assets/voice/ta/<id>.mp3`.
3. List the clips in `web/assets/voice/manifest.json`, for example `{ "ext": "mp3", "en": ["1x2y3z", "..."], "ta": ["..."] }`.

Every cutscene line ships with a Tamil clip made with ElevenLabs (eleven_v4). Each clip is directed with the script's voice-acting tags. The narrator is "Jez – Clear Tamil Narrator", Elias is "Sandy – Tamil", Dr. Shaw is "Nila", Daniel is "Antony" (radio-filtered when he speaks through the towers) and ORACLE is "Rajan". The same workflow can voice the remaining dialogue as budget allows: the free ElevenLabs tier covers about 10,000 characters a month.

A line with a clip plays the clip. Every other line still uses the speech engine, so you can add voices a few characters at a time.

## Easter eggs and model credits

Four relics of the world before the Great Silence are hidden around the valley. The prototype does not mark them:

- **The Last Supercar.** A tarp in a ruined highway garage, west of Mercer Ranch. Pull it off and turn the key.
- **Echo of 2071.** Visit the Silent Relay Tower after dark.
- **Tomorrow's City.** A model on a table in the Saint Creek records office.
- **The Snow Palace.** Somewhere in the snow north of Lone Pine.

Their 3D models come from Sketchfab. Authors and licences are listed in [web/assets/models/CREDITS.md](web/assets/models/CREDITS.md).
