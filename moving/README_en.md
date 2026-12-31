# Moving Arena

[简体中文](README.md) · [Credits](CREDITS.md)

![Moving Arena lobby](docs/lobby.jpg)

Two movers, one truck and five minutes per level. Deliver cargo in a courtyard, a museum, a spiral lighthouse and an ice arena. Place the entire item inside the truck, let go and let it settle. Damage reduces earnings.

On GitHub choose **Code → Download ZIP**. Extract the entire project and open **moving/index.html** in desktop Chrome or Edge. The launcher is in Chinese. The four tabs are local play, AI practice, replay and leaderboards. Select a map, choose a seed (0 to 4294967295) and pick two appearances. Seed 0 restores the original layout. Reuse the same level, seed and version for comparisons.

| Action | P1 | P2 |
|---|---|---|
| Move | WASD | Arrows |
| Grab / release | Space | Enter |
| Turn | Q / E | Comma / period |
| Jump | K | M |
| Charge and release | J | Right Shift |
| Lock facing | Left Shift | Slash |

Each player has a 真人控制 (human) checkbox. Leave it on for keyboard control. Uncheck it and choose a strategy for that slot to team up with an AI in real time. P1 uses WASD, P2 uses the arrow keys. With two AI slots press Space to start. Each AI controls only its assigned slot.

![First-person view in the courtyard](docs/first-person.jpg)

In play and replay, use 7 / 8 for the first-person view of P1 / P2, C for overview, F1 for follow and H to hide or restore the controls. Drag to look around and double-click to face forward. Only the selected human moves relative to the first-person camera. AI and replay inputs remain unchanged.

F requests help in two-human mode, V opens the cargo list, P pauses, R restarts.

The second tab runs the selected program on your device. No Node.js or model account is required. Choose a built-in entrant or import a trusted .cjs strategy. Run a 30-second preview or a five-minute game. Watch the result or save it before reloading or starting another simulation. This browser mode is for practice and does not enforce tournament process limits.

## Official timed competition

Extract the package on Windows x64 and double-click **一键开赛.exe** next to `moving/`. The launcher prepares a separate workspace and copies the opening prompt. Open only the generated `选手工作区` in a coding assistant and paste the prompt into a fresh chat. The original portable Opus prompt is used with just the entrant identity line replaced. The runtime is bundled. See [organizer instructions](docs/CHALLENGE.md) and [Opus’s submitted code](bots/05-opus/bot.cjs).

Provisioning does not start the clock. The first launch starts timed reading, development and testing. One `bot.cjs` controls both movers across all four levels. Submission opens at minute 120 and locks automatically at minute 150. The [original instructions](competition/template/选手工作区/参赛须知.md) and [task](competition/template/选手工作区/本场任务.md) specify practice seeds 2026–2028 and one undisclosed evaluation seed. The subsequent nine rounds reused the locked submissions.

For post-match review, use the second tab to simulate a trusted submission or run `node challenge.cjs --bot 01 --seed 2026 --level 1 --seconds 30`. Import a generated `.moving.json` from `runs/` in the third tab.

Press H to toggle a compact overlay with remaining time, banked value and a persistent restore button. The leaderboard separates event records from local results. Local best scores are grouped by seed and duration, with total ranking enabled once all four levels have been completed. Local scores are stored in this browser. CLI results can be imported from .moving.json files.

The results cover 8 submissions × 10 rounds × 4 levels. Rankings use mean four-level totals. The DeepSeek round 8 row set uses a verified same-condition retest after two interaction timeouts. The score checker reads CSVs only. Tournament seeds and match recordings are excluded.

For development, run npm ci, npm run build, then npm run check. See [engine notes](engine/README.md) and [third-party licenses](CREDITS.md).

Use `node verify.cjs` for a read-only release check. It verifies the scene packs, engine, entrant hashes and scores without executing an entrant. See [contestants](bots/README.md) and [MIT license](LICENSE).
