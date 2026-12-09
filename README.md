# The Last Frontier

*When civilization falls, humanity does not disappear. It changes.*

An open-world, third-person action RPG set in 2189, 117 years after the Great Silence. Elias Carter comes home to Blackwood Valley to find his family ranch seized and his brother Daniel gone.

## Play the prototype

The playable 3D slice (Chapter 1, "The Return", plus three side stories) runs in any modern desktop browser. It needs no install, but it must be served over HTTP because it uses JavaScript modules:

```bash
cd web && python3 -m http.server 8000
```

Then open <http://localhost:8000>. Keyboard and mouse or a gamepad.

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
```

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

## Easter eggs and model credits

Four relics of the world before the Great Silence are hidden around the valley. The prototype does not mark them:

- **The Last Supercar.** A tarp in a ruined highway garage, west of Mercer Ranch. Pull it off and turn the key.
- **Echo of 2071.** Visit the Silent Relay Tower after dark.
- **Tomorrow's City.** A model on a table in the Saint Creek records office.
- **The Snow Palace.** Somewhere in the snow north of Lone Pine.

Their 3D models come from Sketchfab. Authors and licences are listed in [web/assets/models/CREDITS.md](web/assets/models/CREDITS.md).
