# Sobres CDMX — votaciones de un plan fijo (30 nov 2026, fundador).
#
# Un plan armado a mano (p. ej. el de la clase: examen + tacos en Santa Fe) se comparte con una liga
# (sobres.mx/p/<id>). Quien la abre pone su nombre y vota «¡Sobres, me late!» o «No jalo»; todos ven
# cuántos van y quién votó qué. No se puede editar ni compartir desde ahí.
#
# Almacenamiento: un HASH de Redis por plan (clave sobres_votos_v1:<id>, campo = id del dispositivo).
# Es aparte del estado social (sobres_state_v1): votar aquí NO toca usuarios ni planes de SOBRES, y cada
# voto es una sola escritura atómica (HSET), así que dos votos al mismo tiempo no se pisan.
# Sin Redis (en local) se guarda en un archivo JSON (SOBRES_VOTOS_FILE) para probar sin tocar producción.
import json, os, re, threading, time

import sobres as S

PREFIJO = (os.environ.get('SOBRES_VOTOS_KEY') or 'sobres_votos_v1') + ':'
ARCHIVO = os.environ.get('SOBRES_VOTOS_FILE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'votos_local.json')
_MX = threading.Lock()

# Sólo estos planes aceptan votos (nadie puede inventar claves nuevas en la base).
PLANES = {'examen'}
VOTOS = {'sobres', 'nojalo'}
_CACHE = {}          # plan -> (momento, votos): evita leer Redis en cada consulta seguida
# Votos de prueba que el fundador pidió borrar (30 nov 2026): (plan, inicio del id, momento exacto del voto).
# Sólo ese registro exacto: si ese teléfono vuelve a votar, su voto nuevo sí cuenta.
BORRAR = {('examen', 'vvav1k', 1796054028100), ('examen', 'vvkdhe', 1796054300784)}
CACHE_S = 2.0


def limpia_nombre(n):
    n = re.sub(r'\s+', ' ', str(n or '')).strip()
    n = re.sub(r'[<>{}\[\]\\]', '', n)
    return n[:32]


def _id_ok(v):
    return bool(re.fullmatch(r'[A-Za-z0-9_-]{8,48}', str(v or '')))


def _leer_archivo():
    try:
        with open(ARCHIVO, encoding='utf-8') as fh:
            return json.load(fh)
    except Exception:
        return {}


def _escribir_archivo(d):
    tmp = ARCHIVO + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as fh:
        json.dump(d, fh, ensure_ascii=False)
    os.replace(tmp, ARCHIVO)


def lista(plan, fresco=False):
    """Votos del plan: [{id, nombre, voto, t}], el más antiguo primero."""
    if plan not in PLANES:
        return None
    ahora = time.time()
    c = _CACHE.get(plan)
    if not fresco and c and ahora - c[0] < CACHE_S:
        return c[1]
    if S.REDIS_ON:
        try:
            raw = S._cmd('HGETALL', PREFIJO + plan) or []
        except Exception as e:
            print('[votos] lectura falló:', e, flush=True)
            return c[1] if c else []
        d = {}
        for i in range(0, len(raw) - 1, 2):
            try:
                d[raw[i]] = json.loads(raw[i + 1])
            except Exception:
                pass
        for k in [k for k, v in d.items() if (plan, k[:6], v.get('t')) in BORRAR]:
            d.pop(k, None)
            try:
                S._cmd('HDEL', PREFIJO + plan, k)
            except Exception as e:
                print('[votos] no se pudo borrar un voto de prueba:', e, flush=True)
    else:
        with _MX:
            d = _leer_archivo().get(plan, {})
        d = {k: v for k, v in d.items() if (plan, k[:6], v.get('t')) not in BORRAR}
    out = sorted(({'id': k[:6], 'nombre': v.get('nombre', ''), 'voto': v.get('voto'), 't': v.get('t', 0)}
                  for k, v in d.items() if v.get('voto') in VOTOS), key=lambda x: x['t'])
    _CACHE[plan] = (ahora, out)
    return out


def votar(plan, quien, nombre, voto):
    """Guarda (o cambia) el voto de un dispositivo. Devuelve (error, votos)."""
    if plan not in PLANES:
        return 'Ese plan no existe', None
    if not _id_ok(quien):
        return 'Falta tu identificador', None
    nombre = limpia_nombre(nombre)
    if len(nombre) < 2:
        return 'Escribe tu nombre', None
    if voto not in VOTOS:
        return 'Voto no válido', None
    reg = json.dumps({'nombre': nombre, 'voto': voto, 't': int(time.time() * 1000)}, ensure_ascii=False)
    if S.REDIS_ON:
        try:
            S._cmd('HSET', PREFIJO + plan, quien, reg)
        except Exception as e:
            print('[votos] escritura falló:', e, flush=True)
            return 'No se pudo guardar tu voto, intenta otra vez', None
    else:
        with _MX:
            d = _leer_archivo()
            d.setdefault(plan, {})[quien] = json.loads(reg)
            _escribir_archivo(d)
    return None, lista(plan, fresco=True)
