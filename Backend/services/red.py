# services/red.py — Validación y normalización de direcciones IP (v4) y MAC

import re

MSG_IP = 'La dirección IP no es válida: usa cuatro números del 0 al 255 separados por puntos.'
MSG_MAC = 'La dirección MAC no es válida: usa 12 caracteres hexadecimales (ej. AA:BB:CC:DD:EE:FF).'

# [0-9] y no \d: \d acepta también dígitos de otros alfabetos
_IP = re.compile(r'[0-9]{1,3}(\.[0-9]{1,3}){3}')

# Formatos de MAC aceptados: AA:BB:CC:DD:EE:FF, AA-BB-CC-DD-EE-FF, AABBCCDDEEFF, AABB.CCDD.EEFF
_MAC_FORMATOS = (
    re.compile(r'[0-9A-F]{2}([:-])[0-9A-F]{2}(\1[0-9A-F]{2}){4}', re.IGNORECASE),
    re.compile(r'[0-9A-F]{12}', re.IGNORECASE),
    re.compile(r'[0-9A-F]{4}\.[0-9A-F]{4}\.[0-9A-F]{4}', re.IGNORECASE),
)


def normalizar_ip(valor):
    """Devuelve (ip, error). Vacío -> (None, None). Quita ceros a la izquierda: 192.168.001.010 -> 192.168.1.10"""
    texto = '' if valor is None else str(valor).strip()
    if not texto:
        return None, None

    if not _IP.fullmatch(texto):
        return None, MSG_IP

    grupos = [int(g) for g in texto.split('.')]
    if any(g > 255 for g in grupos):
        return None, MSG_IP

    return '.'.join(str(g) for g in grupos), None


def normalizar_mac(valor):
    """Devuelve (mac, error). Vacío -> (None, None). Siempre se guarda como AA:BB:CC:DD:EE:FF."""
    texto = '' if valor is None else str(valor).strip()
    if not texto:
        return None, None

    if not any(f.fullmatch(texto) for f in _MAC_FORMATOS):
        return None, MSG_MAC

    hexadecimal = re.sub(r'[:.-]', '', texto).upper()
    return ':'.join(hexadecimal[i:i + 2] for i in range(0, 12, 2)), None
