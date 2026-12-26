# Contributing

1. Fork the repository and make a branch.
2. Make one change at a time. Small PRs get merged faster.
3. Run the tests.
4. Open a PR that says what changed and why. Add a screenshot if it changes how the game looks.

For a new rule or a big change, open an issue first so we can agree on it.

## Where things are

| To change | Open |
| --- | --- |
| Rules, prices, gigs, gear, bots | `web/js/engine.js` |
| What's on screen, and clicks | `web/js/ui.js` |
| Colours and layout | `web/style.css` |
| Turntables, crowd and spot icons | `web/js/art.js` |
| Music | `web/js/music.js` |
| Lobby, joining, swaps between people | `web/js/net.js` |
| Sending messages over Wi-Fi | `server.py` |

There's no build step. Edit a file and refresh. Restart the server only if you changed `server.py` or added a file.

Good first changes: add a gig name in `VENUES`, tweak a price in `GEAR`, or write a new groove in `BAND`.

## How it works

The host's browser tab runs the rules. Everyone else sends it requests, such as "I want to go to the studio", and draws whatever state comes back. In solo mode your own tab is the host.

The game state is called `S`:

| Field | Meaning |
| --- | --- |
| `S.P` | Players. Each has `cash`, `fans`, `crew`, `left` (crew left tonight), `rec` (records), `mix` (mixes), `up` (gear) |
| `S.turn`, `S.first` | Whose turn it is, and who went first tonight |
| `S.night`, `S.hot` | The current night, and the hot genre for each night |
| `S.used` | Who is at each spot tonight |
| `S.gigs` | The four gigs up for grabs |
| `S.log` | What just happened, newest first |

`rec` and `mix` are lists of four numbers, in the order House, Techno, Disco, Bolly.

## Three rules to keep

- `engine.js` never touches the page, so the tests can run it.
- Names come from other people. Put them through `esc()` before they go into HTML.
- Check every message from a player in `handle()` in `net.js`. It could say anything.

## Tests

```
node tests/balance.js
```

Bots play thousands of games, and it fails if any seat has an unfair advantage. Run it whenever you change the rules.

```
pip install playwright && playwright install chromium
python3 tests/multiplayer.py
```

Plays full games in a real browser, solo and with three people. Run it whenever you change anything else.
