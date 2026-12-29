"""Peak Time server. Python standard library only.

One browser tab, the host, runs the rules. This serves the page and passes messages.

  python3 server.py            On your own Wi-Fi: one game, and this computer is the host.
  python3 server.py --online   On the internet: many rooms, each hosted by whoever made it.
"""

import hashlib, json, os, queue, re, secrets, socket, sys, threading, time, traceback, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

ONLINE = '--online' in sys.argv
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web')
TYPES = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml'}
# Only these can be downloaded, whatever path is asked for.
FILES = {
    '/' + os.path.relpath(os.path.join(d, f), WEB).replace(os.sep, '/')
    for d, _, fs in os.walk(WEB)
    for f in fs
    if os.path.splitext(f)[1] in TYPES
}
CODE = re.compile(r'[A-Z]{5}')
LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'  # no I or O, they look like numbers
LOCK = threading.RLock()  # held for every read or change of a room
PORT = 0

MAX_CLIENTS = 20 if ONLINE else 40  # in one room
MAX_TOTAL = 300
MAX_ROOMS = 200
NEW_PER_MINUTE = 60
QUIET_AFTER = 15  # seconds without a sign of life before someone counts as gone
EMPTY_AFTER = 600  # an empty room is forgotten after this
UNUSED_AFTER = 120  # and one that nobody ever opened after this


def pub(secret):
    """The id other players see. The secret stays between a browser and the server."""
    return hashlib.sha256(secret.encode()).hexdigest()[:12]


class Box(queue.Queue):
    """Messages waiting for one browser. It is dead once that browser stops reading them."""

    def __init__(self):
        super().__init__(200)
        self.dead = False


class Room:
    def __init__(self, host=None):
        self.host = host  # public id of the host (online only)
        self.clients = {}  # queue -> [public id, is_host]
        self.v, self.data = 0, None
        self.alive = {}  # public id -> when we last heard from them (online only)
        self.shown = None  # the list of people the host was last told about
        self.used = False
        self.empty_since = self.hostless_since = time.monotonic()

    def push(self, msg, host_only=False):
        for q, (_, h) in list(self.clients.items()):
            if h or not host_only:
                self.send(q, msg)

    def send(self, box, msg):
        """Never waits: LOCK is held here, so waiting on one stuck browser would freeze every room."""
        try:
            box.put_nowait(msg)
        except queue.Full:
            box.dead = True  # hang up, and it gets the latest state when it reconnects
            self.clients.pop(box, None)
            if not self.clients:
                self.empty_since = time.monotonic()

    def present(self):
        ids = {c for c, _ in self.clients.values()}
        if ONLINE:
            now = time.monotonic()
            ids = {c for c in ids if now - self.alive.get(c, 0) < QUIET_AFTER}
        return sorted(ids)

    def tell_online(self, force=False):
        ids = self.present()
        if force or ids != self.shown:
            self.shown = ids
            self.push({'t': 'online', 'ids': ids}, True)

    def enter(self, cid, host):
        box = Box()
        if host:
            for o, c in list(self.clients.items()):
                if c[1]:
                    c[1] = False
                    self.send(o, {'t': 'replaced'})
        self.clients[box] = [cid, host]
        self.alive[cid] = time.monotonic()
        self.used = True
        self.send(box, {'t': 'hello', 'me': cid, 'host': host, 'v': self.v, 'data': self.data})
        self.tell_online(True)
        return box

    def leave(self, box):
        self.clients.pop(box, None)
        if not self.clients:
            self.empty_since = time.monotonic()
        self.tell_online(True)

    def check_host(self):
        """Online, if the host has gone quiet, someone else's browser takes over."""
        here = self.present()
        now = time.monotonic()
        if any(h and c in here for c, h in self.clients.values()):
            self.hostless_since = now
            return
        if now - self.hostless_since < 5 or not here:
            return
        try:
            seats = [s['id'] for s in self.data['room']['seats']]
        except (TypeError, KeyError):
            seats = []
        new = next((s for s in seats if s in here), here[0])
        for q, c in list(self.clients.items()):
            if c[1]:
                c[1] = False
                self.send(q, {'t': 'guest', 'v': self.v, 'data': self.data})
        box = [q for q, c in self.clients.items() if c[0] == new][-1]  # their newest tab
        self.clients[box][1] = True
        self.host = new
        self.hostless_since = now
        self.send(box, {'t': 'host', 'v': self.v, 'data': self.data})
        self.tell_online(True)


