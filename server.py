"""Peak Time over Wi-Fi. Python standard library only.

The host's browser tab runs the rules. This serves the page and passes messages.
Whoever opens the game on this computer is the host.
"""

import hashlib, json, os, queue, secrets, socket, sys, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web')
TYPES = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml'}
# Only these can be downloaded, whatever path is asked for.
FILES = {
    '/' + os.path.relpath(os.path.join(d, f), WEB).replace(os.sep, '/')
    for d, _, fs in os.walk(WEB)
    for f in fs
    if os.path.splitext(f)[1] in TYPES
}
BOOT = secrets.token_hex(4)
LOCK = threading.Lock()
CLIENTS = {}  # queue -> (public id, is_host)
STATE = {'v': 0, 'data': None}
PORT = 0
MAX_CLIENTS = 40


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))
        return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'
    finally:
        s.close()


def pub(secret):
    return hashlib.sha256(secret.encode()).hexdigest()[:12]


def push(msg, host_only=False):
    with LOCK:
        qs = [q for q, (_, h) in CLIENTS.items() if h or not host_only]
    for q in qs:
        try:
            q.put_nowait(msg)
        except queue.Full:
            pass


def online():
    with LOCK:
        ids = sorted({c for c, _ in CLIENTS.values()})
    push({'t': 'online', 'ids': ids}, True)


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def out(self, code, body=b'', kind='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def on_this_computer(self):
        """Opened here, at localhost. The Host check stops other websites posing as localhost."""
        name = self.headers.get('Host', '').rsplit(':', 1)[0]
        return self.client_address[0] == '127.0.0.1' and name in ('localhost', '127.0.0.1')

    def from_other_site(self):
        return self.headers.get('Sec-Fetch-Site') in ('cross-site', 'same-site')

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == '/':
            # The Wi-Fi link opened on the host's own computer would make a second player.
            if (
                self.client_address[0] == self.connection.getsockname()[0]
                and not self.on_this_computer()
            ):
                self.send_response(302)
                self.send_header('Location', 'http://localhost:%d/' % PORT)
                self.send_header('Content-Length', '0')
                return self.end_headers()
            return self.file('/index.html')
        if u.path == '/js/mode.js':
            return self.out(200, b'const MULTIPLAYER = true;', 'text/javascript')
        if u.path == '/info':
            return self.out(200, json.dumps({'url': 'http://%s:%d' % (lan_ip(), PORT)}).encode())
        if u.path == '/events' and not self.from_other_site():
            return self.events(q)
        self.file(u.path)

    def file(self, path):
        if path not in FILES:
            return self.out(404)
        with open(os.path.join(WEB, *path[1:].split('/')), 'rb') as f:
            self.out(200, f.read(), TYPES[os.path.splitext(path)[1]] + '; charset=utf-8')

    def events(self, q):
        cid = q.get('id', '')
        host = self.on_this_computer()
        if not 8 <= len(cid) <= 80:
            return self.out(400)
        box = queue.Queue(200)
        with LOCK:
            if len(CLIENTS) >= MAX_CLIENTS:
                full = True
            else:
                full = False
                if host:
                    for o, (c, h) in list(CLIENTS.items()):
                        if h:
                            o.put_nowait({'t': 'replaced'})
                            CLIENTS[o] = (c, False)
                CLIENTS[box] = (pub(cid), host)
                box.put(
                    {
                        't': 'hello',
                        'me': pub(cid),
                        'host': host,
                        'boot': BOOT,
                        'v': STATE['v'],
                        'data': STATE['data'],
                    }
                )
        if full:
            return self.out(503)
        self.close_connection = True
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Connection', 'close')
            self.end_headers()
            online()
            while True:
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
                CLIENTS.pop(box, None)
            online()

    def do_POST(self):
        try:
            n = int(self.headers.get('Content-Length', 0))
        except ValueError:
            n = -1
        host = self.on_this_computer()
        # custom header keeps other websites from posting here
        if (
            n < 0
            or n > (300000 if host else 3000)
            or not self.headers.get('X-Id')
            or self.from_other_site()
        ):
            self.close_connection = True
            return self.out(400)
        try:
            d = json.loads(self.rfile.read(n))
        except ValueError:
            return self.out(400)
        if not isinstance(d, dict):
            return self.out(400)
        if self.path == '/state' and host:
            with LOCK:
                ok = isinstance(d.get('v'), int) and d['v'] > STATE['v']
                if ok:
                    STATE.update(v=d['v'], data=d.get('data'))
            if ok:
                push({'t': 'state', 'boot': BOOT, 'v': d['v'], 'data': d.get('data')})
            return self.out(200, b'{}')
        if self.path == '/do':
            push({'t': 'do', 'from': pub(self.headers['X-Id']), 'm': d}, True)
            return self.out(200, b'{}')
        self.out(404)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def handle_error(self, *a):
        pass


if __name__ == '__main__':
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
