# routes/activos.py — CRUD de activos, historial y cartas responsivas

from datetime import date

from flask import Blueprint, request, jsonify, Response

from db import supabase, limpiar_select
from services import etiquetas
from services.duplicados import existe
from services.red import normalizar_ip, normalizar_mac
from services.responsivas import ResponsivaError, generar_pdf, limpiar_persona, PERSONA_MAX

bp = Blueprint('activos', __name__)

IDENTIFICADOR_MAX = 50  # VARCHAR(50) en la tabla activos


def leer_identificador(body):
    """Devuelve (valor, error). El identificador es opcional: vacío se guarda como NULL."""
    valor = (body.get('identificador') or '').strip() or None
    if valor and len(valor) > IDENTIFICADOR_MAX:
        return None, f'El identificador no puede superar {IDENTIFICADOR_MAX} caracteres.'
    return valor, None


def leer_red(body):
    """Devuelve (ip, mac, error). Ambos son opcionales; si vienen, deben tener formato válido."""
    ip, error = normalizar_ip(body.get('direccion_ip'))
    if error:
        return None, None, error
    mac, error = normalizar_mac(body.get('direccion_mac'))
    if error:
        return None, None, error
    return ip, mac, None


def mensaje_duplicado(nombre, identificador, ip, mac, excluir_id=None):
    """Devuelve el error si otro activo repite nombre, identificador, IP o MAC; si no, None.

    Nombre e identificador se comparan sin distinguir mayúsculas. Identificador, IP y MAC solo
    cuentan si se capturaron (son opcionales).
    """
    repetidos = []
    if existe('activos', 'nombre_activo', nombre, 'id_activos', excluir_id):
        repetidos.append('el mismo nombre')
    if identificador and existe('activos', 'identificador', identificador, 'id_activos', excluir_id):
        repetidos.append('el mismo identificador')
    if ip and existe('activos', 'direccion_ip', ip, 'id_activos', excluir_id, exacto=True):
        repetidos.append('la misma dirección IP')
    if mac and existe('activos', 'direccion_mac', mac, 'id_activos', excluir_id, exacto=True):
        repetidos.append('la misma dirección MAC')

    if not repetidos:
        return None
    lista = repetidos[0] if len(repetidos) == 1 else ', '.join(repetidos[:-1]) + ' y ' + repetidos[-1]
    return f'Ya existe un activo con {lista}.'


@bp.route('/activos', methods=['GET'])
def get_activos():
    response = supabase.table('activos') \
        .select(limpiar_select('''
            id_activos,
            nombre_activo,
            identificador,
            estado,
            direccion_ip,
            direccion_mac,
            qr,
            categorias:categorias_id_categoria ( nombre_categoria ),
            areas:areas_id_area ( nombre_area ),
            usuarios:usuarios_id_usuario ( nombre_usuario, apellidos )
        ''')) \
        .order('id_activos') \
        .execute()

    resultado = []
    for a in response.data:
        cat = a.get('categorias')
        area = a.get('areas')
        u = a.get('usuarios')
        resultado.append({
            'id_activos':    a['id_activos'],
            'nombre_activo': a['nombre_activo'],
            'identificador': a.get('identificador') or '',
            'categoria':     cat['nombre_categoria'] if cat else 'Sin categoría',
            'area':          area['nombre_area'] if area else 'Sin área',
            'direccion_ip':  a.get('direccion_ip') or '—',
            'direccion_mac': a.get('direccion_mac') or '—',
            'estado':        a['estado'],
            'qr':            a['qr'],
            'creado_por':    f"{u['nombre_usuario']} {u['apellidos']}" if u else 'Desconocido'
        })

    return jsonify(resultado), 200


@bp.route('/activos/responsiva', methods=['POST'])
def generar_responsiva():
    body = request.get_json(silent=True) or {}

    ids = body.get('ids')
    if not isinstance(ids, list) or not ids or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
        return jsonify({'error': 'Selecciona al menos un activo.'}), 400
    ids = list(dict.fromkeys(ids))  # sin duplicados, conservando el orden

    persona = limpiar_persona(body.get('persona'))
    if not persona:
        return jsonify({'error': 'El nombre de la persona a cargo es requerido.'}), 400
    if len(persona) > PERSONA_MAX:
        return jsonify({'error': f'El nombre no puede superar {PERSONA_MAX} caracteres.'}), 400

    response = supabase.table('activos') \
        .select(limpiar_select('''
            id_activos,
            nombre_activo,
            identificador,
            categorias:categorias_id_categoria ( nombre_categoria )
        ''')) \
        .in_('id_activos', ids) \
        .execute()

    por_id = {a['id_activos']: a for a in response.data}
    if len(por_id) != len(ids):
        return jsonify({'error': 'Alguno de los activos seleccionados ya no existe.'}), 404

    activos = []
    for id_activo in ids:
        a = por_id[id_activo]
        cat = a.get('categorias')
        activos.append({
            'nombre_activo': a['nombre_activo'],
            'identificador': a.get('identificador') or '',
            'categoria':     cat['nombre_categoria'] if cat else ''
        })

    try:
        pdf = generar_pdf(activos, persona)
    except ResponsivaError as e:
        return jsonify({'error': str(e)}), e.status

    return Response(pdf, mimetype='application/pdf', headers={
        'Content-Disposition': 'attachment; filename="carta_responsiva.pdf"'
    })


@bp.route('/activos/<int:id>', methods=['GET'])
def get_activo(id):
    response = supabase.table('activos') \
        .select('id_activos, nombre_activo, identificador, estado, direccion_ip, direccion_mac, qr, categorias_id_categoria, areas_id_area') \
        .eq('id_activos', id) \
        .limit(1) \
        .execute()

    if not response.data:
        return jsonify({'error': 'Activo no encontrado.'}), 404

    return jsonify(response.data[0]), 200


