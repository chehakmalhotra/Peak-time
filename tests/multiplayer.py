"""Plays the real game in real browsers: solo, then a host with two friends over the network.

Setup: pip install playwright && playwright install chromium
Run:   python3 tests/multiplayer.py
"""

import json, os, re, subprocess, urllib.error, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESULTS = "document.querySelector('#dlg').open && !!document.querySelector('#dlg .opts .opt small') && /city/.test(document.querySelector('#dlg h2').textContent)"
# One sensible click for whoever's turn it is.
PLAY = """() => {
  const q = (s) => document.querySelector(s), dlg = q('#dlg');
  if (dlg.open) {
    if (/city/.test(q('#dlg h2').textContent)) return;
    const next = q('#dlg [data-ans=y]') || q('#dlg [data-shop], #dlg [data-mix]:not(:disabled), #dlg [data-gear]:not(:disabled), #dlg [data-usb], #dlg [data-gig]')
      || q('#dlg [data-pick]:not(:disabled)') || q('#dlg [data-x]');
    return next && next.click();
  }
  const spot = q('.gig.can:not(:disabled)') || ['studio', 'gear', 'shop', 'dip', 'usb', 'viral', 'wed']
    .map((k) => q(`[data-spot=${k}]:not([aria-disabled=true])`)).find(Boolean);
  spot && spot.click();
}"""
errors = []


def check(ok, what):
    print('ok   ' if ok else 'FAIL ', what)
    assert ok, what


def status(url, data, headers):
    try:
        return urllib.request.urlopen(urllib.request.Request(url, json.dumps(data).encode(), headers)).status
    except urllib.error.HTTPError as e:
        return e.code


def missing(url):
    try:
        urllib.request.urlopen(url)
        return False
    except urllib.error.HTTPError as e:
        return e.code == 404


def open_page(browser, url, size=(390, 760), context=None):
    page = (context or browser.new_context(viewport={'width': size[0], 'height': size[1]})).new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_timeout(700)
    return page


def join(page, name):
    page.fill('#nm', name)
    page.click('#play')
    page.wait_for_timeout(400)


def finish(pages):
    for _ in range(3000):
        if all(p.evaluate(RESULTS) for p in pages):
            return True
        for p in pages:
            p.evaluate(PLAY)
        pages[0].wait_for_timeout(50)
    return False


def swap(asker, answerer):
    """The asker offers the answerer a record. Returns False if they have nothing to trade yet."""
    asker.click('#swap')
    asker.click('[data-sj="0"]')
    give = [x.get_attribute('data-sg') for x in asker.query_selector_all('[data-sg]')]
    get = [x.get_attribute('data-st') for x in asker.query_selector_all('[data-st]')]
    pair = next(((a, b) for a in give for b in get if a != b), None)
    if not pair:
        asker.click('#dlg .close')
        return False
    asker.click(f'[data-sg="{pair[0]}"]')
    asker.click(f'[data-st="{pair[1]}"]')
    asker.click('[data-offer]')
    answerer.click('[data-ans=y]')
    asker.wait_for_timeout(400)
    check(asker.inner_text('#dlg h2') == 'Deal', 'a swap between two people goes through')
    asker.click('#dlg [data-x]')
    return True


def solo(browser):
    page = open_page(browser, 'file://' + os.path.join(ROOT, 'web/index.html'), (1280, 700))
    join(page, 'Solo')
    page.click('#startg')
    page.wait_for_timeout(4000)
    page.evaluate(PLAY)
    page.reload()
    page.click('#resume')
    page.wait_for_timeout(300)
    check(page.is_visible('#board'), 'solo: a game can be resumed after a refresh')
    check(finish([page]), 'solo: a full game finishes')


def fits(page):
    for w, h in ((1440, 780), (1280, 640), (720, 800), (390, 760), (390, 664)):
        page.set_viewport_size({'width': w, 'height': h})
        page.wait_for_timeout(100)
        over = page.evaluate(
            "(() => { const m = document.querySelector('#main'), d = document.documentElement; return Math.max(m.scrollHeight - m.clientHeight, d.scrollHeight - innerHeight, d.scrollWidth - innerWidth) })()"
        )
        check(over <= 24, f'fits {w}x{h} without real scrolling (over by {over}px)')


