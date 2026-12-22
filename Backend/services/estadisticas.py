# services/estadisticas.py — Cálculo de estadísticas y datos del dashboard

from collections import Counter
from datetime import date

from db import supabase, limpiar_select


# Utilidades

def contar_por(items, clave):
    """Agrupa y cuenta: devuelve [{'nombre': ..., 'cantidad': n}] de mayor a menor."""
    conteo = Counter(clave(i) for i in items)
    return [{'nombre': n, 'cantidad': c} for n, c in conteo.most_common()]


def total_tabla(tabla, columna_id):
    return supabase.table(tabla).select(columna_id, count='exact').execute().count or 0


def _nombre_categoria(activo):
    return (activo.get('categorias') or {}).get('nombre_categoria', 'Sin categoría')


def _nombre_area(activo):
    return (activo.get('areas') or {}).get('nombre_area', 'Sin área')


def activos_en_rango(columnas, desde=None, hasta=None):
    """Activos (con las columnas y joins pedidos) cuya fecha de alta cae dentro del rango.

    La fecha de alta es la entrada más antigua del historial del activo. Sin rango se devuelven
    todos; con rango, los activos sin historial no se incluyen.
    `columnas` debe incluir id_activos. Lo usan las estadísticas y los reportes exportables.
    """
    activos = supabase.table('activos') \
        .select(limpiar_select(columnas)) \
        .order('id_activos') \
        .execute().data

    if not (desde or hasta):
        return activos

    historial = supabase.table('historial_activo') \
        .select('activos_id_activos, fecha') \
        .execute().data

    alta = {}
    for h in historial:
        f = date.fromisoformat(h['fecha'])
        actual = alta.get(h['activos_id_activos'])
        if actual is None or f < actual:
            alta[h['activos_id_activos']] = f

    def en_rango(a):
        f = alta.get(a['id_activos'])
        if f is None:
            return False
        return (not desde or f >= desde) and (not hasta or f <= hasta)

    return [a for a in activos if en_rango(a)]


# Estadísticas

def obtener_estadisticas(desde=None, hasta=None):
    """Totales y agrupaciones. desde/hasta (date) filtran por fecha de alta del activo."""
    activos = activos_en_rango('''
        id_activos,
        estado,
        categorias:categorias_id_categoria ( nombre_categoria ),
        areas:areas_id_area ( nombre_area )
    ''', desde, hasta)

    return {
        'total_activos':    len(activos),
        'total_categorias': total_tabla('categorias', 'id_categoria'),
        'total_areas':      total_tabla('areas', 'id_area'),
        'total_usuarios':   total_tabla('usuarios', 'id_usuario'),
        'por_categoria':    contar_por(activos, _nombre_categoria),
        'por_area':         contar_por(activos, _nombre_area),
        'por_estado':       contar_por(activos, lambda a: a['estado'])
    }


# Dashboard

def obtener_dashboard():
    """Datos de la pantalla de inicio: totales, gráficas y últimos registros."""
    # Activos del más reciente al más antiguo (el ID es autoincremental)
    activos = supabase.table('activos') \
        .select(limpiar_select('''
            id_activos,
            nombre_activo,
            categorias_id_categoria,
            categorias:categorias_id_categoria ( nombre_categoria ),
            areas:areas_id_area ( nombre_area )
        ''')) \
        .order('id_activos', desc=True) \
        .execute().data

    categorias = supabase.table('categorias') \
        .select('id_categoria, nombre_categoria') \
        .order('id_categoria', desc=True) \
        .execute().data

    # Cuántos activos tiene cada categoría (por ID, no por nombre)
    activos_por_categoria = Counter(a['categorias_id_categoria'] for a in activos)

    return {
        'total_activos':    len(activos),
        'total_categorias': len(categorias),
        'total_areas':      total_tabla('areas', 'id_area'),
        'total_usuarios':   total_tabla('usuarios', 'id_usuario'),
        'por_categoria':    contar_por(activos, _nombre_categoria),
        'por_area':         contar_por(activos, _nombre_area),
        'ultimas_categorias': [
            {'nombre': c['nombre_categoria'], 'cantidad': activos_por_categoria.get(c['id_categoria'], 0)}
            for c in categorias[:5]
        ],
        'ultimos_activos': [
            {'nombre': a['nombre_activo'], 'categoria': _nombre_categoria(a), 'area': _nombre_area(a)}
            for a in activos[:5]
        ]
    }
