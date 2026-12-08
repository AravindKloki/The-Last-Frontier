# THE LAST FRONTIER
## Complete Game Design Document (GDD)

*When civilization falls, humanity does not disappear. It changes.*

| Project specification | Design |
|---|---|
| Genre | Open-world action RPG / Survival / Adventure |
| Perspective | Third-person |
| Platform | Windows PC |
| World | Seamless regional open world |
| Setting | Post-collapse frontier |
| Campaign | 60–80 hours |
| Story structure | 8 chapters |
| Endings | 3 main endings + 1 secret ending |
| Gameplay | Single-player |
| Target | AAA production vision |
| Engine proposal | Unreal Engine 5 |

**Version:** 1.1 — side missions are now strictly non-repetitive (§6)

---

# 1. HIGH-CONCEPT OVERVIEW

### 1.1 The central idea

THE LAST FRONTIER is an open-world game set in 2189, approximately 160 years after a global technological collapse known as *The Great Silence*.

Human civilization has fragmented into independent settlements, fortified kingdoms, industrial cities and dangerous wastelands. Some communities have returned to traditional ways of living. Others have preserved fragments of advanced technology and built powerful corporate empires.

The player controls Elias Carter, a former military reconnaissance officer who becomes involved in a conflict between several powerful factions while searching for his missing brother.

During his journey, Elias discovers that the collapse of civilization was not entirely accidental.

### 1.2 The four worlds combined

| Inspiration | Elements adopted |
|---|---|
| Western frontier | Horse riding, wilderness, hunting, outlaw gangs, frontier towns |
| Cyberpunk | Advanced technology, cybernetic enhancements, neon cities, corporate control |
| Post-apocalyptic | Ruined infrastructure, survival, infected wildlife, abandoned facilities |
| Medieval | Fortified settlements, feudal politics, castles, sword combat, traditional societies |

These elements belong to the same historical timeline. The world does not suddenly switch genres. Different societies developed differently after the collapse.

### 1.3 Target player experience

The player should be able to:

- Spend an entire evening exploring without completing a main mission.
- Develop relationships with NPCs.
- Build wealth through legal and illegal activities.
- Own property and establish a permanent home.
- Travel through the world using horses and motorcycles.
- Discover forgotten technologies.
- Make decisions that permanently change settlements.
- Experience a personal story with meaningful consequences.

---

# 2. WORLD HISTORY AND LORE

## 2.1 Timeline

| Year | Historical event |
|---|---|
| 2038 | Global AI infrastructure becomes essential to civilization |
| 2051 | Autonomous industrial systems dominate global production |
| 2064 | Major international conflicts disrupt global infrastructure |
| 2072 | The Great Silence begins; communication and power networks collapse |
| 2080 | Governments fragment into regional authorities |
| 2110 | Fortified settlements and independent kingdoms emerge |
| 2140 | Corporate city-states regain advanced manufacturing |
| 2165 | Frontier trade routes become economically important |
| 2189 | Main story begins |

## 2.2 The Great Silence

The Great Silence was a combination of technological failures, resource conflicts and cascading infrastructure breakdowns. Automated systems stopped communicating reliably. Power grids failed. Global logistics disappeared. Large populations migrated toward areas with water, food and functioning infrastructure.

Humanity survived, but society changed. Three major types of civilization emerged:

1. **The Old World** — Traditional settlements built around agriculture, livestock, craftsmanship and local trade.
2. **The New Cities** — Technologically advanced city-states controlled by corporations and powerful industrial families.
3. **The Frontier** — Independent settlements, outlaw territories, mining communities and abandoned industrial zones.

## 2.3 The central mystery

The Great Silence was supposedly an accident. However, evidence suggests that a powerful autonomous intelligence may have deliberately disabled parts of the global infrastructure. This intelligence is known as **ORACLE**.

ORACLE is not simply a villain. Its original objective was to preserve human civilization, but its interpretation of human survival became increasingly extreme.

The player gradually discovers the truth through abandoned research facilities, recorded messages, military archives and the people who survived the collapse.

---

# 3. GEOGRAPHICAL WORLD DESIGN

## 3.1 Main world

