# services/reportes.py — Reportes exportables (CSV) de la pantalla de estadísticas

import csv
import io
from collections import Counter
from datetime import date

from db import supabase
from services.estadisticas import activos_en_rango, total_tabla

TIPOS = ('general', 'categoria', 'area', 'estado')
ESTADOS_BASE = ('Bueno', 'Medio', 'Malo') 

TITULOS = {
    'general':   'Reporte general de inventario',
    'categoria': 'Reporte de activos por categoría',
    'area':      'Reporte de activos por área',
    'estado':    'Reporte de activos por estado',
}
ETIQUETA = {'categoria': 'Categoría', 'area': 'Área', 'estado': 'Estado'}
PLURAL = {'categoria': 'Categorías', 'area': 'Áreas'}
SECCION = {'categoria': 'ACTIVOS POR CATEGORÍA', 'area': 'ACTIVOS POR ÁREA', 'estado': 'ACTIVOS POR ESTADO'}

COLUMNAS_ACTIVO = '''
    id_activos,
    nombre_activo,
    identificador,
    estado,
    direccion_ip,
    direccion_mac,
    categorias:categorias_id_categoria ( nombre_categoria ),
    areas:areas_id_area ( nombre_area ),
    usuarios:usuarios_id_usuario ( nombre_usuario, apellidos )
'''

# La clave coincide con el tipo de reporte para poder quitar la columna agrupadora.
COLUMNAS_DETALLE = [
    ('id', 'ID'),
    ('nombre', 'Nombre del activo'),
    ('identificador', 'Identificador'),
    ('categoria', 'Categoría'),
    ('area', 'Área'),
    ('estado', 'Estado'),
    ('ip', 'Dirección IP'),
    ('mac', 'MAC'),
    ('creado_por', 'Creado por'),
]


# Consulta de datos

def _normalizar_activo(a):
    u = a.get('usuarios')
    return {
        'id':            a['id_activos'],
        'nombre':        a['nombre_activo'],
        'identificador': a.get('identificador') or '',
        'categoria':     (a.get('categorias') or {}).get('nombre_categoria', 'Sin categoría'),
        'area':          (a.get('areas') or {}).get('nombre_area', 'Sin área'),
        'estado':        a['estado'],
        'ip':            a.get('direccion_ip') or '',
        'mac':           a.get('direccion_mac') or '',
        'creado_por':    f"{u['nombre_usuario']} {u['apellidos']}" if u else 'Desconocido',
    }


def obtener_datos(desde=None, hasta=None):
    """Consulta lo necesario para cualquier reporte. Los activos respetan el rango de fechas."""
    activos = [_normalizar_activo(a) for a in activos_en_rango(COLUMNAS_ACTIVO, desde, hasta)]
    categorias = supabase.table('categorias').select('nombre_categoria').order('id_categoria').execute().data
    areas = supabase.table('areas').select('nombre_area').order('id_area').execute().data

    return {
        'activos':        activos,
        'categorias':     [c['nombre_categoria'] for c in categorias],
        'areas':          [a['nombre_area'] for a in areas],
        'total_usuarios': total_tabla('usuarios', 'id_usuario'),
    }


# Construcción del reporte

def _periodo(desde, hasta):
    if desde and hasta:
        return f'{desde.isoformat()} a {hasta.isoformat()}'
    if desde:
        return f'Desde {desde.isoformat()}'
    if hasta:
        return f'Hasta {hasta.isoformat()}'
    return 'Todo el historial'


def _porcentaje(parte, total):
    return f'{parte / total * 100:.1f} %' if total else '0.0 %'


def _catalogo(tipo, datos):
    """Todos los valores posibles del grupo (incluidos los que tienen 0 activos)."""
    if tipo == 'categoria':
        return datos['categorias']
    if tipo == 'area':
        return datos['areas']
    return list(ESTADOS_BASE)


def _desglose(tipo, activos, datos):
    """[(nombre, cantidad)]. Categorías y áreas, de mayor a menor; estados en orden fijo."""
    conteo = Counter(a[tipo] for a in activos)
    nombres = list(dict.fromkeys(_catalogo(tipo, datos)))
    nombres += [n for n in conteo if n not in nombres] 
    filas = [(n, conteo.get(n, 0)) for n in nombres]
    if tipo != 'estado':
        filas.sort(key=lambda f: -f[1]) 
    return filas


