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

To enter your own bot, open the extracted project folder in a coding assistant and send this prompt:

> Read docs/CHALLENGE.md and the workspace guides. Create a standalone my-bot.cjs next to index.html that controls both movers across all four maps. Run a short test, then full levels, improve the strategy and report actual scores and any untested cases. Leave the game and existing entrants unchanged.

In the lobby choose 看 AI 搬家 → 导入自己的 AI → 选择本地程序 and select my-bot.cjs. Choose a duration and start the simulation.

Optional terminal workflow with Node.js 22.13+ in the project root:

```sh
node challenge.cjs --bot starter --seed 2026 --level 1 --seconds 30
node tournament/score.cjs
```

Pass 01–08 or a trusted .cjs path to --bot. For all four levels, use --level all --seconds 300. Import a generated .moving.json from runs/ in the third tab. Each replay simulates recorded inputs locally. Use the timeline and speed controls to review your own test.

Press H to toggle a compact overlay with remaining time, banked value and a persistent restore button. The leaderboard separates event records from local results. Local best scores are grouped by seed and duration, with total ranking enabled once all four levels have been completed. Local scores are stored in this browser. CLI results can be imported from .moving.json files.

The results cover 8 submissions × 10 rounds × 4 levels. Rankings use mean four-level totals. The DeepSeek round 8 row set uses a verified same-condition retest after two interaction timeouts. The score checker reads CSVs only. Tournament seeds and match recordings are excluded.

For development, run npm ci, npm run build, then npm run check. See [engine notes](engine/README.md) and [third-party licenses](CREDITS.md).

Use `node verify.cjs` for a read-only release check. It verifies the scene packs, engine, entrant hashes and scores without executing an entrant. See [contestants](bots/README.md) and [MIT license](LICENSE).
