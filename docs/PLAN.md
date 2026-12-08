# THE LAST FRONTIER — Build Plan

This plan turns the [Game Design Document](GDD.md) into work you can start on now.

The GDD describes a 48–60 month AAA production. This plan doesn't try to schedule all of that. It covers the first two milestones from GDD §17 in concrete steps, because they decide whether the rest is worth building:

1. **Prototype**: does moving, riding and fighting on the frontier *feel* good?
2. **Vertical slice**: 30–60 polished minutes of Blackwood Valley that show the game to other people.

Everything after the slice (the other five regions, chapters 2–8, factions, economy) gets planned once the slice is done. By then, real numbers on how long things take will replace guesses.

---

## Guiding rules

- **Feel first, content later.** No new region, mission or system until movement, riding and combat feel good in a grey box.
- **Systems small and data-driven.** Quests, dialogue, items and world-state flags live in Data Assets / Data Tables, not hard-coded in Blueprints. Content then scales without new code.
- **C++ for systems, Blueprints for content.** Core components in C++; individual quests, NPCs and level scripting in Blueprints.
- **Buy or borrow art, don't make it yet.** Use Quixel Megascans, Fab free content and Epic's sample projects (the Game Animation Sample for motion-matched locomotion). Custom art waits until the slice.
- **Every milestone ends with a playable build** that someone else plays while you watch.

---

## Status: playable 3D prototype (done)

Unreal Engine can't run in the cloud session this was built in, so the prototype milestone was built as a **3D browser game** in [`web/`](../web/) (Three.js, no install). It plays the GDD's Chapter 1 in a 1.2 km Blackwood Valley and proves the systems before the Unreal build:

| GDD system | In the prototype |
|---|---|
| Third-person traversal (§7) | Walk, jog, sprint, crouch, jump, swim; spring-arm camera with collision; over-the-shoulder aim |
| Horses (§7.1) | Mount/dismount, 4 gaits, gallop stamina, whistle to call, steering by camera, balks at obstacles, saddle upgrade |
| Combat (§7.2) | Revolver and carbine (hitscan, spread, recoil, reload, headshots, damage falloff), knife melee, Reflex implant slow-motion |
| Stealth (§7.2) | Sight cones, awareness meters (? → !), crouch and darkness/fog/rain reduce detection, gunshots heard at range, non-lethal takedowns, silent knife kills |
| Enemy AI | Patrol → suspicious → combat (keep range, strafe, reload) → search; group alerts; morale (wounded gang members flee); leader surrenders |
| Survival (§7.3) | Health regen limited by hunger, stamina, food and tonics |
| Hunting (§7.4) | Deer herds that flee, wolf packs that hunt and break when losses mount; skinning, selling |
| Reputation & law (§7.5) | Town reputation changes prices and greetings; witnessed crimes add bounty and turn the law hostile; break line of sight to escape; pay fines |
| Dialogue & choices (§4.3, §5) | Cinematic letterboxed conversations, choices gated by money/items/flags, NPCs remember what you did |
| Quests (§5–6) | Data-driven quest stages; all of Chapter 1 (4 main missions) plus 3 non-repeating side stories with permanent outcomes |
| World (§11) | Day/night cycle, weather (clear, overcast, rain, fog) that affects AI vision, NPC daily schedules, lit windows at night |
| World memory (§11.4) | Flags and entity state persist: dead stay dead, Abe's ranch goes up for sale, fast travel unlocks |
| UI (§14) | Compass with objective/waypoint/locations, on-screen objective marker, journal, map with discovery and waypoints, satchel, shop, document reader, chapter-end choice summary |
| Save/load | Autosave on progress and every 90 s, manual save, death → load |
| Audio (§15) | Synthesized guns, hooves, wildlife, wind and rain; a generative guitar score that goes tense in combat and falls silent at times |

Everything content-side (quests, dialogue, NPCs, items, archive records) lives in [`web/src/data.js`](../web/src/data.js), in the same shape Unreal Data Assets would use, so the Unreal build can import it rather than rewrite it.

---

## Phase 0 — Setup (about 1 week)

