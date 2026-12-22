# routes/auth.py — Inicio de sesión

from flask import Blueprint, request, jsonify

from db import supabase
from services import limite_intentos
from services.acceso import emitir_token
from services.seguridad import hashear, es_hash, verificar

bp = Blueprint('auth', __name__)


@bp.route('/login', methods=['POST'])
def login():
    body = request.get_json() or {}
    usuario = body.get('usuario', '').strip()
    contrasena = body.get('contrasena', '').strip()

    if not usuario or not contrasena:
        return jsonify({'error': 'Usuario y contraseña son requeridos.'}), 400

    ip = request.remote_addr

    espera = limite_intentos.segundos_bloqueado(usuario, ip)
    if espera:
        minutos = (espera + 59) // 60
        respuesta = jsonify({'error': f'Demasiados intentos fallidos. Intenta de nuevo en {minutos} min.'})
        respuesta.headers['Retry-After'] = str(espera)
        return respuesta, 429

    response = supabase.table('usuarios') \
        .select('id_usuario, nombre_usuario, apellidos, privilegios, usuario, contrasena') \
        .eq('usuario', usuario) \
        .limit(1) \
        .execute()

    if not response.data:
        limite_intentos.registrar_fallo(usuario, ip)
        return jsonify({'error': 'Usuario o contraseña incorrectos.'}), 401

    user = response.data[0]

    if not verificar(contrasena, user['contrasena']):
        limite_intentos.registrar_fallo(usuario, ip)
        return jsonify({'error': 'Usuario o contraseña incorrectos.'}), 401

    limite_intentos.limpiar(usuario, ip)

    # Migración transparente: si seguía en texto plano, se guarda ya hasheada
    if not es_hash(user['contrasena']):
        supabase.table('usuarios') \
            .update({'contrasena': hashear(contrasena)}) \
            .eq('id_usuario', user['id_usuario']) \
            .execute()

    return jsonify({
        'id':          user['id_usuario'],
        'nombre':      user['nombre_usuario'],
        'apellidos':   user['apellidos'],
        'privilegios': user['privilegios'],
        'usuario':     user['usuario'],
        'token':       emitir_token(user['id_usuario'])
    }), 200
