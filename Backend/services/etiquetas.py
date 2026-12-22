# services/etiquetas.py — Etiqueta con QR para impresoras cab (JScript) conectadas por USB a Windows
#
# El trabajo se arma en JScript (el lenguaje nativo de cab) y se envía en modo RAW a la cola de
# impresión de Windows, así que la impresora debe estar instalada en el equipo donde corre el backend.
# Medidas y nombre de impresora se configuran en Backend/.env (ver config.py).

import re
import textwrap
import unicodedata

import config

try:
    import win32print
except ImportError:  # pywin32 solo existe en Windows
    win32print = None


CARACTERES_POR_LINEA = 20  # lo que cabe a la derecha del QR en una etiqueta de 50 mm


class EtiquetaError(Exception):
    """Error al imprimir; `status` es el código HTTP sugerido."""

    def __init__(self, mensaje, status=500):
        super().__init__(mensaje)
        self.status = status


def _limpiar(texto, maximo):
    """Texto seguro para JScript: ASCII sin acentos y sin caracteres que alteren el comando."""
    texto = unicodedata.normalize('NFKD', str(texto or ''))
    texto = texto.encode('ascii', 'ignore').decode('ascii')
    texto = re.sub(r'[\x00-\x1f\x7f;]', ' ', texto)
    return ' '.join(texto.split())[:maximo]


def _mm(valor):
    return f'{valor:.1f}'.rstrip('0').rstrip('.')


def construir_jscript(activo):
    """JScript de una etiqueta: QR a la izquierda; nombre, identificador y valor del QR a la derecha."""
    ancho, alto, sep = config.ETIQUETA_ANCHO_MM, config.ETIQUETA_ALTO_MM, config.ETIQUETA_SEPARACION_MM

    valor_qr = _limpiar(activo.get('qr'), 100)
    nombre = _limpiar(activo.get('nombre_activo'), 60)
    identificador = _limpiar(activo.get('identificador'), CARACTERES_POR_LINEA)
    if not valor_qr:
        raise EtiquetaError('El activo no tiene valor de QR.', 400)

    modulo = config.ETIQUETA_QR_MODULO_MM
    lado_qr = 21 * modulo                      
    margen_x = 3.0
    x_qr, y_qr = margen_x, max((alto - lado_qr) / 2, 0)
    x_texto = x_qr + lado_qr + 3.0


    textos = [(t, 'pt8') for t in textwrap.wrap(nombre, CARACTERES_POR_LINEA)[:2]]
    if identificador:
        textos.append((identificador, 'pt6'))
    textos.append((valor_qr[:CARACTERES_POR_LINEA], 'pt6'))

    espacio = 4.2
    y0 = (alto - (len(textos) - 1) * espacio) / 2 + 1.2

    lineas = [
        'm m',
        'J',
        f'S l1;0,0,{_mm(alto)},{_mm(alto + sep)},{_mm(ancho)}',
        f'B {_mm(x_qr)},{_mm(y_qr)},0,{config.ETIQUETA_QR_TIPO},{_mm(modulo)};{valor_qr}',
    ]
    for i, (texto, tam) in enumerate(textos):
        lineas.append(f'T {_mm(x_texto)},{_mm(y0 + i * espacio)},0,3,{tam};{texto}')
    lineas.append('A 1')
    return '\r\n'.join(lineas) + '\r\n'


def imprimir(jscript):
    """Envía el JScript a la impresora configurada como trabajo RAW."""
    if win32print is None:
        raise EtiquetaError('La impresión directa solo está disponible en Windows (falta pywin32).', 503)
    nombre = config.IMPRESORA_ETIQUETAS
    if not nombre:
        raise EtiquetaError('No hay impresora configurada. Define IMPRESORA_ETIQUETAS en Backend/.env.', 503)

    try:
        manejador = win32print.OpenPrinter(nombre)
    except Exception:
        raise EtiquetaError(f'No se encontró la impresora "{nombre}". Revisa el nombre en Windows.', 503)
    try:
        win32print.StartDocPrinter(manejador, 1, ('Etiqueta de activo', None, 'RAW'))
        try:
            win32print.StartPagePrinter(manejador)
            win32print.WritePrinter(manejador, jscript.encode('ascii'))
            win32print.EndPagePrinter(manejador)
        finally:
            win32print.EndDocPrinter(manejador)
    except Exception:
        raise EtiquetaError('No se pudo enviar la etiqueta a la impresora.', 500)
    finally:
        win32print.ClosePrinter(manejador)


def listar_impresoras():
    if win32print is None:
        return []
    return [p[2] for p in win32print.EnumPrinters(win32print.PRINTER_ENUM_LOCAL | win32print.PRINTER_ENUM_CONNECTIONS)]