| # | Task | Done when |
|---|---|---|
| 0.1 | Install the latest Unreal Engine 5 release (Epic Games Launcher) and Visual Studio 2022 with the "Game development with C++" workload. | An empty C++ project compiles and opens. |
| 0.2 | Create the project: **Third Person** template, **C++**, named `LastFrontier`, inside this repo's root. | `LastFrontier.uproject` sits next to `README.md`. |
| 0.3 | Source control: this repo already has `.gitignore` and `.gitattributes` for Unreal. Install Git LFS (`git lfs install`) before the first commit of `Content/`. | `git lfs ls-files` lists `.uasset` / `.umap` files after a commit. |
| 0.4 | Connect Claude to the live editor: enable the `ModelContextProtocol` and `AllToolsets` plugins in the `.uproject`, turn on auto-start of the MCP server, and run `ModelContextProtocol.GenerateClientConfig ClaudeCode` in the editor console. Run Claude Code **on the same PC**. | Claude can list actors in the open level. |
| 0.5 | Project settings: enable World Partition on the main map, set Enhanced Input as default, set target frame rate options. | Settings committed. |
| 0.6 | Folder layout (below). | Folders exist in Content Browser. |

### Project layout

```
Source/LastFrontier/
  Core/          GameMode, GameInstance, SaveGame, WorldState subsystem
  Player/        Character, PlayerController, camera, input
  Mount/         Horse pawn, mounting component
  Combat/        Health, weapons, damage, hit reactions
  AI/            NPC/enemy controllers, behaviour tasks, routines
  Interaction/   Interactable interface, prompts
  Quest/         Quest data, quest subsystem
  Dialogue/      Dialogue data, dialogue runner
  Inventory/     Items, inventory component
  UI/            HUD, journal, map widgets (C++ bases)
Content/LastFrontier/
  Maps/  Characters/  Horses/  Weapons/  Environment/  UI/  Audio/
  Data/Quests/  Data/Dialogue/  Data/Items/  Blueprints/
```

---

## Milestone 1 — Prototype (target 8–12 weeks for 1–3 people)

**Goal:** one grey-box map (about 1 × 1 km of Blackwood-style terrain with a road, a farm and a tiny camp) where you can walk, ride, shoot, fight, talk and finish one quest.

### 1A. Player character and camera
| Task | Notes | Done when |
|---|---|---|
| `ALFCharacter` (C++) built on the template character | Walk, jog, sprint (uses stamina), crouch, jump/vault | Moves feel responsive on keyboard/mouse **and** gamepad |
| Third-person camera rig | Spring arm, over-shoulder aim offset, shoulder swap, separate mounted camera | Camera never clips into walls in the test map |
| Locomotion animation | Start from Epic's Game Animation Sample (motion matching) | No foot-sliding at walk/jog/sprint |
| `ULFStaminaComponent`, `ULFHealthComponent` | Reusable on player, NPCs and horses | Values change correctly and drive the HUD |

### 1B. Horse
| Task | Notes | Done when |
|---|---|---|
| `ALFHorse` pawn | Walk / trot / canter / gallop gears, own stamina, turns that respect speed | Riding across the map for 2 minutes is fun on its own |
| Mount / dismount | `ULFMountComponent` on the player; possession swap; mount from either side | Works on slopes without falling through terrain |
| Whistle to call horse | Horse pathfinds to the player | Arrives from 300 m away |
| Aim and shoot from horseback | Reuse 1C weapons | Can hit a target at a canter |

### 1C. Combat
| Task | Notes | Done when |
|---|---|---|
| `ALFWeapon` base plus revolver and rifle | Hitscan, ammo, reload, recoil, Data Asset per weapon | Tuning a weapon needs no code change |
| Melee: knife plus one heavy weapon (axe) | Light/heavy attack, block, dodge | 1-on-1 melee fight lasts 10–30 s and has readable tells |
| Damage and hit reactions | Locational damage (head/body/limbs), ragdoll on death | Hits feel weighty |
| Basic stealth | Crouch reduces noise, enemy sight cone, non-lethal takedown from behind | Can clear a 3-enemy camp unseen |
| Enemy AI (`ALFAIController` plus Behavior Tree / State Tree) | Patrol → investigate → combat → search; cover use | 3 bandits feel like a fight, not target practice |

### 1D. Interaction, dialogue, quest
| Task | Notes | Done when |
|---|---|---|
| `ILFInteractable` interface plus prompt | Doors, pickups, NPC talk, horse | One prompt system for everything |
| Dialogue runner | Data-driven lines and choices; a choice can set a world-state flag | Choices change what an NPC says next time |
| `ULFQuestSubsystem` | Quests as Data Assets: stages, objectives (go to, talk, kill, collect), rewards | A quest can be authored without new C++ |
| `ULFWorldStateSubsystem` | Named flags and integers (e.g. `Ranch.Seized`, `Rep.Blackwood`) | Quest and dialogue both read and write it |
| Minimal save/load | Player transform, health, inventory, quest stages, world flags | Quit and reload mid-quest without losing progress |

