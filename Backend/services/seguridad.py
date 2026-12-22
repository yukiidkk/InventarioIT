# services/seguridad.py — Hashing y verificación de contraseñas con bcrypt

import hmac

import bcrypt

PASSWORD_MIN = 8
PASSWORD_MAX = 12


def hashear(contrasena):
    """Devuelve el hash bcrypt (60 caracteres, cabe de sobra en VARCHAR(255))."""
    return bcrypt.hashpw(contrasena.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def es_hash(valor):
    """True si el valor guardado ya es un hash bcrypt."""
    return isinstance(valor, str) and len(valor) == 60 and valor.startswith(('$2a$', '$2b$', '$2y$'))


def verificar(contrasena, almacenada):
    """Compara la contraseña escrita con la guardada.

    Si lo guardado aún es texto plano (usuarios anteriores al hashing), se compara
    directo; el login se encarga de convertirlo a hash al acceder con éxito.
    """
    if es_hash(almacenada):
        try:
            return bcrypt.checkpw(contrasena.encode('utf-8'), almacenada.encode('utf-8'))
        except ValueError:
            # bcrypt rechaza entradas de más de 72 bytes
            return False

    return hmac.compare_digest(contrasena.encode('utf-8'), (almacenada or '').encode('utf-8'))
