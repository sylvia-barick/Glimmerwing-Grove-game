# Glimmerwing Grove

A cozy pixel-art platformer that runs in the browser. You play a fairy who flaps, stomps and sparkles her way through 36 levels, cleansing the Blight from six enchanted realms.

**[Play it now](https://glimmerwing-grove.vercel.app)**

Built with [Phaser 4](https://phaser.io/) and TypeScript.

![Title screen](docs/screenshots/title.jpg)

| Mushroom Hollow | Starlight Frostglade |
|---|---|
| ![Level 9, Glowgill Ravine](docs/screenshots/mushroom-hollow.jpg) | ![Level 30, Frostglade Heart Sanctuary](docs/screenshots/frostglade.jpg) |

![Level select](docs/screenshots/level-select.jpg)

## Contents

- [What's in the game](#whats-in-the-game)
- [Controls](#controls)
- [How to play](#how-to-play)
- [Realms and bosses](#realms-and-bosses)
- [Scoring](#scoring)
- [Game flow](#game-flow)
- [How the code works](#how-the-code-works)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Deployment](#deployment)
- [Credits and licenses](#credits-and-licenses)

## What's in the game

- 36 levels in 6 realms: 3 designed by hand and 33 generated from seeded blueprints, so each one is the same every time
- 6 bosses, one at the end of each realm
- 136 blight nodes to cleanse
- 637 pollen motes and 72 secret rooms to find
- Different music and ambient sound for each realm, synthesised live with Web Audio
- Two forest sprite companions that follow you
- Progress saved in the browser
- Keyboard, gamepad and touch input

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | `A` / `D` or `←` / `→` | Left stick or D-pad |
| Jump, then wing-flap in mid-air | `Space`, `W` or `↑` | Button 0 (A / Cross) |
| Sparkle Pulse | `E`, `Shift`, `X` or `J` | Button 1 or 2 (B / X, Circle / Square) |
| Pause | `Esc` or `P` | |
| Mute | `M` | |
| Start from the title screen | `Enter` or `Space` | |
| Open level select from the title screen | `L` | |

Touch devices get an on-screen D-pad with Jump and Sparkle buttons.

## How to play

1. **Cleanse every blight node.** Touch a node, or hit it with a Sparkle Pulse.
2. **Reach the goal.** Once every node is clean, the Sanctuary Gate opens. Walk into it to finish the level.
3. **On a boss level**, defeat the boss and then purify the Great Blight Heart. Beating the boss also cleanses any nodes you have left.

You have three hearts. Wisps, brambles, bosses and their projectiles each cost one, and you are briefly invulnerable after a hit. If you run out of hearts or fall into a pit, you return to your last lantern with full hearts, so there is no game over. Lighting a lantern also restores one heart.

**Secret rooms** come in four kinds:

| Kind | How to open it |
|---|---|
| Vine curtain | Walk in, or sparkle nearby |
| High alcove | Fly up to it, or sparkle nearby |
| Cracked wall | Shatter it with a Sparkle Pulse, or hop over it into the alcove |
| Rune switch | Touch or sparkle the switch to reveal a leaf bridge |

## Realms and bosses

| # | Realm | Levels | Boss | HP |
|---|---|---|---|---|
| 1 | Sunlit Canopy | 1–6 | Blighted Canopy Treant | 5 |
| 2 | Twilight Mushroom Hollow | 7–12 | Sporeweaver Matriarch | 6 |
| 3 | Crystal Brook Cavern | 13–18 | Crystalline Blight Golem | 7 |
| 4 | Autumn Emberwood | 19–24 | Emberwood Wisp Lord | 8 |
| 5 | Starlight Frostglade | 25–30 | Frostglade Weaver (flying) | 9 |
| 6 | Ancient Heartwood | 31–36 | Ancient Heartwood Core (flying) | 10 |

Stomps and Sparkle Pulses deal 1 damage, or 2 while the boss is glowing after an attack. At half health a boss becomes enraged: it moves faster and most of its volleys fire extra projectiles.

## Scoring

| Event | Points |
|---|---|
| Collect a pollen mote | 25 |
| Collect all of a level's pollen, including secret rooms | 150 bonus |
| Defeat a wisp | 50 |
| Cleanse a blight node | 100 |
| Discover a secret room | 100 |
| Sun-dew gem / Starlight relic | 150 / 250 |
| Finish a level through the gate | 200 |
| Defeat a boss | 500 |
| Purify a Great Blight Heart | 500 |

## Game flow

### Screens

```mermaid
flowchart TD
    A[Open the page] --> B[BootScene<br/>load art, restore saved progress]
    B --> C[TitleScene]
    C -->|Play| D[GameScene<br/>last played level]
    C -->|Levels| E[LevelSelectScene]
    E -->|Pick an unlocked level| D
    E -->|Back| C
    D -->|Pause menu| P{Paused}
    P -->|Resume| D
    P -->|Restart level| D
    P -->|Levels| E
    P -->|Title| C
    D -->|Level cleared| F{Was it level 36?}
    F -->|No| G[Save and unlock next level] --> D
    F -->|Yes| H[VictoryScene]
    H -->|Play again| D
    H -->|Levels| E
```

### Playing a level

```mermaid
flowchart TD
    S[Spawn] --> X[Explore, collect pollen, find secrets]
    X --> L{Reached a lantern?}
    L -->|Yes| CP[Set checkpoint, restore 1 heart] --> X
    X --> HIT{Got hit?}
    HIT -->|Yes| LOSE[Lose 1 heart]
    LOSE --> Z{Hearts left?}
    Z -->|Yes| X
    Z -->|No| R[Return to last checkpoint<br/>with full hearts]
    X --> PIT{Fell into a pit?}
    PIT -->|Yes| R
    R --> X
    X --> N{Boss level?}
    N -->|No| Q{All nodes cleansed?}
    Q -->|No| X
    Q -->|Yes| GATE[Sanctuary Gate opens] --> DONE[Enter gate: level cleared]
    N -->|Yes| BOSS[Defeat the boss<br/>remaining nodes are cleansed]
    BOSS --> HEART[Purify the Great Blight Heart] --> DONE2[Realm restored]
```

### Boss behaviour

```mermaid
stateDiagram-v2
    [*] --> Dormant
    Dormant --> Idle: fairy enters the arena
    Idle --> Telegraph: timer ends
    Telegraph --> Attack: 0.68 s warning
    Attack --> Vulnerable: attack ends
    Vulnerable --> Idle: about 1.45 s, double damage
    Idle --> Defeated: HP reaches 0
    Telegraph --> Defeated: HP reaches 0
    Attack --> Defeated: HP reaches 0
    Vulnerable --> Defeated: HP reaches 0
    Defeated --> [*]
```

## How the code works

```mermaid
flowchart LR
    main[main.ts] --> scenes[scenes/*]
    scenes --> levels[levels.ts]
    scenes --> audio[audio.ts]
    scenes --> storage[storage.ts]
    scenes --> anim[animMeta.ts]
    scenes --> boss[boss.ts]
    levels --> biomes[biomes.ts]
    boss --> audio
    audio --> kit[vendor/web-kit]
    storage --> kit
    kit --> ls[(localStorage)]
```

**Each frame**, `GameScene.update()` runs in this order: parallax, moving leaves, player, companions, wisps, pollen, secrets, boss, checkpoints, nodes, goal, and finally the pit check.

**Movement** includes 115 ms of coyote time (you can still jump just after leaving a ledge) and a 125 ms jump buffer (a jump pressed just before landing still counts). The tuning constants are at the top of `GameScene.ts`.

**Level generation** turns a short blueprint into a full level. Each blueprint has an ID, a realm, an archetype, a seed and a node count. The six archetypes are `crossing`, `ascent`, `twin_tiers`, `chasm_bridges`, `spire_gauntlet` and `heart_sanctuary`. To add or change a level, edit the blueprints in `levels.ts`. `TOTAL_LEVELS` in `storage.ts` must match the number of levels.

**Saving** uses `localStorage`. Unlocked levels, best scores, best pollen counts and the high score are stored under `glimmerwing_progress_v1`. Saved data is validated when it loads, so a damaged save can't break the game.

**Debugging:** `window.game` exposes the live state and a few helpers in the browser console:

```js
game.state          // current level, score, lives, player position...
game.startLevel(5)  // jump to a level (zero-based, so this is level 6)
game.sim(2)         // advance the simulation by 2 seconds
```

## Project structure

```text
.
├── index.html            Page that hosts the game and loads Phaser
├── src/
│   ├── main.ts           Phaser config and window.game debug handle
│   ├── types.ts          Shared types
│   ├── biomes.ts         The six realms: names, colours, backgrounds
│   ├── levels.ts         Handmade levels, blueprints, level generator
│   ├── boss.ts           Boss behaviour and attack patterns
│   ├── audio.ts          Music sequencer, ambience and sound effects
│   ├── storage.ts        Saved progress
│   ├── animMeta.ts       Animation keys and frame helpers
│   └── scenes/           Boot, Title, LevelSelect, Game, Victory
├── assets/
│   ├── audio/            Music and sound effects
│   ├── backgrounds/      Parallax layers
│   ├── fairy_*/          Fairy animation frames
│   ├── wisp_*/           Wisp animation frames
│   ├── fonts/            Silkscreen
│   └── sprites/          Platforms, props, pickups, bosses
├── vendor/web-kit/       Storage, touch and audio helpers
├── scripts/
│   ├── build.mjs         Build and dev server
│   └── check-assets.mjs  Checks that every referenced asset exists
├── docs/screenshots/     Images used in this README
└── vercel.json           Deployment settings
```

## Run it locally

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone https://github.com/sylvia-barick/Glimmerwing-Grove-game.git
cd Glimmerwing-Grove-game
npm install
npm run dev
```

Then open <http://localhost:8080>. The code is rebuilt when you save a file in `src/`; refresh the page to see it. Changes to `index.html` or `assets/` need a restart.

| Command | What it does |
|---|---|
| `npm run dev` | Builds, watches and serves the game |
| `npm run build` | Writes the production site to `build/` |
| `npm run typecheck` | Checks types with TypeScript |
| `npm run check:assets` | Checks for missing asset files |

The page loads Phaser and the touch gamepad from CDNs, so you need an internet connection to play.

## Deployment

The site is hosted on Vercel and connected to this repository.

```mermaid
flowchart LR
    A[Push to GitHub] --> B[Vercel runs npm ci]
    B --> C[npm run build]
    C --> D[build/]
    D --> E{Branch?}
    E -->|main| F[Production site]
    E -->|Any other| G[Preview URL]
```

## Credits and licenses

- [Phaser](https://phaser.io/): MIT License
- [Silkscreen](assets/fonts/OFL.txt) font: SIL Open Font License
- `vendor/web-kit`: Pillowfort Web helper code that the game was originally built with

Third-party notices are in [LICENSES.txt](LICENSES.txt).
