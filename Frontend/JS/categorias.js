// categorias.js — Lógica CRUD de la página de categorías

// ID de la categoría seleccionada actualmente
let selectedId = null;

document.addEventListener('DOMContentLoaded', () => {
    cargarCategorias();

    document.querySelector('.btn-agregar-categoria').addEventListener('click', agregarCategoria);
    document.querySelector('.btn-modificar').addEventListener('click', modificarCategoria);
    document.querySelector('.btn-eliminar').addEventListener('click', eliminarCategoria);

    // Buscador en tiempo real
    document.getElementById('buscador').addEventListener('input', function () {
        const termino = this.value.toLowerCase();
        document.querySelectorAll('#categorias-tbody tr').forEach(tr => {
            const texto = tr.textContent.toLowerCase();
            tr.style.display = texto.includes(termino) ? '' : 'none';
        });
    });
});

// Cargar tabla 

async function cargarCategorias() {
    try {
        const res = await fetch(`${API_URL}/api/categorias`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.error);

        renderTabla(data);
    } catch (err) {
        console.error('Error al cargar categorías:', err);
        Ui.mensaje('No se pudieron cargar las categorías. Recarga la página.', 'error');
    }
}

function renderTabla(categorias) {
    const tbody = document.getElementById('categorias-tbody');
    tbody.innerHTML = '';
    selectedId = null;

    if (categorias.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#aaa;padding:1.5rem;">Sin categorías registradas</td></tr>`;
        return;
    }

    categorias.forEach(cat => {
        const tr = document.createElement('tr');
        tr.dataset.id = cat.id_categoria;
        tr.innerHTML = `
            <td><input type="checkbox" class="row-check" data-id="${cat.id_categoria}" /></td>
            <td>${cat.id_categoria}</td>
            <td>${cat.nombre_categoria}</td>
            <td class="col-creado">${cat.creado_por}</td>
        `;
        tbody.appendChild(tr);
    });

    // Un solo checkbox seleccionado a la vez
    tbody.querySelectorAll('.row-check').forEach(cb => {
        cb.addEventListener('change', function () {
            tbody.querySelectorAll('.row-check').forEach(other => {
                if (other !== this) other.checked = false;
            });
            selectedId = this.checked ? this.dataset.id : null;

            // Precarga el nombre en el input al seleccionar
            if (selectedId) {
                const fila = this.closest('tr');
                document.getElementById('nombre-categoria').value = fila.cells[2].textContent;
            } else {
                document.getElementById('nombre-categoria').value = '';
            }
        });
    });
}

// Agregar

async function agregarCategoria() {
    const nombre = document.getElementById('nombre-categoria').value.trim();
    if (!nombre) {
        Ui.mensaje('Escribe un nombre para la categoría.', 'aviso');
        return;
    }

    const sesion = JSON.parse(sessionStorage.getItem('sesion'));
    if (!sesion) {
        // Si no hay sesión activa redirige al login
        Ui.irA('login.html', 'Sesión no encontrada. Inicia sesión primero.', 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/categorias`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre_categoria: nombre, usuario_id: sesion.id })
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al agregar la categoría. Intenta de nuevo.', 'error');
            return;
        }

        document.getElementById('nombre-categoria').value = '';
        Ui.mensaje('Categoría agregada correctamente.', 'ok');
        cargarCategorias();
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al agregar la categoría. Intenta de nuevo.', 'error');
    }
}

// Modificar

async function modificarCategoria() {
    if (!selectedId) {
        Ui.mensaje('Selecciona una categoría para modificar.', 'aviso');
        return;
    }

    const nombre = document.getElementById('nombre-categoria').value.trim();
    if (!nombre) {
        Ui.mensaje('Escribe el nuevo nombre.', 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/categorias/${selectedId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre_categoria: nombre })
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al modificar la categoría. Intenta de nuevo.', 'error');
            return;
        }

        document.getElementById('nombre-categoria').value = '';
        Ui.mensaje('Categoría modificada correctamente.', 'ok');
        cargarCategorias();
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al modificar la categoría. Intenta de nuevo.', 'error');
    }
}

// Eliminar 

async function eliminarCategoria() {
    if (!selectedId) {
        Ui.mensaje('Selecciona una categoría para eliminar.', 'aviso');
        return; 
    }

    const fila = document.querySelector(`.row-check[data-id="${selectedId}"]`)?.closest('tr');
    const nombre = fila ? fila.children[2].textContent.trim() : '';
    if (!await Ui.confirmarEliminar('categoría', 'la', nombre)) return;

    try {
        const res = await fetch(`${API_URL}/api/categorias/${selectedId}`, {
            method: 'DELETE'
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        Ui.mensaje('Categoría eliminada correctamente.', 'ok');
        cargarCategorias();
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al eliminar la categoría. Intenta de nuevo.', 'error');
    }
}