ROOMS = {} if ONLINE else {'': Room()}
MADE = []  # when recent rooms were made


def make_room(host, wanted=None):
    now = time.monotonic()
    with LOCK:
        MADE[:] = [t for t in MADE if now - t < 60]
        if len(ROOMS) >= MAX_ROOMS or len(MADE) >= NEW_PER_MINUTE:
            return None
        # After a restart, a host may bring its room back under the same code.
        code = wanted if wanted and CODE.fullmatch(wanted) else None
        if code in ROOMS:
            return None
        while not code or code in ROOMS:
            code = ''.join(secrets.choice(LETTERS) for _ in range(5))
        ROOMS[code] = Room(host)
        MADE.append(now)
        return code


def housekeeping():
    while True:
        time.sleep(1)
        now = time.monotonic()
        with LOCK:
            for code, r in list(ROOMS.items()):
                try:  # trouble in one room must not stop the others
                    if r.clients:
                        r.tell_online()
                        r.check_host()
                    elif now - r.empty_since > (EMPTY_AFTER if r.used else UNUSED_AFTER):
                        del ROOMS[code]
                except Exception:
                    traceback.print_exc()


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))
        return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'
    finally:
        s.close()


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 120  # hang up on connections that say nothing (longer than the web host's proxy waits)

    def log_message(self, *a):
        pass

    def out(self, code, body=b'', kind='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def json(self, data, code=200):
        self.out(code, json.dumps(data).encode())

    def on_this_computer(self):
        """Opened here, at localhost. The Host check stops other websites posing as localhost."""
        name = self.headers.get('Host', '').rsplit(':', 1)[0]
        return self.client_address[0] == '127.0.0.1' and name in ('localhost', '127.0.0.1')

    def from_other_site(self):
        return self.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site')

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if ONLINE and CODE.fullmatch(u.path[1:].upper()):
            return self.file('/index.html')
        if u.path == '/':
            # The Wi-Fi link opened on the host's own computer would make a second player.
            if (
                not ONLINE
                and self.client_address[0] == self.connection.getsockname()[0]
                and not self.on_this_computer()
            ):
                self.send_response(302)
                self.send_header('Location', 'http://localhost:%d/' % PORT)
                self.send_header('Content-Length', '0')
                return self.end_headers()
            return self.file('/index.html')
        if u.path == '/js/mode.js':
            mode = 'const MULTIPLAYER = true;\nconst ONLINE = %s;\n' % ('true' if ONLINE else 'false')
            return self.out(200, mode.encode(), 'text/javascript')
        if u.path == '/health':
            # The web host restarts the server if this fails, so check that rooms still respond.
            ok = LOCK.acquire(timeout=3)
            if ok:
                LOCK.release()
            return self.json({}, 200 if ok else 503)
        if u.path == '/info':
            if not ONLINE:
                return self.json({'url': 'http://%s:%d' % (lan_ip(), PORT)})
            with LOCK:
                return self.json({}, 200 if q.get('room') in ROOMS else 404)
        if u.path == '/events' and self.command == 'GET' and not self.from_other_site():
            return self.events(q)
        self.file(u.path)

    def file(self, path):
        if path not in FILES:
            return self.out(404)
        with open(os.path.join(WEB, *path[1:].split('/')), 'rb') as f:
            self.out(200, f.read(), TYPES[os.path.splitext(path)[1]] + '; charset=utf-8')

    def events(self, q):
        if not 8 <= len(q.get('id', '')) <= 80:
            return self.out(400)
        cid = pub(q['id'])
        with LOCK:
            room = ROOMS.get(q.get('room', ''))
            if not room:
                box, problem = None, 404
            elif len(room.clients) >= MAX_CLIENTS or sum(len(r.clients) for r in ROOMS.values()) >= MAX_TOTAL:
                box, problem = None, 503
            else:
                box = room.enter(cid, room.host == cid if ONLINE else self.on_this_computer())
        if not box:
            return self.out(problem)
        self.close_connection = True
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Cache-Control', 'no-store, no-transform')
            self.send_header('X-Accel-Buffering', 'no')
            self.send_header('Connection', 'close')
            self.end_headers()
            while not box.dead:
                try:
                    m = box.get(timeout=1)
                except queue.Empty:
                    m = {'t': 'tick'}
                self.wfile.write(b'data: ' + json.dumps(m).encode() + b'\n\n')
                self.wfile.flush()
        except OSError:
            pass
        finally:
            with LOCK:
                room.leave(box)

    def do_POST(self):
        # The custom header keeps other websites from posting here.
        secret = self.headers.get('X-Id', '')
        try:
            n = int(self.headers.get('Content-Length', 0))
        except ValueError:
            n = -1
        me = pub(secret)
        code = self.headers.get('X-Room', '')
        with LOCK:
            room = ROOMS.get(code)
            host = bool(room) and (room.host == me if ONLINE else self.on_this_computer())
        if not 8 <= len(secret) <= 80 or self.from_other_site() or not 0 <= n <= (300000 if host else 3000):
            self.close_connection = True
            return self.out(400)
        try:
            d = json.loads(self.rfile.read(n))
        except (ValueError, RecursionError):
            return self.out(400)
        if not isinstance(d, dict):
            return self.out(400)
        if ONLINE and self.path == '/new':
            wanted = d.get('code')
            made = make_room(me, wanted if isinstance(wanted, str) else None)
            return self.json({'code': made}, 200 if made else 503)
        if not room:
            return self.out(404)
        with LOCK:
            if ONLINE and any(c == me for c, _ in room.clients.values()):
                room.alive[me] = time.monotonic()
            if self.path == '/alive':
                return self.json({})
            if self.path == '/state' and host:
                if isinstance(d.get('v'), int) and d['v'] > room.v:
                    room.v, room.data = d['v'], d.get('data')
                    room.push({'t': 'state', 'v': room.v, 'data': room.data})
                return self.json({})
            if self.path == '/do':
                room.push({'t': 'do', 'from': me, 'm': d}, True)
                return self.json({})
        self.out(404)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 64

    def handle_error(self, *a):
        if not isinstance(sys.exc_info()[1], OSError):  # people disconnecting is normal
            traceback.print_exc()


def run_online():
    global PORT
    PORT = int(os.environ.get('PORT', 8200))
    srv = Server(('0.0.0.0', PORT), H)
    threading.Thread(target=housekeeping, daemon=True).start()
    print('Peak Time is online on port %d' % PORT, flush=True)
    srv.serve_forever()


def run_at_home():
    global PORT
    srv = None
    for p in range(8123, 8140):
        try:
            srv = Server(('0.0.0.0', p), H)
            PORT = p
            break
        except OSError:
            continue
    if not srv:
        sys.exit('Could not find a free port. Restart your Mac and try again.')
    here = 'http://localhost:%d' % PORT
    print(
        '\n  Peak Time is running.\n\n  Friends on your Wi-Fi open:  http://%s:%d\n\n  On this computer, open:      %s\n  (it should open by itself, and it makes you the host)\n\n  Keep this window open while you play. Close it to stop.\n'
        % (lan_ip(), PORT, here),
        flush=True,
    )
    if '--quiet' not in sys.argv:
        threading.Timer(0.6, webbrowser.open, [here]).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n  Stopped.')


if __name__ == '__main__':
    run_online() if ONLINE else run_at_home()
