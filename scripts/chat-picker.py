"""Run python3 scripts/chat-picker.py to edit the bundled AI suggestions."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HOST, PORT = '127.0.0.1', 8766
FILE = Path(__file__).resolve().parents[1] / 'web/assets/chat-prompts.json'
OPENINGS = ('chat', 'fox', 'cat', 'dongpo')
LISTS = ('questions', 'chatQuestions', 'dongpoQuestions')


def validate(data):
    if not isinstance(data, dict) or set(data) != {'zh', 'en'}:
        raise ValueError
    for group in data.values():
        if not isinstance(group, dict) or set(group) != {*OPENINGS, *LISTS}:
            raise ValueError
        texts = [group[key] for key in OPENINGS]
        for key in LISTS:
            rows = group[key]
            if not isinstance(rows, list) or not 1 <= len(rows) <= 200:
                raise ValueError
            texts.extend(rows)
        for text in texts:
            if not isinstance(text, str) or not text.strip() or len(text) > 200 or len(text.splitlines()) != 1:
                raise ValueError


class Editor(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def do_GET(self):
        if self.path == '/':
            content = Path(__file__).with_suffix('.html').read_bytes()
            mime = 'text/html'
        elif self.path == '/prompts':
            content, mime = FILE.read_bytes(), 'application/json'
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.end_headers()
        self.wfile.write(content)

    def do_POST(self):
        host = f'{HOST}:{PORT}'
        if (self.path != '/apply' or self.headers.get('Host') != host or
                self.headers.get('Origin') != 'http://' + host or
                self.headers.get('Content-Type') != 'application/json'):
            return self.send_error(403)
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 1000000:
                raise ValueError
            data = json.loads(self.rfile.read(length))
            validate(data)
            content = json.dumps(data, ensure_ascii=False, indent=2).encode() + b'\n'
        except (ValueError, RecursionError):
            return self.send_error(400)
        temp = FILE.with_suffix('.json.tmp')
        temp.write_bytes(content)
        temp.replace(FILE)
        self.send_response(204)
        self.end_headers()


if __name__ == '__main__':
    with HTTPServer((HOST, PORT), Editor) as server:
        print(f'AI 推荐语  http://{HOST}:{PORT}/', flush=True)
        server.serve_forever()
