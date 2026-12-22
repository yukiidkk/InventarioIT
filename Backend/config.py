# config.py — Configuración leída desde variables de entorno (archivo Backend/.env, ignorado por Git)

import os

from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))


def _requerida(nombre):
    valor = os.environ.get(nombre)
    if not valor:
        raise RuntimeError(f'Falta la variable de entorno {nombre}. Copia Backend/.env.example a Backend/.env y complétala.')
    return valor


SUPABASE_URL = _requerida('SUPABASE_URL')
SUPABASE_KEY = _requerida('SUPABASE_KEY')
PORT = int(os.environ.get('PORT', '3000'))

_origenes = [o.strip() for o in os.environ.get('CORS_ORIGINS', '').split(',') if o.strip()]
CORS_ORIGINS = _origenes or [r'http://localhost:\d+', r'http://127\.0\.0\.1:\d+']

# Impresora de etiquetas cab (USB). Nombre tal como aparece en "Impresoras y escáneres" de Windows.
IMPRESORA_ETIQUETAS = os.environ.get('IMPRESORA_ETIQUETAS', '')
ETIQUETA_ANCHO_MM = float(os.environ.get('ETIQUETA_ANCHO_MM', '50'))
ETIQUETA_ALTO_MM = float(os.environ.get('ETIQUETA_ALTO_MM', '25'))
ETIQUETA_SEPARACION_MM = float(os.environ.get('ETIQUETA_SEPARACION_MM', '3'))  # hueco entre etiquetas
ETIQUETA_QR_TIPO = os.environ.get('ETIQUETA_QR_TIPO', 'QRCODE')
ETIQUETA_QR_MODULO_MM = float(os.environ.get('ETIQUETA_QR_MODULO_MM', '0.7'))  # tamaño de cada cuadro del QR

# El modo debug solo se activa si se pide explícitamente (DEBUG=1). Nunca en producción.
DEBUG = os.environ.get('DEBUG', '0') == '1'