@bp.route('/activos/<int:id>/historial', methods=['GET'])
def get_historial(id):
    response = supabase.table('historial_activo') \
        .select(limpiar_select('''
            id_historial,
            fecha,
            descripcion_cambio,
            usuarios:usuarios_id_usuario ( nombre_usuario, apellidos )
        ''')) \
        .eq('activos_id_activos', id) \
        .order('fecha', desc=True) \
        .order('id_historial', desc=True) \
        .execute()

    resultado = []
    for h in response.data:
        u = h.get('usuarios')
        resultado.append({
            'id_historial':       h['id_historial'],
            'fecha':              h['fecha'],
            'descripcion_cambio': h['descripcion_cambio'],
            'usuario':            f"{u['nombre_usuario']} {u['apellidos']}" if u else 'Desconocido'
        })

    return jsonify(resultado), 200


@bp.route('/activos/<int:id>/etiqueta', methods=['POST'])
def imprimir_etiqueta(id):
    response = supabase.table('activos') \
        .select('nombre_activo, identificador, qr') \
        .eq('id_activos', id) \
        .limit(1) \
        .execute()
    if not response.data:
        return jsonify({'error': 'Activo no encontrado.'}), 404

    try:
        etiquetas.imprimir(etiquetas.construir_jscript(response.data[0]))
    except etiquetas.EtiquetaError as e:
        return jsonify({'error': str(e)}), e.status

    return jsonify({'mensaje': 'Etiqueta enviada a la impresora.'}), 200


@bp.route('/activos', methods=['POST'])
def create_activo():
    body = request.get_json() or {}

    nombre     = (body.get('nombre_activo') or '').strip()
    estado     = (body.get('estado') or '').strip()
    categoria  = body.get('categorias_id_categoria')
    area       = body.get('areas_id_area')
    usuario_id = body.get('usuario_id')

    # Campos obligatorios según la tabla (NON-NULLABLE)
    if not nombre or not estado or not categoria or not area or not usuario_id:
        return jsonify({'error': 'Nombre, estado, categoría, área y usuario son requeridos.'}), 400

    identificador, error = leer_identificador(body)
    if error:
        return jsonify({'error': error}), 400

    ip, mac, error = leer_red(body)
    if error:
        return jsonify({'error': error}), 400

    error = mensaje_duplicado(nombre, identificador, ip, mac)
    if error:
        return jsonify({'error': error}), 409

    # 1. Insertar el activo con un QR temporal (se actualiza con el ID real)
    insert = supabase.table('activos').insert({
        'nombre_activo':           nombre,
        'identificador':           identificador,
        'estado':                  estado,
        'categorias_id_categoria': categoria,
        'areas_id_area':           area,
        'usuarios_id_usuario':     usuario_id,
        'direccion_ip':            ip,
        'direccion_mac':           mac,
        'qr':                      'PENDIENTE'
    }).execute()

    nuevo_id = insert.data[0]['id_activos']

    # 2. Generar el valor del QR con el ID real y actualizar
    update = supabase.table('activos') \
        .update({'qr': f"ACTIVO-{nuevo_id}"}) \
        .eq('id_activos', nuevo_id) \
        .execute()

    # 3. Registrar en el historial la creación del activo
    supabase.table('historial_activo').insert({
        'activos_id_activos':  nuevo_id,
        'usuarios_id_usuario': usuario_id,
        'fecha':               date.today().isoformat(),
        'descripcion_cambio':  'Activo creado'
    }).execute()

    return jsonify(update.data[0]), 201


@bp.route('/activos/<int:id>', methods=['PUT'])
def update_activo(id):
    body = request.get_json() or {}

    nombre     = (body.get('nombre_activo') or '').strip()
    estado     = (body.get('estado') or '').strip()
    categoria  = body.get('categorias_id_categoria')
    area       = body.get('areas_id_area')
    usuario_id = body.get('usuario_id')

    if not nombre or not estado or not categoria or not area:
        return jsonify({'error': 'Nombre, estado, categoría y área son requeridos.'}), 400

    identificador, error = leer_identificador(body)
    if error:
        return jsonify({'error': error}), 400

    ip, mac, error = leer_red(body)
    if error:
        return jsonify({'error': error}), 400

    error = mensaje_duplicado(nombre, identificador, ip, mac, excluir_id=id)
    if error:
        return jsonify({'error': error}), 409

    response = supabase.table('activos') \
        .update({
            'nombre_activo':           nombre,
            'identificador':           identificador,
            'estado':                  estado,
            'categorias_id_categoria': categoria,
            'areas_id_area':           area,
            'direccion_ip':            ip,
            'direccion_mac':           mac
        }) \
        .eq('id_activos', id) \
        .execute()

    if not response.data:
        return jsonify({'error': 'Activo no encontrado.'}), 404

    # Registrar el cambio en el historial
    if usuario_id:
        supabase.table('historial_activo').insert({
            'activos_id_activos':  id,
            'usuarios_id_usuario': usuario_id,
            'fecha':               date.today().isoformat(),
            'descripcion_cambio':  'Activo modificado'
        }).execute()

    return jsonify(response.data[0]), 200


@bp.route('/activos/<int:id>', methods=['DELETE'])
def delete_activo(id):
    supabase.table('historial_activo').delete().eq('activos_id_activos', id).execute()
    supabase.table('activos').delete().eq('id_activos', id).execute()
    return jsonify({'mensaje': 'Activo eliminado correctamente.'}), 200