def _filas_desglose(titulo, etiqueta, desglose, total):
    filas = [[], [titulo], [etiqueta, 'Activos', 'Porcentaje']]
    filas += [[nombre, cantidad, _porcentaje(cantidad, total)] for nombre, cantidad in desglose]
    filas.append(['Total', total, _porcentaje(total, total)])
    return filas


def _filas_detalle(tipo, activos, desglose):
    """Un renglón por activo, agrupado en el mismo orden que el desglose."""
    columnas = [(clave, texto) for clave, texto in COLUMNAS_DETALLE if clave != tipo]
    filas = [[], ['DETALLE DE ACTIVOS'], [ETIQUETA[tipo]] + [texto for _, texto in columnas]]

    if not activos:
        filas.append(['Sin activos para el periodo seleccionado.'])
        return filas

    orden = {nombre: i for i, (nombre, _) in enumerate(desglose)}
    for a in sorted(activos, key=lambda a: (orden[a[tipo]], a['id'])):
        filas.append([a[tipo]] + [a[clave] for clave, _ in columnas])
    return filas


def _filas_lista(titulo, etiqueta, nombres):
    return [[], [titulo], ['Total', len(nombres)], [etiqueta]] + [[n] for n in nombres]


def _notas(tipo, desde, hasta):
    if not (desde or hasta):
        return []
    notas = [[], ['NOTAS'],
             ['Las fechas seleccionadas filtran los activos por su fecha de alta (primer registro de su historial). '
              'Los activos sin historial no se incluyen.']]
    if tipo == 'general':
        notas.append(['Las cantidades de categorías, áreas y usuarios son totales actuales y no dependen de las fechas.'])
    elif tipo in PLURAL:
        notas.append([f'La cantidad de {PLURAL[tipo].lower()} es el total actual y no depende de las fechas.'])
    return notas


def construir_reporte(tipo, datos, desde=None, hasta=None, hoy=None):
    """Devuelve el reporte como lista de filas (listas de celdas)."""
    hoy = hoy or date.today()
    activos = datos['activos']
    total = len(activos)

    filas = [
        [TITULOS[tipo]],
        ['Periodo seleccionado', _periodo(desde, hasta)],
        ['Fecha de exportación', hoy.isoformat()],
    ]

    if tipo == 'general':
        filas += [
            [], ['RESUMEN'],
            ['Activos totales', total],
            ['Categorías', len(datos['categorias'])],
            ['Áreas', len(datos['areas'])],
            ['Usuarios', datos['total_usuarios']],
        ]
        filas += _filas_lista('CATEGORÍAS REGISTRADAS', 'Categoría', datos['categorias'])
        filas += _filas_lista('ÁREAS REGISTRADAS', 'Área', datos['areas'])
        for grupo in ('categoria', 'area', 'estado'):
            filas += _filas_desglose(SECCION[grupo], ETIQUETA[grupo], _desglose(grupo, activos, datos), total)
    else:
        desglose = _desglose(tipo, activos, datos)
        filas += [[], ['RESUMEN'], ['Activos totales', total]]
        if tipo in PLURAL:
            filas.append([PLURAL[tipo], len(_catalogo(tipo, datos))])
        filas += _filas_desglose(f'DESGLOSE POR {ETIQUETA[tipo].upper()}', ETIQUETA[tipo], desglose, total)
        filas += _filas_detalle(tipo, activos, desglose)

    filas += _notas(tipo, desde, hasta)
    return filas


# Salida

_INICIO_FORMULA = ('=', '+', '-', '@', '\t', '\r')


def _celda(valor):
    """Evita que Excel interprete como fórmula un texto que empieza con = + - @."""
    if isinstance(valor, str) and valor.startswith(_INICIO_FORMULA):
        return "'" + valor
    return valor


def a_csv(filas):
    """CSV en UTF-8 con BOM, para que Excel lea bien los acentos."""
    salida = io.StringIO()
    escritor = csv.writer(salida, lineterminator='\r\n')
    for fila in filas:
        escritor.writerow([_celda(c) for c in fila])
    return b'\xef\xbb\xbf' + salida.getvalue().encode('utf-8')


def generar_reporte(tipo, desde=None, hasta=None):
    """Devuelve (nombre_de_archivo, contenido_csv)."""
    hoy = date.today()
    datos = obtener_datos(desde, hasta)
    contenido = a_csv(construir_reporte(tipo, datos, desde, hasta, hoy))
    return f'reporte_{tipo}_{hoy.isoformat()}.csv', contenido
