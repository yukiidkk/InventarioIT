# routes/areas.py — CRUD de áreas

from flask import Blueprint, request, jsonify

from db import supabase
from services.duplicados import existe

bp = Blueprint('areas', __name__)

MSG_DUPLICADA = 'Ya existe un área con ese nombre.'


@bp.route('/areas', methods=['GET'])
def get_areas():
    response = supabase.table('areas') \
        .select('id_area, nombre_area, usuarios:usuarios_id_usuario ( nombre_usuario, apellidos )') \
        .order('id_area') \
        .execute()

    resultado = []
    for a in response.data:
        u = a.get('usuarios')
        resultado.append({
            'id_area':     a['id_area'],
            'nombre_area': a['nombre_area'],
            'creado_por':  f"{u['nombre_usuario']} {u['apellidos']}" if u else 'Desconocido'
        })

    return jsonify(resultado), 200


@bp.route('/areas', methods=['POST'])
def create_area():
    body = request.get_json() or {}
    nombre = (body.get('nombre_area') or '').strip()
    usuario_id = body.get('usuario_id')

    if not nombre or not usuario_id:
        return jsonify({'error': 'Nombre y usuario son requeridos.'}), 400

    if existe('areas', 'nombre_area', nombre, 'id_area'):
        return jsonify({'error': MSG_DUPLICADA}), 409

    response = supabase.table('areas') \
        .insert({'nombre_area': nombre, 'usuarios_id_usuario': usuario_id}) \
        .execute()

    return jsonify(response.data[0]), 201


@bp.route('/areas/<int:id>', methods=['PUT'])
def update_area(id):
    body = request.get_json() or {}
    nombre = (body.get('nombre_area') or '').strip()

    if not nombre:
        return jsonify({'error': 'El nombre es requerido.'}), 400

    if existe('areas', 'nombre_area', nombre, 'id_area', excluir_id=id):
        return jsonify({'error': MSG_DUPLICADA}), 409

    response = supabase.table('areas') \
        .update({'nombre_area': nombre}) \
        .eq('id_area', id) \
        .execute()

    if not response.data:
        return jsonify({'error': 'Área no encontrada.'}), 404

    return jsonify(response.data[0]), 200


@bp.route('/areas/<int:id>', methods=['DELETE'])
def delete_area(id):
    supabase.table('areas').delete().eq('id_area', id).execute()
    return jsonify({'mensaje': 'Área eliminada correctamente.'}), 200
