"""Plays the online version: rooms, links, codes, a host who vanishes and a server that restarts.

Setup: python3 -m pip install -r requirements-dev.txt && python3 -m playwright install chromium
Run:   python3 tests/online.py
"""

import json, os, re, socket, subprocess, sys, time, urllib.error, urllib.request
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8231
URL = f'http://localhost:{PORT}'
SHOTS = os.path.join(ROOT, 'tests', 'screenshots') if '--screenshots' in sys.argv else ''
RESULTS = "document.querySelector('#dlg').open && /city/.test(document.querySelector('#dlg h2').textContent)"
PLAY = """() => {
  const q = (s) => document.querySelector(s), dlg = q('#dlg');
  if (!dlg) return;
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


def serve():
    env = {**os.environ, 'PORT': str(PORT)}
    p = subprocess.Popen(['python3', '-u', os.path.join(ROOT, 'server.py'), '--online'], stdout=subprocess.PIPE, text=True, env=env)
    p.stdout.readline()
    return p


def call(path, data=None, **headers):
    body = None if data is None else json.dumps(data).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(URL + path, body, {k.replace('_', '-'): v for k, v in headers.items()})) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b''


def page_at(browser, url, size=(390, 760)):
    page = browser.new_context(viewport={'width': size[0], 'height': size[1]}).new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_timeout(500)
    return page


def join(page, name, code=''):
    page.fill('#nm', name)
    if code:
        page.fill('#code', code)
    page.click('#play')


def until(page, js, what, seconds=40):
    try:
        page.wait_for_function(js, timeout=seconds * 1000)
    except Exception:
        check(False, what)
    check(True, what)


def play_until(pages, done, limit=3000):
    for _ in range(limit):
        if done():
            return True
        for p in pages:
            p.evaluate(PLAY)
        pages[0].wait_for_timeout(50)
    return False


def log(page):
    return page.evaluate("document.querySelector('#log').textContent")


def stuck_browser():
    me = {'X_Id': 'stuck-host-1'}
    code = json.loads(call('/new', {}, **me)[1])['code']
    c = socket.create_connection(('localhost', PORT))
    c.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 2048)
    c.sendall(f'GET /events?id=stuck-guest&room={code} HTTP/1.1\r\nHost: x\r\n\r\n'.encode())
    time.sleep(0.5)
    for v in range(1, 400):
        call('/state', {'v': v, 'data': {'pad': 'z' * 50000}}, X_Room=code, **me)
    for _ in range(16):  # long enough for the server to look for a new host
        call('/alive', {}, X_Id='stuck-guest', X_Room=code)
        time.sleep(0.5)
        if call('/health')[0] != 200:
            return False
    c.close()
    return True


def main(browser):
    global server
    host = page_at(browser, URL, (1280, 760))
    check(not host.is_visible('#lobby'), 'the home page asks before making a room')
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        host.screenshot(path=os.path.join(SHOTS, 'online-home.png'))
    join(host, 'Casey')
    host.wait_for_selector('#startg')
    link = host.url
    code = link.rsplit('/', 1)[1]
    check(re.fullmatch('[A-Z]{5}', code), 'a new room gets its own link')
    check(link in host.inner_text('.qr'), 'the lobby shows the link to send')
    if SHOTS:
        host.screenshot(path=os.path.join(SHOTS, 'online-lobby.png'))

    a = page_at(browser, link)
    check('Casey' in a.inner_text('#start') or a.is_visible('#play'), 'the link opens the room')
    join(a, 'Riya')
    b = page_at(browser, URL)
    join(b, 'Sam', code.lower())
    until(host, "/Riya/.test(document.querySelector('#lobby').textContent) && /Sam/.test(document.querySelector('#lobby').textContent)", 'friends join by link and by code')
    if SHOTS:
        b.screenshot(path=os.path.join(SHOTS, 'online-phone-lobby.png'))
    lost = page_at(browser, URL)
    join(lost, 'Nobody', 'ZZZZZ')
    until(lost, "/No room has that code/.test(document.querySelector('#net').textContent)", 'a wrong code says so')

    other = page_at(browser, URL)
    join(other, 'Elsewhere')
    other.wait_for_selector('#startg')
    check(other.url != link and 'Casey' not in other.inner_text('#lobby') and 'Elsewhere' not in host.inner_text('#lobby'), 'rooms are separate')

    stranger = {'X_Id': 'x' * 16, 'X_Room': code}
    check(call('/state', {'v': 9999, 'data': None}, **stranger)[0] == 404, 'only the host can change the game')
    check(call('/do', {'k': 'join'}, X_Id='x' * 16, X_Room='QQQQQ')[0] == 404, 'unknown rooms are refused')
    check(call('/new', {}, X_Id='x' * 16, Sec_Fetch_Site='cross-site')[0] == 400, 'other websites cannot make rooms')
    check(call('/new', {'code': code}, X_Id='x' * 16)[0] == 503, 'nobody can take over a room that exists')
    check(call('/new', [1], X_Id='x' * 16)[0] == 400 and call('/do', {'k': 'x' * 5000}, **stranger)[0] == 400, 'junk and oversized messages are refused')
    check(call('/server.py')[0] == 404 and call('/../server.py')[0] == 404, 'only the web folder is served')

    check(stuck_browser(), 'a browser that stops reading cannot freeze the server')

    host.click('#startg')
    for p in (host, a, b):
        p.wait_for_selector('#board')
    play_until([host, a, b], lambda: host.evaluate("document.querySelectorAll('#log li').length") > 12, 400)
    check(True, 'the game runs for three people')

    server.kill()
    server.wait()
    host.wait_for_timeout(2500)
    server = serve()
    before = log(host)
    ok = play_until([host, a, b], lambda: log(host) != before and log(host) == log(a) == log(b), 900)
    check(ok, 'the game carries on after the server restarts')

    host.context.set_offline(True)  # the host drops off the internet
    until(a, "!document.querySelector('#quit:not([hidden])') ? false : true", 'someone else becomes the host when the host vanishes')
    before = log(a)
    check(play_until([a, b], lambda: log(a) != before and log(a) == log(b), 900), 'the game carries on without them')
    host.context.set_offline(False)
    until(host, "!document.querySelector('#quit:not([hidden])')", 'the old host comes back as a player')
    ok = play_until([host, a, b], lambda: log(host) == log(a) == log(b), 900)
    check(ok, 'and sees the same game as everyone else')
    check(play_until([host, a, b], lambda: all(p.evaluate(RESULTS) for p in (host, a, b))), 'the game finishes for everyone')

    # A locked phone: still connected, but its page has stopped running.
    other.click('#startg')
    pal = page_at(browser, other.url)
    other.route('**/alive', lambda r: r.abort())
    until(pal, "!!document.querySelector('#quit:not([hidden])')", 'a frozen host is replaced too')
    until(other, "!document.querySelector('#quit:not([hidden])')", 'and is told so')
    check(not errors, f'no script errors {errors}')


server = serve()
try:
    with sync_playwright() as p:
        main(p.chromium.launch())
    print('All good.')
finally:
    server.kill()
