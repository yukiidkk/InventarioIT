// modificar_usuario.js — Formulario para editar un usuario existente

// El ID viene en la URL: modificar_usuario.html?id=3
const params = new URLSearchParams(window.location.search);
const usuarioId = Number(params.get('id'));

document.addEventListener('DOMContentLoaded', async () => {
    if (!usuarioId) {
        Ui.irA('usuarios.html', 'No se especificó qué usuario modificar. Selecciónalo en la tabla.', 'aviso');
        return;
    }

    bloquearNumeros(document.getElementById('nombre'));
    bloquearNumeros(document.getElementById('apellidos'));
    await cargarUsuario();
    document.getElementById('form-usuario').addEventListener('submit', modificarUsuario);
});

async function cargarUsuario() {
    try {
        const res = await fetch(`${API_URL}/api/usuarios/${usuarioId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        document.getElementById('nombre').value = data.nombre_usuario;
        document.getElementById('apellidos').value = data.apellidos;
        document.getElementById('usuario').value = data.usuario;

        // Si el privilegio guardado no está entre las opciones se agrega para no perderlo
        const select = document.getElementById('privilegios');
        const existe = [...select.options].some(o => o.value === data.privilegios);
        if (!existe) {
            const opt = document.createElement('option');
            opt.value = data.privilegios;
            opt.textContent = data.privilegios;
            select.appendChild(opt);
        }
        select.value = data.privilegios;
    } catch (err) {
        console.error(err);
        Ui.mensaje('No se pudo cargar el usuario. Recarga la página.', 'error');
    }
}

async function modificarUsuario(e) {
    e.preventDefault();

    const payload = {
        nombre_usuario: document.getElementById('nombre').value.trim(),
        apellidos:      document.getElementById('apellidos').value.trim(),
        privilegios:    document.getElementById('privilegios').value,
        usuario:        document.getElementById('usuario').value.trim(),
        contrasena:     document.getElementById('contrasena').value.trim() // vacía se conserva
    };

    if (!payload.nombre_usuario || !payload.apellidos || !payload.privilegios || !payload.usuario) {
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

    // Validación de contraseña
    if (payload.contrasena && (payload.contrasena.length < 8 || payload.contrasena.length > 12)) {
        Ui.mensaje('La contraseña debe tener entre 8 y 12 caracteres.', 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/usuarios/${usuarioId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al modificar el usuario. Intenta de nuevo.', 'error');
            return;
        }

        // Si se modificó el usuario de la sesión actualiza los datos guardados
        const sesion = JSON.parse(sessionStorage.getItem('sesion'));
        if (sesion && sesion.id === usuarioId) {
            sesion.nombre = data.nombre_usuario;
            sesion.apellidos = data.apellidos;
            sesion.privilegios = data.privilegios;
            sesion.usuario = data.usuario;
            sessionStorage.setItem('sesion', JSON.stringify(sesion));
        }

        Ui.irA('usuarios.html', 'Usuario modificado correctamente.', 'ok');
    } catch (err) {
        console.error(err);
        Ui.mensaje('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.', 'error');
    }
}

