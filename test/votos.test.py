#!/usr/bin/env python3
# Pruebas de las votaciones de un plan fijo (lib/votos.py, 30 nov 2026). Corren con un archivo
# temporal: nunca tocan Redis. Uso: python3 test/votos.test.py
import os, sys, tempfile, json

for k in ('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN', 'REDIS_REST_TOKEN'):
    os.environ.pop(k, None)
tmp = tempfile.mkdtemp()
os.environ['SOBRES_VOTOS_FILE'] = os.path.join(tmp, 'votos.json')
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lib'))
import votos as V

fallas = []
def prueba(nombre, cond):
    print(('  ✓ ' if cond else '  ✗ ') + nombre)
    if not cond: fallas.append(nombre)

prueba('sin votos al inicio', V.lista('examen', fresco=True) == [])
prueba('un plan que no existe no acepta votos ni se puede leer', V.votar('inventado', 'vaaaaaaaa1', 'Ana', 'sobres')[0] and V.lista('inventado') is None)
prueba('sólo «sobres» y «nojalo» (nada de editar)', V.votar('examen', 'vaaaaaaaa1', 'Ana', 'editar')[0] == 'Voto no válido')
prueba('pide nombre', V.votar('examen', 'vaaaaaaaa1', ' ', 'sobres')[0] == 'Escribe tu nombre')
prueba('pide identificador del dispositivo', V.votar('examen', 'x', 'Ana', 'sobres')[0])
err, L = V.votar('examen', 'vaaaaaaaa1', '  Ana   Sofía <b> ', 'sobres')
prueba('guarda el voto con el nombre limpio', not err and L[0]['nombre'] == 'Ana Sofía b' and L[0]['voto'] == 'sobres')
V.votar('examen', 'vbbbbbbbb2', 'Luis', 'nojalo')
err, L = V.votar('examen', 'vaaaaaaaa1', 'Ana Sofía', 'nojalo')
prueba('cambiar de voto no duplica a la persona', len(L) == 2 and sorted(x['voto'] for x in L) == ['nojalo', 'nojalo'])
prueba('nunca se publica el identificador completo', all(len(x['id']) <= 6 for x in L))
prueba('nombre de máximo 32 letras', len(V.limpia_nombre('x' * 80)) == 32)
d = json.load(open(os.environ['SOBRES_VOTOS_FILE']))
prueba('se guarda por plan y por dispositivo', set(d) == {'examen'} and set(d['examen']) == {'vaaaaaaaa1', 'vbbbbbbbb2'})

# Votos de prueba borrados: sólo ese registro exacto desaparece; si el mismo teléfono vota otra vez, cuenta.
d = json.load(open(os.environ['SOBRES_VOTOS_FILE']))
d['examen']['vvav1kXXXXXX'] = {'nombre': 'chris', 'voto': 'sobres', 't': 1796054028100}
json.dump(d, open(os.environ['SOBRES_VOTOS_FILE'], 'w'))
prueba('el voto de prueba borrado ya no aparece', not any(x['nombre'] == 'chris' for x in V.lista('examen', fresco=True)))
err, L = V.votar('examen', 'vvav1kXXXXXX', 'chris', 'sobres')
prueba('si ese teléfono vuelve a votar, su voto nuevo sí cuenta', any(x['nombre'] == 'chris' for x in L))

print('✓ todas pasaron' if not fallas else '✗ fallaron: ' + ', '.join(fallas))
sys.exit(1 if fallas else 0)