def together(browser, local, wifi):
    own = browser.new_context(viewport={'width': 1200, 'height': 760})
    host = open_page(browser, local, context=own)
    join(host, 'Casey')
    again = open_page(browser, wifi, context=own)  # the Wi-Fi link, on the host's own laptop
    check(again.url.startswith('http://localhost'), 'the Wi-Fi link sends the host back to localhost')
    check(again.inner_text('#lobby').count('Casey') == 1, 'a second host tab is not a second player')
    host.close()
    host = again
    a, b = open_page(browser, wifi + '/index.html'), open_page(browser, wifi + '/index.html')
    join(a, '<b>Riya</b>')
    join(b, 'Casey')
    check(
        'Casey 2' in host.inner_text('#lobby') and '<b>Riya</b>' in host.inner_text('#lobby'),
        'names are unique and shown as plain text',
    )
    join(b, 'Sam')
    check(
        'Sam' in host.inner_text('#lobby') and 'Casey 2' not in host.inner_text('#lobby'),
        'a player can change their name',
    )
    check(not a.query_selector('.kick'), 'only the host can remove players')
    extra = open_page(browser, wifi + '/index.html')
    join(extra, 'Extra')
    host.click('[aria-label="Remove Extra"]')
    host.wait_for_timeout(300)
    check('Extra' not in a.inner_text('#lobby'), 'the host can remove a player')

    host.click('#startg')
    host.wait_for_timeout(400)
    check('watching' in extra.inner_text('#say'), 'someone without a seat can watch')
    me = {'X-Id': 'x' * 10}
    check(status(wifi + '/state', {'v': 999, 'data': None}, me) == 404, 'a friend cannot overwrite the game')
    check(status(wifi + '/do', {}, {}) == 400, 'requests without an id are refused')
    check(
        status(local + '/state', {'v': 999}, {**me, 'Sec-Fetch-Site': 'cross-site'}) == 400,
        'other websites are refused',
    )
    check(missing(wifi + '/server.py') and missing(wifi + '/../server.py'), 'only the web folder is served')

    traded = False
    for turn in range(400):
        if (
            not traded
            and a.query_selector('#swap:not(:disabled)')
            and not a.evaluate("document.querySelector('#dlg').open")
        ):
            traded = swap(a, host)
        if turn == 40:
            host.reload()
            b.reload()
            host.wait_for_timeout(900)
            check(
                host.is_visible('#board') and b.is_visible('#board'), 'a refresh keeps everyone in the game'
            )
        for p in (host, a, b):
            p.evaluate(PLAY)
        host.wait_for_timeout(50)
        if traded and turn > 40:
            break
    fits(a)
    check(finish([host, a, b]), 'a full game finishes for everyone')
    host.click('[data-again]')
    host.wait_for_timeout(500)
    check(
        a.is_visible('#lobby') and 'Sam' in a.inner_text('#lobby'), 'play again keeps everyone in the lobby'
    )

    host.click('#startg')
    a.close()
    b.close()
    host.wait_for_timeout(300)
    before = host.inner_text('#log')
    for _ in range(60):
        host.evaluate(PLAY)
        host.wait_for_timeout(500)
    check(
        re.search(r'<b>Riya</b> |Sam ', host.inner_text('#log')) and host.inner_text('#log') != before,
        'the game plays for people who drop out',
    )


server = subprocess.Popen(
    ['python3', '-u', os.path.join(ROOT, 'server.py'), '--quiet'], stdout=subprocess.PIPE, text=True
)
try:
    text = ''
    while 'localhost' not in text:
        text += server.stdout.readline()
    local = re.search(r'http://localhost:\d+', text)[0]
    wifi = re.search(r'open:\s+(http://[\d.]+:\d+)', text)[1]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        solo(browser)
        together(browser, local, wifi)
        check(not errors, f'no script errors {errors}')
    print('All good.')
finally:
    server.kill()