### 1E. Prototype test quest — "Homecoming" (grey box)
A stand-in for Chapter 1, Mission 1 (already playable end-to-end in the web prototype, with all of Chapter 1):
1. Arrive on horseback at the farm.
2. Talk to an old neighbour (one dialogue choice: friendly or cold).
3. Ride to the camp; clear 3 bandits by stealth or by force.
4. Recover a letter mentioning Daniel; return to the neighbour.
5. The neighbour's final line differs based on step 2 and on whether you killed or spared the bandit leader.

**Prototype exit test:** two people who haven't seen it play for 15 minutes without help. They should finish the quest, *want* to keep riding around, and be able to say which part felt worst. Fix the worst part before moving on.

---

## Milestone 2 — Vertical slice: Blackwood Valley (target 4–6 months)

**Goal:** 30–60 minutes at near-final quality that would convince a publisher, a team or players.

**Content:**
- **Map:** a 2–4 km² slice of Blackwood Valley on World Partition: the Carter ranch (seized), one small village, forest, an old railway station, a bandit camp.
- **Main story:** Chapter 1 missions 1–3 (*Homecoming*, *The Empty Ranch*, *Old Neighbours*), fully voiced or temp-voiced, with at least one cutscene.
- **Side story:** the opening of *The Last Rancher* (recover stolen livestock; help him or exploit him).
- **Systems added on top of the prototype:**
  - Day/night cycle and rain/fog weather that affects visibility.
  - 2–3 NPC daily routines in the village (shopkeeper, sheriff's deputy, farmer).
  - Hunting: 2 prey species and 1 predator, with skinning and selling.
  - Simple shop and Frontier Credits.
  - Settlement reputation for the village (prices and greetings change).
  - Hunger and fatigue as light survival needs (GDD §7.3: never frustrating).
  - Journal with story entries and a world map with discovery fog.
  - HUD to GDD §14: health, stamina, weapon/ammo, compass, objective, prompts only.
- **Art and audio:** Megascans-based landscape, a final-quality Elias and horse, region music in the acoustic-guitar style of GDD §15, real ambience.
- **Performance:** 1440p / 60 FPS on a mid-range current GPU, measured with Unreal Insights.

**Slice exit test:** five outside players. Measure time to finish, where they got lost, and whether they'd buy it. Decide go / change / stop on full production from that.

---

## After the slice — the roadmap to plan later

In the order the GDD's dependencies suggest:

1. Rest of Blackwood Valley plus Chapters 1–2 → companion system (Martha Hayes), trust/loyalty/fear.
2. Redstone Desert plus Chapter 3 → faction reputation, bounties, illegal economy.
3. Saint Creek plus Chapter 4 → dense city tech, cybernetics, motorcycle.
4. Ironpeak plus Chapter 5 → cold exposure, fortress settlements.
5. Clearwater Basin and Dustfall County plus Chapters 6–7 → property, dynamic economy, trains and boats.
6. Chapter 8, the 4 endings, the secret-ending requirement tracking.

Each region repeats the slice loop: grey box → playtest → art pass → playtest.

---

## Scope warning, stated plainly

The full GDD (six regions, 45 main missions, five factions, 60–80 hours) is a studio-sized game. One or two people working part-time won't ship all of it. If the team stays small, the realistic options once the slice is proven are:

- **Ship one region well:** Blackwood Valley plus Redstone Desert, Chapters 1–3, about 10–15 hours, with the ORACLE mystery set up for a sequel.
- **Use the slice to pitch** for funding or collaborators, and grow the team before full production.

Decide this at the end of Milestone 2, not before.

---

## Using Claude on this project

- **In the editor (on your PC):** with the Unreal MCP connection from step 0.4, Claude can place actors, build Blueprints and widgets, edit materials, and compile C++ with Live Coding. Save before big batch changes.
- **In the cloud (like this session):** good for writing C++ source, data tables, dialogue and quest scripts, docs and reviews. It can't open or test the Unreal Editor, so anything written there gets compiled and tested on your PC.
