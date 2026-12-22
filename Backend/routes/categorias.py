# routes/categorias.py — CRUD de categorías

from flask import Blueprint, request, jsonify

from db import supabase
from services.duplicados import existe

bp = Blueprint('categorias', __name__)

MSG_DUPLICADA = 'Ya existe una categoría con ese nombre.'


@bp.route('/categorias', methods=['GET'])
def get_categorias():
    response = supabase.table('categorias') \
        .select('id_categoria, nombre_categoria, usuarios:usuarios_id_usuario ( nombre_usuario, apellidos )') \
        .order('id_categoria') \
        .execute()

    resultado = []
    for c in response.data:
        u = c.get('usuarios')
        resultado.append({
            'id_categoria':     c['id_categoria'],
            'nombre_categoria': c['nombre_categoria'],
            'creado_por':       f"{u['nombre_usuario']} {u['apellidos']}" if u else 'Desconocido'
        })

    return jsonify(resultado), 200


@bp.route('/categorias', methods=['POST'])
def create_categoria():
    body = request.get_json() or {}
    nombre = (body.get('nombre_categoria') or '').strip()
    usuario_id = body.get('usuario_id')

    if not nombre or not usuario_id:
        return jsonify({'error': 'Nombre y usuario son requeridos.'}), 400

    if existe('categorias', 'nombre_categoria', nombre, 'id_categoria'):
        return jsonify({'error': MSG_DUPLICADA}), 409

    response = supabase.table('categorias') \
        .insert({'nombre_categoria': nombre, 'usuarios_id_usuario': usuario_id}) \
        .execute()

    return jsonify(response.data[0]), 201


@bp.route('/categorias/<int:id>', methods=['PUT'])
def update_categoria(id):
    body = request.get_json() or {}
    nombre = (body.get('nombre_categoria') or '').strip()

    if not nombre:
        return jsonify({'error': 'El nombre es requerido.'}), 400

    if existe('categorias', 'nombre_categoria', nombre, 'id_categoria', excluir_id=id):
        return jsonify({'error': MSG_DUPLICADA}), 409

    response = supabase.table('categorias') \
        .update({'nombre_categoria': nombre}) \
        .eq('id_categoria', id) \
        .execute()

    if not response.data:
        return jsonify({'error': 'Categoría no encontrada.'}), 404

    return jsonify(response.data[0]), 200


@bp.route('/categorias/<int:id>', methods=['DELETE'])
def delete_categoria(id):
    supabase.table('categorias').delete().eq('id_categoria', id).execute()
    return jsonify({'mensaje': 'Categoría eliminada correctamente.'}), 200