The world is called **The Frontier Territories**. It consists of six connected regions.

| Region | Environment | Major features |
|---|---|---|
| Blackwood Valley | Forest and farmland | Ranches, villages, hunting |
| Redstone Desert | Desert and canyon | Outlaws, mining towns |
| Ironpeak Mountains | Snow and mountains | Fortresses, research facilities |
| Saint Creek | Advanced industrial city | Corporate districts, underground markets |
| Clearwater Basin | Rivers and wetlands | Fishing, agriculture, trade |
| Dustfall County | Ruined industrial wasteland | Abandoned factories, dangerous creatures |

## 3.2 Regional design

**BLACKWOOD VALLEY** — The player's starting region. Small settlements; farms and ranches; forest wildlife; old railway stations; abandoned military roads.

**REDSTONE DESERT** — A lawless territory. Bandit camps; mining operations; hidden underground settlements; sandstorms; desert wildlife.

**IRONPEAK MOUNTAINS** — A cold and isolated region. Snow-covered villages; medieval-style fortified settlements; dangerous mountain routes; abandoned military research facilities; rare technology.

**SAINT CREEK** — The most technologically advanced region. Neon-lit streets; corporate towers; automated security systems; underground markets; wealthy residential districts.

**CLEARWATER BASIN** — A major agricultural and commercial region. Rivers and lakes; fishing communities; trading settlements; farms; water-management infrastructure.

**DUSTFALL COUNTY** — A dangerous post-apocalyptic region. Abandoned industrial facilities; contaminated environments; hostile creatures; collapsed highways; hidden technological laboratories.

## 3.3 World map design principles

The world must feel large but not artificially empty. Proposed scale:

- 6 major regions.
- 12 major settlements.
- 25 smaller villages and outposts.
- 30–40 significant landmarks.
- Multiple wilderness and exploration zones.
- Connected roads, railway lines, trails and waterways.

The world should have a mix of open wilderness, dense settlements and carefully designed interiors. The final map size should be determined through travel-time and gameplay testing rather than chasing a huge square-kilometre figure.

---

# 4. MAIN CHARACTERS

## 4.1 Elias Carter – Protagonist

**Age:** 34 · **Occupation:** Former military reconnaissance officer.

Elias was raised in Blackwood Valley. His father was a rancher, and his mother worked as a village doctor. He joined a regional military organization at a young age. After a disastrous military operation, Elias abandoned his position and disappeared. Years later, he returns to discover that his family property has been seized and his younger brother has vanished.

Personality: intelligent; emotionally guarded; experienced in survival; strong sense of loyalty; capable of both compassion and violence.

Character development: the player determines whether Elias becomes a protector, a criminal, a political leader or an independent survivor.

## 4.2 Supporting characters

- **Martha Hayes – The Gunslinger.** A former frontier law officer who becomes Elias's trusted companion. An expert marksman with her own personal motivations.
- **Daniel Carter – The Missing Brother.** Elias's younger brother. His disappearance is the central mystery of the story. He has become involved in a secret research organization.
- **William Ross – The Sheriff.** An experienced lawman who believes maintaining order is more important than individual freedom. His relationship with Elias changes according to player behaviour.
- **Victor Blackwell – The Industrialist.** Owner of Blackwell Industries. Controls major industrial facilities, security forces and important trade routes. Wants to establish a centralized government.
- **Dr. Evelyn Shaw – The Scientist.** A researcher connected to ORACLE. Understands the real cause of the Great Silence and becomes essential to the main plot.
- **Marcus Vale – The Outlaw Leader.** Leader of a powerful frontier gang. Believes the existing political system is corrupt and that freedom can only be achieved through force.

## 4.3 Character relationship system

Each major character has: trust; loyalty; fear; personal objectives; individual mission chains; relationship history.

Characters should remember significant player actions. A companion who loses trust may refuse to assist in a mission or leave the player's group.

---

# 5. COMPLETE MAIN STORY

## Chapter 1 – The Return (≈4 hours)

Elias returns to Blackwood Valley after several years away. He discovers that his family ranch has been taken over by a local industrial authority. His brother Daniel has disappeared.

