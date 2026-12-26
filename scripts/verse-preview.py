"""Run python3 scripts/verse-preview.py for the standalone, read-only star verse demo."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

here = Path(__file__).resolve()
files = {
    '/': (here.with_suffix('.html'), 'text/html'),
    '/js/star-verse.js': (here.parents[1] / 'web/assets/js/star-verse.js', 'text/javascript'),
    '/verses.json': (here.parents[1] / 'web/assets/verses.json', 'application/json'),
}


class Reader(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in files:
            return self.send_error(404)
        file, mime = files[path]
        data = file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 8767), Reader) as server:
        print('星语试读  http://127.0.0.1:8767/', flush=True)
        server.serve_forever()
