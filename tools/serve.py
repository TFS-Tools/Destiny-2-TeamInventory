"""Local dev server for Dev/ that applies the rules in Dev/_headers.

Cloudflare Pages reads Dev/_headers. This server does the same (simple subset:
path patterns with "*", "! Name" to remove a header), so that a local test
also tests the Content-Security-Policy.

Usage:  python tools/serve.py [port]      (default port 8080)
Do not use port 8000: Bungie.net CORS blocks some headers for localhost:8000.
"""
import fnmatch
import http.server
import os
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'Dev')
ROOT = os.path.normpath(ROOT)


def load_rules():
    rules = []  # list of (pattern, [(name, value or None)])
    path = os.path.join(ROOT, '_headers')
    if not os.path.exists(path):
        return rules
    with open(path, encoding='utf-8') as f:
        for raw in f:
            line = raw.rstrip('\n')
            if not line.strip() or line.lstrip().startswith('#'):
                continue
            if not line[0].isspace():
                rules.append((line.strip(), []))
            elif rules:
                item = line.strip()
                if item.startswith('!'):
                    rules[-1][1].append((item[1:].strip(), None))
                else:
                    name, _, value = item.partition(':')
                    rules[-1][1].append((name.strip(), value.strip()))
    return rules


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        url_path = self.path.split('?', 1)[0]
        headers = {}
        for pattern, items in load_rules():
            if fnmatch.fnmatchcase(url_path, pattern):
                for name, value in items:
                    key = name.lower()
                    if value is None:
                        headers.pop(key, None)
                    elif key in headers:
                        headers[key] = (headers[key][0], headers[key][1] + ', ' + value)
                    else:
                        headers[key] = (name, value)
        for name, value in headers.values():
            self.send_header(name, value)
        if 'cache-control' not in headers:
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler)
    print(f'Serving {ROOT} on http://localhost:{port}/ (with _headers rules)')
    server.serve_forever()