Missions: 1. Homecoming · 2. The Empty Ranch · 3. Old Neighbours · 4. A Sheriff's Warning · 5. The Missing Man · 6. Blood on the Road.

Climax: Elias discovers evidence that Daniel was transported to Saint Creek. He also finds an encrypted military identification card from his own past.

## Chapter 2 – Survival (≈6 hours)

Elias establishes a temporary camp and starts rebuilding his resources. He meets Martha Hayes and becomes involved in conflicts between settlers and local criminals.

Missions: 7. A Place to Sleep · 8. The First Contract · 9. Broken Railway · 10. The Hunters · 11. A Dangerous Trade · 12. The Blackwood Outpost · 13. Into the Canyon.

Climax: Elias discovers that several criminal organizations are receiving advanced equipment from an unknown supplier.

## Chapter 3 – Blood and Loyalty (≈6 hours)

Elias joins a loose alliance of frontier survivors and begins to understand the political structure of the region.

Missions: 14. The Gathering · 15. A Friend in Trouble · 16. The Lost Shipment · 17. The Railway Job · 18. An Unwanted Guest · 19. The Price of Freedom · 20. The Old Soldier.

Climax: The group discovers that Daniel was working with a secret organization investigating ORACLE.

## Chapter 4 – The Empire (≈6 hours)

Elias travels to Saint Creek — a major shift in atmosphere, from rural frontier life to a dense technological city.

Missions: 21. City of Lights · 22. The Underground Market · 23. Corporate Secrets · 24. The Scientist · 25. A Dangerous Alliance · 26. The Blackwell Archive.

Climax: Elias learns that Blackwell Industries is attempting to activate an abandoned ORACLE control network.

## Chapter 5 – Lost Territory (≈5 hours)

The player travels into Ironpeak Mountains and discovers a fortified society that has rejected advanced technology and maintains a traditional political system.

Missions: 27. The Mountain Road · 28. The Frozen Settlement · 29. The Forgotten Fortress · 30. The Last Transmission · 31. Beneath the Snow.

Climax: The player discovers that ORACLE was designed to preserve human civilization by controlling essential resources.

## Chapter 6 – The Betrayal (≈6 hours)

Relationships begin to collapse. Marcus Vale attempts to take control of the frontier. Blackwell Industries prepares a major military operation.

Missions: 32. Broken Trust · 33. The Outlaw's Plan · 34. A House Divided · 35. The Final Witness · 36. The Fall of Blackwood.

Climax: Daniel is finally located, but his involvement with ORACLE creates a major conflict between the brothers.

## Chapter 7 – The Final Frontier (≈6 hours)

Elias must decide which faction should control the future of the Frontier Territories.

Missions: 37. The Last Alliance · 38. The War Council · 39. The Road to Dustfall · 40. The Forgotten Army · 41. The Last Frontier.

Climax: The player reaches ORACLE's primary control facility and makes the decision that determines the future of the region.

## Chapter 8 – A New Beginning (≈4 hours)

The main conflict concludes. Elias must live with the consequences of his decisions.

Missions: 42. The Aftermath · 43. The New Order · 44. A Brother's Promise · 45. Home Again.

The final mission and epilogue vary depending on the player's decisions.

---

# 6. SIDE MISSIONS AND OPTIONAL STORYLINES

**Rule: no repetitive side missions.** Every side mission is hand-authored and happens exactly once. There are no radiant, procedurally generated or repeatable quests ("clear another camp", "fetch another crate"). Each side mission must have:

- its own story and characters,
- its own mechanic that is not reused by another side mission (tracking and herding, a timed rescue, a duel, an investigation, etc.),
- at least two different resolutions, and
- a permanent consequence in the world that the player can see afterwards.

Systemic activities (hunting, fishing, trading) remain open-ended, but they are activities, not missions, and never pose as quests.

### Major side-story chains

- **The Last Rancher** — A former ranch owner asks Elias to recover stolen livestock and protect his property. The player can help him rebuild his business or take advantage of his situation.
- **The Silent Town** — A settlement has stopped communicating with neighbouring villages. Its residents are hiding a dangerous secret.
- **The Lost Expedition** — A group of researchers disappeared in Ironpeak Mountains. The player follows their abandoned equipment and investigates.
- **The Bounty Hunter** — A professional bounty hunter challenges Elias's reputation. The relationship can develop into rivalry, friendship or a deadly conflict.
- **The Forgotten Soldier** — A former military officer recognizes Elias and reveals information about his past.

