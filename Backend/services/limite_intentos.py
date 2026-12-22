# services/limite_intentos.py — Límite de intentos fallidos de inicio de sesión

import threading
import time

MAX_INTENTOS = 5
VENTANA_SEGUNDOS = 15 * 60   # los fallos se olvidan pasado este tiempo sin nuevos intentos
BLOQUEO_SEGUNDOS = 15 * 60

_fallos = {}   # cantidad instante del último fallo
_bloqueos = {}  # instante en que termina el bloqueo
_candado = threading.Lock()


def _clave(usuario, ip):
    return (usuario.strip().lower(), ip or '')


def segundos_bloqueado(usuario, ip):
    """0 si puede intentar; si no, los segundos que faltan para que termine el bloqueo."""
    clave = _clave(usuario, ip)
    with _candado:
        fin = _bloqueos.get(clave)
        if fin is None:
            return 0
        restante = int(fin - time.monotonic()) + 1
        if restante <= 0:
            del _bloqueos[clave]
            return 0
        return restante


def registrar_fallo(usuario, ip):
    clave = _clave(usuario, ip)
    ahora = time.monotonic()
    with _candado:
        cantidad, ultimo = _fallos.get(clave, (0, ahora))
        if ahora - ultimo > VENTANA_SEGUNDOS:
            cantidad = 0
        cantidad += 1
        if cantidad >= MAX_INTENTOS:
            _bloqueos[clave] = ahora + BLOQUEO_SEGUNDOS
            _fallos.pop(clave, None)
        else:
            _fallos[clave] = (cantidad, ahora)


def limpiar(usuario, ip):
    clave = _clave(usuario, ip)
    with _candado:
        _fallos.pop(clave, None)
        _bloqueos.pop(clave, None)
