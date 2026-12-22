// usuarios.js — Lista de usuarios: consulta, búsqueda, modificar y eliminar

let selectedId = null;
let usuariosData = [];

document.addEventListener('DOMContentLoaded', () => {
    cargarUsuarios();

    document.getElementById('buscador').addEventListener('input', aplicarBusqueda);
    document.getElementById('btn-modificar').addEventListener('click', modificarSeleccionado);
    document.getElementById('btn-eliminar').addEventListener('click', eliminarUsuario);
});

// Cargar tabla

async function cargarUsuarios() {
    try {
        const res = await fetch(`${API_URL}/api/usuarios`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        usuariosData = data;
        aplicarBusqueda();
    } catch (err) {
        console.error('Error al cargar usuarios:', err);
        Ui.mensaje('No se pudieron cargar los usuarios. Recarga la página.', 'error');
    }
}

function aplicarBusqueda() {
    const termino = document.getElementById('buscador').value.toLowerCase();
    const filtrados = usuariosData.filter(u =>
        String(u.id_usuario).includes(termino) ||
        u.nombre_usuario.toLowerCase().includes(termino) ||
        u.apellidos.toLowerCase().includes(termino) ||
        u.usuario.toLowerCase().includes(termino) ||
        u.privilegios.toLowerCase().includes(termino)
    );
    renderTabla(filtrados);
}

function renderTabla(usuarios) {
    const tbody = document.getElementById('usuarios-tbody');
    tbody.innerHTML = '';
    selectedId = null;

    if (usuarios.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#aaa;padding:1.5rem;">Sin usuarios para mostrar</td></tr>`;
        return;
    }

    usuarios.forEach(u => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><input type="checkbox" class="row-check" data-id="${u.id_usuario}" /></td>
            <td>${u.id_usuario}</td>
            <td>${esc(u.nombre_usuario)}</td>
            <td class="col-nombre">${esc(u.apellidos)}</td>
            <td class="col-nombre">${esc(u.usuario)}</td>
            <td class="col-nombre">${esc(u.privilegios)}</td>
        `;
        tbody.appendChild(tr);
    });

    // Selección única
    tbody.querySelectorAll('.row-check').forEach(cb => {
        cb.addEventListener('change', function () {
            tbody.querySelectorAll('.row-check').forEach(other => {
                if (other !== this) other.checked = false;
            });
            selectedId = this.checked ? Number(this.dataset.id) : null;
        });
    });
}

// Modificar

function modificarSeleccionado() {
    if (!selectedId) {
        Ui.mensaje('Selecciona un usuario para modificar.', 'aviso');
        return;
    }
    window.location.href = `modificar_usuario.html?id=${selectedId}`;
}

// Eliminar

async function eliminarUsuario() {
    if (!selectedId) {
        Ui.mensaje('Selecciona un usuario para eliminar.', 'aviso');
        return;
    }

    const sesion = JSON.parse(sessionStorage.getItem('sesion'));
    if (sesion && sesion.id === selectedId) {
        Ui.mensaje('No puedes eliminar tu propio usuario mientras tienes la sesión abierta.', 'aviso');
        return;
    }

    const usuario = usuariosData.find(u => u.id_usuario === selectedId);
    const nombre = usuario ? `${usuario.nombre_usuario} ${usuario.apellidos || ''}`.trim() : '';
    if (!await Ui.confirmarEliminar('usuario', 'el', nombre)) return;

    try {
        const res = await fetch(`${API_URL}/api/usuarios/${selectedId}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al eliminar el usuario. Intenta de nuevo.', 'error');
            return;
        }
        Ui.mensaje('Usuario eliminado correctamente.', 'ok');
        cargarUsuarios();
    } catch (err) {
        console.error(err);
        Ui.mensaje('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.', 'error');
    }
}