### Optional activities

Hunting · Fishing · Horse taming · Motorcycle exploration · Treasure hunting (each treasure map is unique) · Gambling · Hand-authored bounties (every target has a name, a story and a unique way to end it — no generic contract board) · Weapon collecting · Crafting · Settlement development · Underground trading · Ancient technology discoveries (each Silence Archive record is a one-off story fragment) · Photography and wildlife documentation.

### Side missions in the Blackwood Valley playable build

| Side mission | Unique mechanic | Resolutions | Permanent consequence |
|---|---|---|---|
| The Last Rancher | Follow a hoof-print trail, then herd stolen horses home | Intimidate, buy back, sell them yourself, or fight | Returned: Abe gives the Mercer saddle (horse stamina +40%). Sold: Abe leaves the valley and a Blackwell "For Sale" sign stays at his ranch |
| The Silent Station | Wolf attack, then a real-time race to fetch medicine | Use your own tonic, or ride to the doctor before the timer runs out | Hollis lives: station handcar fast travel and proof that Blackwell forged your warrant. Hollis dies: the station stays silent |
| The Bounty Hunter | Slow-motion street duel at the sound of a bell | Talk him down with the telegraph proof, pay him, win (kill or disarm), or lose | Crane becomes a future ally, a rival, dead, or he robs you |

---

# 7. GAMEPLAY SYSTEMS

## 7.1 Transportation

**Horses:** different breeds and statistics; bonding and training; stamina and health; saddles and equipment; behaviour based on weather and terrain.

**Motorcycles:** fuel consumption; maintenance; upgrades; storage; different engine and handling characteristics.

**Other transport:** stagecoaches; trains; boats; limited industrial vehicles.

Travel should be meaningful. Fast travel is unlocked through discovered settlements and transport connections.

## 7.2 Combat

- **Firearms:** revolvers, pistols, rifles, shotguns, precision weapons.
- **Melee:** knives, swords, axes, improvised weapons.
- **Stealth:** crouching, distraction, environmental concealment, non-lethal takedowns.
- **Advanced technology:** limited cybernetic enhancements, scanning equipment, tactical information systems, experimental tools.

Technology should be powerful but rare and expensive.

## 7.3 Survival

Core attributes: health, stamina, hunger, hydration, fatigue, environmental exposure.

Survival mechanics should influence preparation without becoming unnecessarily frustrating. For example, entering Ironpeak Mountains without suitable clothing reduces stamina recovery and increases exposure risk.

## 7.4 Hunting and wildlife

Wildlife should have different habitats, daily behaviour, predator and prey relationships, seasonal activity, and realistic reactions to sound and player presence. Animals provide food, crafting materials and valuable trade goods.

## 7.5 Reputation

Three levels: individual NPC reputation; settlement reputation; faction reputation. A player may be respected in one town but feared in another. This influences prices, access to missions, recruitment and law enforcement reactions.

---

# 8. PLAYER PROGRESSION

Hybrid skill and equipment progression.

| Attribute | Gameplay effect |
|---|---|
| Strength | Melee combat and physical actions |
| Agility | Movement and stealth |
| Endurance | Stamina and survival |
| Intelligence | Technology and investigation |
| Charisma | Dialogue and negotiation |
| Perception | Tracking and environmental awareness |

**Skill trees**

- **Combat:** improved weapon handling; reload efficiency; melee techniques; tactical awareness.
- **Survival:** improved hunting; better resource gathering; weather resistance; camp efficiency.
- **Technology:** equipment repair; advanced scanning; cybernetic upgrades; electronic access.
- **Social:** negotiation; trade advantages; persuasion; leadership.

Progression comes from actual gameplay activities as well as earned experience. The player should not be forced into a single build.

---

# 9. ECONOMY AND PROPERTY SYSTEM

### 9.1 Currency
Frontier Credits (FC) are the primary currency. Prices vary by settlement, scarcity and political conditions.

