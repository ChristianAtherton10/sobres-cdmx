# GET  /api/votos?p=<plan>  — votos del plan (quién y qué votó).
# POST /api/votos           — {p, quien, nombre, voto}: guarda o cambia el voto de ese dispositivo.
import json, os, sys
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import sobres as S
import votos as V


class handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        L = V.lista(S.query_param(self.path, 'p') or '')
        if L is None:
            return S.reply(self, 404, {'error': 'Ese plan no existe'})
        return S.reply(self, 200, {'votos': L})

    def do_POST(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
            b = json.loads(self.rfile.read(min(n, 4096)) or b'{}')
        except Exception:
            return S.reply(self, 400, {'error': 'json inválido'})
        if not S.REDIS_ON:
            return S.reply(self, 503, {'error': 'falta conectar la base de datos'})
        err, L = V.votar(b.get('p'), b.get('quien'), b.get('nombre'), b.get('voto'))
        if err:
            return S.reply(self, 400, {'error': err})
        return S.reply(self, 200, {'votos': L})
