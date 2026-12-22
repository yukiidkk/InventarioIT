# services/acceso.py — Autenticación por token y control de acceso por privilegio.
#
# Todo el control de permisos del backend vive aquí:
#   * emitir_token / leer_token: el login entrega un token firmado y todas las rutas lo exigen.
#   * POLITICA_RESTRINGIDOS: qué rutas no puede usar el rol restringido ("Usuario general").
#   * verificar_acceso: se ejecuta antes de cada petición a /api (ver routes/__init__.py).
#
# El privilegio NO viaja en el token: se consulta en la BD en cada petición, así que un cambio
# de privilegios (o borrar al usuario) surte efecto de inmediato.

import hashlib
import hmac
import os

from flask import g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from config import SUPABASE_KEY
from db import supabase

TOKEN_VIDA_SEGUNDOS = 12 * 60 * 60  # 12 horas

# Rutas (sin el prefijo /api) que no exigen sesión
RUTAS_PUBLICAS = {'/login'}

# Valores de `usuarios.privilegios` con acceso limitado (sin distinguir mayúsculas).
# "Usuario" es el valor que hoy ofrece el formulario de usuarios; "Usuario general" se
# incluye por si el rol se renombra.
PRIVILEGIOS_RESTRINGIDOS = {'usuario', 'usuario general'}

# Rutas prohibidas para el rol restringido: (método o '*', ruta tal como la declara Flask, sin /api).
# Las lecturas de categorías y áreas (GET) siguen permitidas: los filtros y formularios de
# activos las necesitan; lo prohibido es administrarlas.
POLITICA_RESTRINGIDOS = [
    ('*',      '/usuarios'),
    ('*',      '/usuarios/<int:id>'),
    ('POST',   '/categorias'),
    ('PUT',    '/categorias/<int:id>'),
    ('DELETE', '/categorias/<int:id>'),
    ('POST',   '/areas'),
    ('PUT',    '/areas/<int:id>'),
    ('DELETE', '/areas/<int:id>'),
    ('GET',    '/activos/<int:id>/historial'),
    ('POST',   '/activos/responsiva'),
]


def _clave_secreta():
    explicita = os.environ.get('APP_SECRET_KEY')
    if explicita:
        return explicita
    # Sin variable de entorno: se deriva de la clave privada ya existente (no se guarda nada nuevo)
    return hmac.new(SUPABASE_KEY.encode('utf-8'), b'inventario-sesion-v1', hashlib.sha256).hexdigest()


_serializador = URLSafeTimedSerializer(_clave_secreta(), salt='sesion')


def emitir_token(id_usuario):
    return _serializador.dumps({'id': id_usuario})


def leer_token(token):
    """Devuelve el id de usuario del token, o None si es inválido o expiró."""
    try:
        datos = _serializador.loads(token, max_age=TOKEN_VIDA_SEGUNDOS)
    except (BadSignature, SignatureExpired):
        return None
    return datos.get('id') if isinstance(datos, dict) else None


def es_restringido(privilegios):
    return (privilegios or '').strip().lower() in PRIVILEGIOS_RESTRINGIDOS


def ruta_prohibida_para_restringidos(metodo, ruta):
    return any(m in ('*', metodo) and r == ruta for m, r in POLITICA_RESTRINGIDOS)


def verificar_acceso():
    """before_request: exige sesión válida y aplica la política del rol restringido."""
    # El preflight de CORS no lleva credenciales; las rutas inexistentes las resuelve Flask (404)
    if request.method == 'OPTIONS' or request.url_rule is None:
        return None

    ruta = request.url_rule.rule
    if ruta.startswith('/api'):
        ruta = ruta[len('/api'):]
    if ruta in RUTAS_PUBLICAS:
        return None

    cabecera = request.headers.get('Authorization', '')
    token = cabecera[7:].strip() if cabecera.lower().startswith('bearer ') else ''
    id_usuario = leer_token(token) if token else None
    if id_usuario is None:
        return jsonify({'error': 'Sesión no válida. Inicia sesión de nuevo.'}), 401

    respuesta = supabase.table('usuarios') \
        .select('id_usuario, privilegios') \
        .eq('id_usuario', id_usuario) \
        .limit(1) \
        .execute()
    if not respuesta.data:
        return jsonify({'error': 'Sesión no válida. Inicia sesión de nuevo.'}), 401

    g.usuario = respuesta.data[0]

    if es_restringido(g.usuario['privilegios']) and ruta_prohibida_para_restringidos(request.method, ruta):
        return jsonify({'error': 'No tienes permiso para realizar esta acción.'}), 403

    return None