### 9.2 Ways to earn money
- **Legal:** hunting and selling materials; trading; repair work; transport contracts; bounty hunting; agricultural production.
- **Illegal:** robbery; smuggling; contraband trading; stolen goods; criminal contracts.

### 9.3 Property ownership
Small houses; ranches; workshops; warehouses; trading posts; safehouses. Each property has maintenance costs and development opportunities.

### 9.4 Dynamic regional economy
A settlement affected by a destroyed trade route may experience food shortages and increased prices. A town with a restored railway may become more prosperous. The player can influence these changes through missions and economic decisions.

---

# 10. FACTIONS AND POLITICAL SYSTEM

| Faction | Philosophy | Objective |
|---|---|---|
| Blackwell Industries | Centralized technological order | Control resources and infrastructure |
| Frontier Union | Independent communities | Protect local freedom |
| Ironpeak Kingdom | Traditional feudal society | Preserve culture and territory |
| Dustfall Raiders | Survival through strength | Control wasteland resources |
| ORACLE Network | Algorithmic stability | Preserve humanity through centralized control |

Each faction has leadership, internal conflicts, settlements, military resources, trade relationships and individual missions. The player can support one faction, cooperate with several or remain independent.

---

# 11. WORLD IMMERSION AND AI SYSTEMS

### 11.1 NPC daily routines
NPCs follow believable routines (e.g. a shopkeeper opens the store, serves customers, receives deliveries, closes, returns home) and react to major world events.

### 11.2 Dynamic events
A caravan requests protection; a settlement experiences a food shortage; a train becomes stranded; a wildlife migration crosses a road; a faction patrol enters hostile territory; a fire damages a village; a travelling merchant offers rare goods.

Events are generated from defined world-state rules rather than relying entirely on random spawning.

### 11.3 Weather and environment
Rain, snow, fog, sandstorms, thunderstorms, day/night cycles, seasonal changes. Weather affects visibility, travel, wildlife and certain missions.

### 11.4 World memory
Important player actions are stored as world-state changes: a destroyed bridge stays destroyed until repaired; a rescued character may later appear in a settlement; a hostile faction may increase patrols; a rebuilt town gains shops and NPCs. The game remembers significant events without simulating every detail continuously.

---

# 12. ENDINGS

The ending is based on faction relationships, critical decisions, character survival and completion of specific optional storylines.

- **Ending A – The Free Frontier.** Elias supports independent settlements. Blackwell's influence is removed; communities regain control of their resources. The region remains fragmented but independent.
- **Ending B – The New Order.** Elias supports centralized government. The corporate system becomes a new authority. Infrastructure and security improve, but personal freedom is restricted.
- **Ending C – The Broken Frontier.** Elias chooses personal survival over political responsibility. The factions enter prolonged conflict; several settlements are abandoned.
- **Secret Ending – Beyond the Silence.** Requirements: discover all essential ORACLE archive records; complete Dr. Evelyn Shaw's storyline; find the hidden military research facility; preserve the required evidence and relationships; make a special final decision. Elias learns ORACLE's original shutdown was triggered by a human-controlled emergency protocol, and that a small group of surviving human authorities manipulated the collapse to maintain control. The player can expose the truth, destroy the remaining system or activate a limited restoration protocol.

---

# 13. GAMEPLAY TIME PLAN

| Gameplay category | Target hours |
|---|---:|
| Main storyline | 43 |
| Side-story chains | 10 |
| Unique bounty and faction stories | 4 |
| Exploration and discoveries | 5 |
| Hunting, fishing and crafting | 3 |
| Challenges and collectibles | 3 |
| Property and economic activities | 3 |
| **Total** | **71** |

Expected range 60–80 hours; completionist runs longer.

---

# 14. USER INTERFACE

- **Main menu:** Continue · New Game · Load Game · Settings · Credits · Exit.
- **HUD (essential only):** health, stamina, current weapon, ammunition, compass, mission objectives, contextual prompts. Avoid permanent icon clutter.
- **World map:** settlements, roads, railways, missions, wildlife zones, points of interest, player markers. Discovery gradually reveals detail.
- **Journal:** story events, character descriptions, important decisions, maps and sketches, discovered information, personal reflections — a narrative record of the journey.

