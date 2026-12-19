#!/usr/bin/env python3
"""Visit Circle local server.

Run:  python server.py        (or double-click START-WINDOWS.bat / start-mac.command)
Then open the address it prints on your laptop. Phones on the same Wi-Fi can
scan the QR codes and everything syncs between them. No accounts, no internet needed
(except fonts and the photo QR reader).

Data is saved in visit-circle-data.json next to this file.
"""
import http.server, json, os, socket, sys, threading, time, webbrowser

PORT = int(os.environ.get('PORT', '8080'))
ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'visit-circle-data.json')
LOCK = threading.Lock()

DEMO = {
    'design': {'name': 'Glow Studio', 'type': 'salon', 'color': '#be185d', 'total': 6,
               'reward': 'Free haircut', 'bonus': 'Free head massage', 'offer': '₹200 off your first visit',
               'news': 'Keratin spa is 20% off this week', 'cool': 1, 'minBill': 0,
               'staff': ['Anita', 'Ravi', 'Owner']},
    'staff_pin': '1234', 'owner_pin': '4321', 'created': int(time.time() * 1000)}


def load():
    try:
        with open(DATA, encoding='utf-8') as f:
            d = json.load(f)
    except (OSError, ValueError):
        d = {'rev': 0, 'docs': {}}
    if 'vcbiz/demo' not in d['docs']:
        d['docs']['vcbiz/demo'] = DEMO
        d['rev'] += 1
    return d


STATE = load()


def save():
    tmp = DATA + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(STATE, f, ensure_ascii=False)
    os.replace(tmp, DATA)


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('10.255.255.255', 1))
        return s.getsockname()[0]
    except OSError:
        return '127.0.0.1'
    finally:
        s.close()


def ok_path(p):
    parts = p.split('/')
    return (len(parts) == 2 and parts[0] in ('vcbiz', 'vccards', 'vcevents')
            and 0 < len(parts[1]) <= 80 and all(c.isalnum() or c in '-_' for c in parts[1]))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, fmt, *args):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/config.js':
            try:
                with open(os.path.join(ROOT, 'config.js'), encoding='utf-8') as f:
                    cfg = f.read()
            except OSError:
                cfg = ''
            if 'sb_' in cfg or 'eyJ' in cfg:
                return super().do_GET()  # Supabase keys are set: use the online database
            b = b'window.VC_CONFIG = { localServer: true, business: "demo" };'
            self.send_response(200)
            self.send_header('Content-Type', 'application/javascript')
            self.send_header('Content-Length', str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        if path == '/api/docs':
            with LOCK:
                return self.send_json({'rev': STATE['rev'], 'docs': STATE['docs']})
        if path in ('/visit-circle-data.json', '/server.py'):
            self.send_error(404)
            return
        return super().do_GET()

    def do_POST(self):
        if self.path != '/api/write':
            self.send_error(404)
            return
        try:
            n = int(self.headers.get('Content-Length', '0'))
            if n > 2_000_000:
                raise ValueError('too large')
            ops = json.loads(self.rfile.read(n) or b'{}').get('ops', [])
            with LOCK:
                for op in ops[:200]:
                    p = str(op.get('path', ''))
                    if not ok_path(p):
                        raise ValueError('bad path ' + p)
                    if op.get('delete'):
                        STATE['docs'].pop(p, None)
                    elif isinstance(op.get('data'), dict):
                        STATE['docs'][p] = op['data']
                STATE['rev'] += 1
                save()
                rev = STATE['rev']
            self.send_json({'ok': True, 'rev': rev})
        except Exception as e:  # noqa: BLE001
            self.send_json({'ok': False, 'error': str(e)}, 400)


def main():
    with LOCK:
        save()
    srv = http.server.ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    ip = lan_ip()
    url = f'http://{ip}:{PORT}/'
    print('\n  Visit Circle is running.\n')
    print(f'  On this laptop open:   {url}')
    print(f'  Phones on the same Wi-Fi: scan the QR on that page, or type {url}')
    print('\n  Staff PIN 1234 · Owner PIN 4321 · Press Ctrl+C to stop.\n')
    if '--no-browser' not in sys.argv:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n  Stopped.')


if __name__ == '__main__':
    main()
