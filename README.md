# Peak Time

A DJ strategy game for 2 to 5 players, with bots to fill empty seats. You have six nights to end up with the most fans.

Each night you send out your crew, one at a time. Dig for records, turn them into mixes in the studio, then play gigs before someone else grabs them. Spots fill up, so order matters.

## Play

**On your own:** open `web/index.html` in a browser.

**With friends on the same Wi-Fi:** you need Python 3.7 or newer and nothing else.

- **Mac:** double-click `Start Peak Time.command`
- **Anything else:** run `python3 server.py`

The game opens in your browser and makes you the host. Friends scan the QR code to join. Keep the window and your game tab open while you play.

## Put it online

This gives you a link that works from anywhere. Whoever taps **Create a room** hosts it and sends the room's link to friends.

[Deploy to Render](https://render.com/deploy?repo=https://github.com/chehakmalhotra/Peak-time) sets it up on their free plan, using `render.yaml`. After that, every change merged into `main` goes online by itself.

- The free plan sleeps after 15 minutes without players. The next person to open it waits about a minute.
- Merging a change restarts the server. Games in progress pause for a moment, then carry on.
- Nothing is saved. A room is forgotten 10 minutes after everyone leaves.

For any other host, run `python3 server.py --online` and set `PORT`. Without `--online` the server is only for your own Wi-Fi.

## Change something

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

QR codes use [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT licence), in `web/js/qrcode.js`.