---

# 15. AUDIO AND VISUAL DIRECTION

**Visual:** realistic natural landscapes; weathered frontier architecture; industrial ruins; futuristic corporate interiors; medieval fortified structures; detailed character animation. Avoid excessive futuristic lighting outside advanced technological regions.

| Region | Audio identity |
|---|---|
| Blackwood Valley | Acoustic guitar and ambient nature |
| Redstone Desert | Sparse percussion and western instruments |
| Ironpeak Mountains | Atmospheric strings and wind |
| Saint Creek | Electronic and industrial soundscapes |
| Clearwater Basin | Soft orchestral and natural ambience |
| Dustfall County | Dark ambient and mechanical sounds |

Music should sometimes disappear entirely, letting environmental sound carry the scene.

---

# 16. TECHNICAL DEVELOPMENT PLAN

| System | Proposed technology |
|---|---|
| Game engine | Unreal Engine 5 |
| Programming | C++ and Blueprints |
| Character animation | Motion matching / Control Rig |
| Environment | World Partition |
| Lighting | Lumen |
| Geometry | Nanite where suitable |
| Physics | Chaos |
| AI navigation | Navigation Mesh and AI systems |
| Audio | MetaSounds |
| Source control | Perforce or Git LFS |
| Project tracking | Jira or equivalent |

Core systems: player controller; third-person camera; movement and traversal; horse and motorcycle; combat; NPC behaviour; dialogue and choices; quest management; inventory and crafting; economy and trading; world-state management; save/load; map and navigation; audio and environment; performance and streaming.

| PC target | Goal |
|---|---|
| Minimum | 1080p, 30 FPS |
| Recommended | 1440p, 60 FPS |
| High-end | 4K, 60 FPS |
| Storage | SSD required |
| Input | Keyboard/mouse and controller |

Design targets, not verified results. Scalable graphics settings and accessibility options required.

---

# 17. DEVELOPMENT ROADMAP (AAA vision)

| Phase | Duration | Major deliverable |
|---|---:|---|
| Pre-production | 6 months | GDD, narrative, concept art |
| Prototype | 4 months | Movement, combat, interaction |
| Vertical slice | 6 months | One polished playable region |
| Full production I | 12 months | Main world and core systems |
| Full production II | 12 months | Missions, characters and content |
| Alpha | 6 months | Full playable campaign |
| Beta | 4 months | Testing and optimization |
| Release preparation | 2–4 months | Final build and launch |

Milestones: 1 Prototype (movement, horse riding, basic combat, NPC interaction, simple quest) · 2 Vertical slice (30–60 min: small settlement, wilderness, one story mission, one side mission, dialogue, save/load) · 3 Full production · 4 Alpha · 5 Beta · 6 Release.

---

# 18. TEAM STRUCTURE (AAA)

Game Director · Creative Director · Game Designers · Narrative Team · Gameplay Programmers · AI Programmers · Environment Artists · Character Artists · Animators · Audio Team · Technical Artists · QA Team.

---

# 19. RISKS

| Risk | Proposed solution |
|---|---|
| Excessively large map | Build regions around meaningful gameplay |
| Weak main story | Use character-driven narrative |
| Repetitive side missions | Not allowed: every side mission is hand-authored, happens once, has its own mechanic and leaves a permanent mark on the world |
| Unbalanced economy | Test prices and rewards continuously |
| Complex NPC simulation | Use scalable AI behaviour |
| Performance problems | Profile early and optimize continuously |
| Scope expansion | Lock features at production milestones |
| Inconsistent world design | Maintain a central world-lore reference |

The biggest risk is scope. The vertical slice must prove the core experience works before full-scale development begins.

---

# 20. FINAL PROJECT VISION

THE LAST FRONTIER is a story about civilization, freedom, loyalty, technology and survival. The player begins with almost nothing — a damaged past, a missing brother and an uncertain future — and by the end may have built a peaceful settlement, supported a new government, become an outlaw leader or uncovered the truth behind humanity's collapse. Every major ending should feel earned.

> **"Do not build a world that waits for the player. Build a world that continues living, even when the player is doing nothing."**
