// agregar_usuario.js — Formulario para crear un usuario

document.addEventListener('DOMContentLoaded', () => {
    bloquearNumeros(document.getElementById('nombre'));
    bloquearNumeros(document.getElementById('apellidos'));
    document.getElementById('form-usuario').addEventListener('submit', crearUsuario);
});

async function crearUsuario(e) {
    e.preventDefault();

    const payload = {
        nombre_usuario: document.getElementById('nombre').value.trim(),
        apellidos:      document.getElementById('apellidos').value.trim(),
        privilegios:    document.getElementById('privilegios').value,
        usuario:        document.getElementById('usuario').value.trim(),
        contrasena:     document.getElementById('contrasena').value.trim()
    };

    if (!payload.nombre_usuario || !payload.apellidos || !payload.privilegios ||
        !payload.usuario || !payload.contrasena) {
        Ui.mensaje('Completa los campos obligatorios (*).', 'aviso');
        return;
    }

    if (/\d/.test(payload.nombre_usuario)) {
        Ui.mensaje('El nombre no puede contener números.', 'aviso');
        return;
    }
    if (/\d/.test(payload.apellidos)) {
        Ui.mensaje('Los apellidos no pueden contener números.', 'aviso');
        return;
    }

    if (payload.contrasena.length < 8 || payload.contrasena.length > 12) {
        Ui.mensaje('La contraseña debe tener entre 8 y 12 caracteres.', 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/usuarios`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al crear el usuario. Intenta de nuevo.', 'error');
            return;
        }

        Ui.irA('usuarios.html', 'Usuario creado correctamente.', 'ok');
    } catch (err) {
        console.error(err);
        Ui.mensaje('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.', 'error');
    }
}

