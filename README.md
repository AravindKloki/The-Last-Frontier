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

## Easter eggs and model credits

Four relics of the world before the Great Silence are hidden around the valley. The prototype does not mark them:

- **The Last Supercar.** A tarp in a ruined highway garage, west of Mercer Ranch. Pull it off and turn the key.
- **Echo of 2071.** Visit the Silent Relay Tower after dark.
- **Tomorrow's City.** A model on a table in the Saint Creek records office.
- **The Snow Palace.** Somewhere in the snow north of Lone Pine.

Their 3D models come from Sketchfab. Authors and licences are listed in [web/assets/models/CREDITS.md](web/assets/models/CREDITS.md).
