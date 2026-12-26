# Peak Time

A DJ strategy game for 2 to 5 players, with bots to fill empty seats. You have six nights to end up with the most fans.

Each night you send out your crew, one at a time. Dig for records, turn them into mixes in the studio, then play gigs before someone else grabs them. Spots fill up, so order matters.

## Play

**On your own:** open `web/index.html` in a browser.

**With friends on the same Wi-Fi:** you need Python 3.7 or newer and nothing else.

- **Mac:** double-click `Start Peak Time.command`
- **Anything else:** run `python3 server.py`

The game opens in your browser and makes you the host. Friends scan the QR code to join. Keep the window and your game tab open while you play.

The server is meant for people you trust on your own Wi-Fi. Don't put it on the public internet.

## Change something

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

QR codes use [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT licence), in `web/js/qrcode.js`.
