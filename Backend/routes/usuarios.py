# routes/usuarios.py — CRUD de usuarios

from flask import Blueprint, request, jsonify

from db import supabase
from services.duplicados import existe, existe_combinacion
from services.seguridad import hashear
from services.usuarios import validar_usuario

bp = Blueprint('usuarios', __name__)


def mensaje_duplicado(datos, excluir_id=None):
    """Error si otro usuario repite el nombre de usuario, o el nombre y apellidos juntos; si no, None."""
    if existe('usuarios', 'usuario', datos['usuario'], 'id_usuario', excluir_id):
        return 'Ese nombre de usuario ya existe.'
    if existe_combinacion('usuarios', 'id_usuario',
                          {'nombre_usuario': datos['nombre_usuario'], 'apellidos': datos['apellidos']},
                          excluir_id):
        return 'Ya existe un usuario con ese nombre y apellidos.'
    return None

# Columnas que se devuelven al cliente: nunca incluyen la contraseña
COLUMNAS_PUBLICAS = 'id_usuario, nombre_usuario, apellidos, privilegios, usuario'


@bp.route('/usuarios', methods=['GET'])
def get_usuarios():
    response = supabase.table('usuarios') \
        .select(COLUMNAS_PUBLICAS) \
        .order('id_usuario') \
        .execute()
    return jsonify(response.data), 200


@bp.route('/usuarios/<int:id>', methods=['GET'])
def get_usuario(id):
    response = supabase.table('usuarios') \
        .select(COLUMNAS_PUBLICAS) \
        .eq('id_usuario', id) \
        .limit(1) \
        .execute()

    if not response.data:
        return jsonify({'error': 'Usuario no encontrado.'}), 404

    return jsonify(response.data[0]), 200


@bp.route('/usuarios', methods=['POST'])
def create_usuario():
    datos, error = validar_usuario(request.get_json() or {}, contrasena_obligatoria=True)
    if error:
        return jsonify({'error': error}), 400

    error = mensaje_duplicado(datos)
    if error:
        return jsonify({'error': error}), 409

    datos['contrasena'] = hashear(datos['contrasena'])
    response = supabase.table('usuarios').insert(datos).execute()
    creado = response.data[0]
    creado.pop('contrasena', None)
    return jsonify(creado), 201


@bp.route('/usuarios/<int:id>', methods=['PUT'])
def update_usuario(id):
    # La contraseña es opcional al modificar: vacía = se conserva la actual
    datos, error = validar_usuario(request.get_json() or {}, contrasena_obligatoria=False)
    if error:
        return jsonify({'error': error}), 400

    if datos['contrasena']:
        datos['contrasena'] = hashear(datos['contrasena'])
    else:
        datos.pop('contrasena')

    error = mensaje_duplicado(datos, excluir_id=id)
    if error:
        return jsonify({'error': error}), 409

    response = supabase.table('usuarios').update(datos).eq('id_usuario', id).execute()
    if not response.data:
        return jsonify({'error': 'Usuario no encontrado.'}), 404

    actualizado = response.data[0]
    actualizado.pop('contrasena', None)
    return jsonify(actualizado), 200


@bp.route('/usuarios/<int:id>', methods=['DELETE'])
def delete_usuario(id):
    try:
        supabase.table('usuarios').delete().eq('id_usuario', id).execute()
    except Exception as e:
        # Normalmente es una violación de FK: el usuario ya creó categorías, áreas, activos o historial
        print('Error al eliminar usuario:', e)
        return jsonify({
            'error': 'No se puede eliminar: el usuario tiene registros asociados (categorías, áreas, activos o historial).'
        }), 409

    return jsonify({'mensaje': 'Usuario eliminado correctamente.'}), 200
