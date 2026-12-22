# routes/estadisticas.py — Estadísticas, reportes exportables y datos del dashboard
# Solo traduce HTTP; el cálculo vive en services/

from datetime import date

from flask import Blueprint, Response, request, jsonify

from services.estadisticas import obtener_estadisticas, obtener_dashboard
from services.reportes import TIPOS, generar_reporte

bp = Blueprint('estadisticas', __name__)


def leer_rango(args):
    """Rango opcional (AAAA-MM-DD) sobre la fecha de alta del activo. Devuelve (desde, hasta, error)."""
    try:
        desde = date.fromisoformat(args['desde']) if args.get('desde') else None
        hasta = date.fromisoformat(args['hasta']) if args.get('hasta') else None
    except ValueError:
        return None, None, 'Formato de fecha inválido (usa AAAA-MM-DD).'

    if desde and hasta and desde > hasta:
        return None, None, 'La fecha inicial no puede ser posterior a la final.'

    return desde, hasta, None


@bp.route('/estadisticas', methods=['GET'])
def get_estadisticas():
    desde, hasta, error = leer_rango(request.args)
    if error:
        return jsonify({'error': error}), 400

    return jsonify(obtener_estadisticas(desde, hasta)), 200


@bp.route('/estadisticas/exportar', methods=['GET'])
def exportar_reporte():
    tipo = request.args.get('tipo', 'general')
    if tipo not in TIPOS:
        return jsonify({'error': 'Tipo de reporte inválido (general, categoria, area o estado).'}), 400

    desde, hasta, error = leer_rango(request.args)
    if error:
        return jsonify({'error': error}), 400

    nombre, contenido = generar_reporte(tipo, desde, hasta)
    return Response(
        contenido,
        mimetype='text/csv',
        headers={'Content-Disposition': f'attachment; filename="{nombre}"'}
    )


@bp.route('/dashboard', methods=['GET'])
def get_dashboard():
    return jsonify(obtener_dashboard()), 200
