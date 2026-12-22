# services/usuarios.py — Reglas de validación de usuarios

import re

from services.seguridad import PASSWORD_MIN, PASSWORD_MAX

# Límites según la tabla usuarios.
LIMITES_USUARIO = {
    'nombre_usuario': 30,
    'apellidos': 35,
    'privilegios': 15,
    'usuario': 15
}


def validar_usuario(body, contrasena_obligatoria):
    """Devuelve (datos_limpios, error). Valida obligatorios y longitudes."""
    datos = {
        'nombre_usuario': (body.get('nombre_usuario') or '').strip(),
        'apellidos':      (body.get('apellidos') or '').strip(),
        'privilegios':    (body.get('privilegios') or '').strip(),
        'usuario':        (body.get('usuario') or '').strip(),
        'contrasena':     (body.get('contrasena') or '').strip()
    }

    obligatorios = ['nombre_usuario', 'apellidos', 'privilegios', 'usuario']
    if contrasena_obligatoria:
        obligatorios.append('contrasena')

    for campo in obligatorios:
        if not datos[campo]:
            return None, 'Completa todos los campos obligatorios.'

    if re.search(r'\d', datos['nombre_usuario']):
        return None, 'El nombre no puede contener números.'
    if re.search(r'\d', datos['apellidos']):
        return None, 'Los apellidos no pueden contener números.'

    for campo, maximo in LIMITES_USUARIO.items():
        if len(datos[campo]) > maximo:
            return None, f'El campo {campo} no puede superar {maximo} caracteres.'

    # Conserva la contraseña actual si se deja el campo vacío
    if datos['contrasena'] and not (PASSWORD_MIN <= len(datos['contrasena']) <= PASSWORD_MAX):
        return None, f'La contraseña debe tener entre {PASSWORD_MIN} y {PASSWORD_MAX} caracteres.'

    return datos, None
