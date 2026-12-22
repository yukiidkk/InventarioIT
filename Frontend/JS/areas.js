// areas.js — Lógica CRUD de la página de áreas

let selectedId = null;

document.addEventListener('DOMContentLoaded', () => {
    cargarAreas();

    document.querySelector('.btn-agregar-categoria').addEventListener('click', agregarArea);
    document.querySelector('.btn-modificar').addEventListener('click', modificarArea);
    document.querySelector('.btn-eliminar').addEventListener('click', eliminarArea);

    document.getElementById('buscador').addEventListener('input', function () {
        const termino = this.value.toLowerCase();
        document.querySelectorAll('#areas-tbody tr').forEach(tr => {
            tr.style.display = tr.textContent.toLowerCase().includes(termino) ? '' : 'none';
        });
    });
});

// Cargar tabla

async function cargarAreas() {
    try {
        const res = await fetch(`${API_URL}/api/areas`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        renderTabla(data);
    } catch (err) {
        console.error('Error al cargar áreas:', err);
        Ui.mensaje('No se pudieron cargar las áreas. Recarga la página.', 'error');
    }
}

function renderTabla(areas) {
    const tbody = document.getElementById('areas-tbody');
    tbody.innerHTML = '';
    selectedId = null;

    if (areas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#aaa;padding:1.5rem;">Sin áreas registradas</td></tr>`;
        return;
    }

    areas.forEach(area => {
        const tr = document.createElement('tr');
        tr.dataset.id = area.id_area;
        tr.innerHTML = `
            <td><input type="checkbox" class="row-check" data-id="${area.id_area}" /></td>
            <td>${area.id_area}</td>
            <td>${area.nombre_area}</td>
            <td class="col-creado">${area.creado_por}</td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.row-check').forEach(cb => {
        cb.addEventListener('change', function () {
            tbody.querySelectorAll('.row-check').forEach(other => {
                if (other !== this) other.checked = false;
            });
            selectedId = this.checked ? this.dataset.id : null;

            if (selectedId) {
                const fila = this.closest('tr');
                document.getElementById('nombre-area').value = fila.cells[2].textContent;
            } else {
                document.getElementById('nombre-area').value = '';
            }
        });
    });
}

// Agregar

async function agregarArea() {
    const nombre = document.getElementById('nombre-area').value.trim();
    if (!nombre) {
        Ui.mensaje('Escribe un nombre para el área.', 'aviso');
        return;
    }

    const sesion = JSON.parse(sessionStorage.getItem('sesion'));
    if (!sesion) {
        Ui.irA('login.html', 'Sesión no encontrada. Inicia sesión primero.', 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/areas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre_area: nombre, usuario_id: sesion.id })
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al agregar el área. Intenta de nuevo.', 'error');
            return;
        }

        document.getElementById('nombre-area').value = '';
        Ui.mensaje('Área agregada correctamente.', 'ok');
        cargarAreas();
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al agregar el área. Intenta de nuevo.', 'error');
    }
}

// Modificar

async function modificarArea() {
    if (!selectedId) {
        Ui.mensaje('Selecciona un área para modificar.', 'aviso');
        return;
    }

    const nombre = document.getElementById('nombre-area').value.trim();
    if (!nombre) {
        Ui.mensaje('Escribe el nuevo nombre.', 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/areas/${selectedId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre_area: nombre })
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al modificar el área. Intenta de nuevo.', 'error');
            return;
        }

        document.getElementById('nombre-area').value = '';
        Ui.mensaje('Área modificada correctamente.', 'ok');
        cargarAreas();
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al modificar el área. Intenta de nuevo.', 'error');
    }
}

// Eliminar

async function eliminarArea() {
    if (!selectedId) {
        Ui.mensaje('Selecciona un área para eliminar.', 'aviso');
        return;
    }

    const fila = document.querySelector(`.row-check[data-id="${selectedId}"]`)?.closest('tr');
    const nombre = fila ? fila.children[2].textContent.trim() : '';
    if (!await Ui.confirmarEliminar('área', 'el', nombre)) return;

    try {
        const res = await fetch(`${API_URL}/api/areas/${selectedId}`, {
            method: 'DELETE'
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        Ui.mensaje('Área eliminada correctamente.', 'ok');
        cargarAreas();
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al eliminar el área. Intenta de nuevo.', 'error');
    }
}
