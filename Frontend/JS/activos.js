// activos.js — Pantalla de consulta y eliminación de activos

let selectedId = null;
let activosData = []; // cache de la última carga para filtros

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('btn-imprimir-qr').addEventListener('click', imprimirEtiqueta);
    cargarActivos();

    document.querySelector('.btn-eliminar').addEventListener('click', eliminarActivo);
    document.querySelector('.btn-conteo').addEventListener('click', () => {
        window.location.href = 'conteo.html';
    });

    // Modificar y agregar van a otra pantalla
    document.querySelector('.btn-modificar').addEventListener('click', () => {
        if (!selectedId) {
            Ui.mensaje(idsMarcados().length > 1
                ? 'Selecciona un solo activo para modificar.'
                : 'Selecciona un activo para modificar.', 'aviso');
            return;
        }
        window.location.href = `modificar_activo.html?id=${selectedId}`;
    });
    document.querySelector('.btn-nuevo-activo').addEventListener('click', () => {
        window.location.href = 'agregar_activo.html';
    });

    iniciarResponsiva();

    // Buscador y filtro
    document.getElementById('buscador').addEventListener('input', aplicarFiltros);
    iniciarFiltro();

    // Cierre de modales
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => cerrarModal(btn.dataset.close));
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.remove('visible');
        });
    });
});

// Cargar tabla 

async function cargarActivos() {
    try {
        const res = await fetch(`${API_URL}/api/activos`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        activosData = data;
        aplicarFiltros(); // respeta el buscador y el filtro activos
    } catch (err) {
        console.error('Error al cargar activos:', err);
        Ui.mensaje('No se pudieron cargar los activos. Recarga la página.', 'error');
        document.getElementById('activos-tbody').innerHTML = filaTexto('Sin datos disponibles', totalColumnas());
    }
}

// La columna Historial solo existe para quien tiene ese permiso
function totalColumnas() {
    return Permisos.puede('historial') ? 12 : 11;
}

function renderTabla(activos) {
    const mostrarHistorial = Permisos.puede('historial');
    const tbody = document.getElementById('activos-tbody');
    tbody.innerHTML = '';
    selectedId = null;

    if (activos.length === 0) {
        tbody.innerHTML = filaTexto('Sin activos registrados', totalColumnas());
        return;
    }

    activos.forEach(a => {
        const estadoClase = {
            'Bueno': 'estado-bueno',
            'Medio': 'estado-medio',
            'Malo':  'estado-malo'
        }[a.estado] || '';

        const tr = document.createElement('tr');
        tr.dataset.id = a.id_activos;
        tr.innerHTML = `
            <td><input type="checkbox" class="row-check" data-id="${a.id_activos}" /></td>
            <td>${a.id_activos}</td>
            <td class="col-nombre">${esc(a.nombre_activo)}</td>
            <td>${a.identificador ? esc(a.identificador) : '—'}</td>
            <td>${esc(a.categoria)}</td>
            <td>${esc(a.area)}</td>
            <td>${esc(a.direccion_ip)}</td>
            <td>${esc(a.direccion_mac)}</td>
            <td><span class="badge-estado ${estadoClase}">${esc(a.estado)}</span></td>
            <td class="col-creado">${esc(a.creado_por)}</td>
            ${mostrarHistorial ? `<td><button class="btn-ver btn-ver-historial" data-id="${a.id_activos}">Ver</button></td>` : ''}
            <td><button class="btn-ver btn-ver-qr" data-id="${a.id_activos}" data-qr="${encodeURIComponent(a.qr)}" data-nombre="${esc(a.nombre_activo)}">Ver</button></td>
        `;
        tbody.appendChild(tr);
    });

    // Selección múltiple sólo para responsiva
    tbody.querySelectorAll('.row-check').forEach(cb => {
        cb.addEventListener('change', () => {
            const marcados = tbody.querySelectorAll('.row-check:checked');
            selectedId = marcados.length === 1 ? marcados[0].dataset.id : null;
        });
    });

    // Botones Ver historial
    tbody.querySelectorAll('.btn-ver-historial').forEach(btn => {
        btn.addEventListener('click', () => verHistorial(btn.dataset.id));
    });

    // Botones Ver QR
    tbody.querySelectorAll('.btn-ver-qr').forEach(btn => {
        btn.addEventListener('click', () => verQR(decodeURIComponent(btn.dataset.qr), btn.dataset.nombre, btn.dataset.id));
    });
}

// Filtro en cascada

let filtroActual = { tipo: '', valor: '' }; // tipo vacío = sin filtro
const ETIQUETAS_FILTRO = { categoria: 'Categoría', area: 'Área', estado: 'Estado' };

function iniciarFiltro() {
    const toggle = document.getElementById('filtro-toggle');
    const menu = document.getElementById('filtro-menu');
    const contenedor = document.getElementById('filtro-dropdown');

    // Abrir / cerrar el menú principal
    toggle.addEventListener('click', () => setMenuAbierto(menu.hidden));
    document.addEventListener('click', (e) => {
        if (!contenedor.contains(e.target)) setMenuAbierto(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) {
            setMenuAbierto(false);
            toggle.focus();
        }
    });

    // Desplegar un grupo uno a la vez)
    menu.querySelectorAll('.filtro-grupo-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const estabaAbierto = btn.getAttribute('aria-expanded') === 'true';
            menu.querySelectorAll('.filtro-grupo-btn').forEach(b => alternarGrupo(b, false));
            alternarGrupo(btn, !estabaAbierto);
        });
    });

    // Elegir una opción 
    menu.addEventListener('click', (e) => {
        const opcion = e.target.closest('.filtro-opcion');
        if (!opcion) return;
        establecerFiltro(opcion.dataset.tipo, opcion.dataset.valor);
        setMenuAbierto(false);
    });

    document.getElementById('filtro-limpiar').addEventListener('click', () => {
        establecerFiltro('', '');
        setMenuAbierto(false);
    });

    poblarFiltro();
}

function setMenuAbierto(abrir) {
    document.getElementById('filtro-menu').hidden = !abrir;
    document.getElementById('filtro-toggle').setAttribute('aria-expanded', String(abrir));
}

function alternarGrupo(boton, abrir) {
    boton.setAttribute('aria-expanded', String(abrir));
    boton.nextElementSibling.hidden = !abrir;
}

function establecerFiltro(tipo, valor) {
    filtroActual = { tipo, valor };

    document.getElementById('filtro-texto').textContent =
        tipo ? `${ETIQUETAS_FILTRO[tipo]}: ${valor}` : 'Filtrar por';
    document.getElementById('filtro-toggle').classList.toggle('activo', Boolean(tipo));
    document.getElementById('filtro-limpiar').hidden = !tipo;

    document.querySelectorAll('.filtro-opcion').forEach(o => {
        o.classList.toggle('seleccionada', o.dataset.tipo === tipo && o.dataset.valor === valor);
    });

    aplicarFiltros();
}

// Llena el filtro con TODAS las categorías y áreas creadas (tengan activos o no)
async function poblarFiltro() {
    try {
        const [resCats, resAreas] = await Promise.all([
            fetch(`${API_URL}/api/categorias`),
            fetch(`${API_URL}/api/areas`)
        ]);
        const categorias = await resCats.json();
        const areas = await resAreas.json();
        if (!resCats.ok) throw new Error(categorias.error);
        if (!resAreas.ok) throw new Error(areas.error);

        agregarOpciones('filtro-opciones-categoria', 'categoria',
            categorias.map(c => c.nombre_categoria), 'Sin categorías');
        agregarOpciones('filtro-opciones-area', 'area',
            areas.map(a => a.nombre_area), 'Sin áreas');
    } catch (err) {
        console.error('Error al cargar las opciones del filtro:', err);
    }
}

function agregarOpciones(idLista, tipo, nombres, textoVacio) {
    const lista = document.getElementById(idLista);
    lista.innerHTML = '';

    if (nombres.length === 0) {
        const li = document.createElement('li');
        li.className = 'filtro-vacio';
        li.textContent = textoVacio;
        lista.appendChild(li);
        return;
    }

    nombres.forEach(nombre => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filtro-opcion';
        btn.dataset.tipo = tipo;
        btn.dataset.valor = nombre;
        btn.textContent = nombre;
        li.appendChild(btn);
        lista.appendChild(li);
    });
}

function aplicarFiltros() {
    const termino = document.getElementById('buscador').value.toLowerCase();

    // Filtro elegido en el menú en cascada
    const { tipo, valor } = filtroActual;

    const filtrados = activosData.filter(a => {
        const coincideTexto =
            a.nombre_activo.toLowerCase().includes(termino) ||
            (a.identificador || '').toLowerCase().includes(termino) ||
            a.categoria.toLowerCase().includes(termino) ||
            a.area.toLowerCase().includes(termino) ||
            a.direccion_ip.toLowerCase().includes(termino) ||
            a.direccion_mac.toLowerCase().includes(termino) ||
            String(a.id_activos).includes(termino);

        const coincideFiltro = !tipo || a[tipo] === valor;

        return coincideTexto && coincideFiltro;
    });

    renderTabla(filtrados);
}

//  Eliminar 

async function eliminarActivo() {
    if (!selectedId) {
        Ui.mensaje(idsMarcados().length > 1
            ? 'Selecciona un solo activo para eliminar.'
            : 'Selecciona un activo para eliminar.', 'aviso');
        return;
    }

    const activo = activosData.find(a => String(a.id_activos) === String(selectedId));
    const confirmado = await Ui.confirmarEliminar('activo', 'el', activo ? activo.nombre_activo : '',
        'También se borrará su historial. Esta acción no se puede deshacer.');
    if (!confirmado) return;

    try {
        const res = await fetch(`${API_URL}/api/activos/${selectedId}`, { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        cargarActivos();
        Ui.mensaje('Activo eliminado correctamente.', 'ok');
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al eliminar el activo. Intenta de nuevo.', 'error');
    }
}

//  Responsiva

// IDs (numéricos) de los activos marcados en la tabla visible
function idsMarcados() {
    return [...document.querySelectorAll('#activos-tbody .row-check:checked')]
        .map(cb => Number(cb.dataset.id));
}

function iniciarResponsiva() {
    if (!Permisos.puede('responsiva')) return; // el botón y el modal se quitan del DOM (session.js)

    const form = document.getElementById('form-responsiva');
    const input = document.getElementById('responsiva-persona');
    const error = document.getElementById('responsiva-error');
    const boton = document.getElementById('responsiva-generar');
    let ids = [];

    const mostrarError = (msg) => { error.textContent = msg; error.hidden = !msg; };

    document.querySelector('.btn-responsiva').addEventListener('click', () => {
        ids = idsMarcados();
        if (ids.length === 0) {
            Ui.mensaje('Selecciona al menos un activo para generar la responsiva.', 'aviso');
            return;
        }
        document.getElementById('responsiva-resumen').textContent =
            ids.length === 1 ? '1 activo seleccionado.' : `${ids.length} activos seleccionados.`;
        input.value = '';
        mostrarError('');
        abrirModal('modal-responsiva');
        input.focus();
    });

    document.getElementById('responsiva-cancelar').addEventListener('click', () => {
        cerrarModal('modal-responsiva');
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const persona = input.value.trim();
        if (ids.length === 0) {
            mostrarError('Selecciona al menos un activo.');
            return;
        }
        if (!persona) {
            mostrarError('Ingresa el nombre de la persona a cargo.');
            input.focus();
            return;
        }

        mostrarError('');
        boton.disabled = true;
        boton.textContent = 'Generando...';
        try {
            const res = await fetch(`${API_URL}/api/activos/responsiva`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids, persona })
            });
            if (!res.ok) {
                let msg = 'No se pudo generar la responsiva.';
                try { msg = (await res.json()).error || msg; } catch (_) { /* respuesta sin JSON */ }
                throw new Error(msg);
            }
            descargarArchivo(await res.blob(), 'carta_responsiva.pdf');
            cerrarModal('modal-responsiva');
        } catch (err) {
            console.error(err);
            mostrarError(err instanceof TypeError
                ? 'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.'
                : err.message);
        } finally {
            boton.disabled = false;
            boton.textContent = 'Generar';
        }
    });
}

function descargarArchivo(blob, nombre) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

// Modal Historial 

async function verHistorial(id) {
    const contenido = document.getElementById('historial-contenido');
    contenido.innerHTML = '<p style="color:#aaa;text-align:center;">Cargando...</p>';
    abrirModal('modal-historial');

    try {
        const res = await fetch(`${API_URL}/api/activos/${id}/historial`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        if (data.length === 0) {
            contenido.innerHTML = '<p style="color:#aaa;text-align:center;">Este activo no tiene historial.</p>';
            return;
        }

        contenido.innerHTML = data.map(h => `
            <div class="historial-item">
                <div class="historial-fecha">${formatearFecha(h.fecha)}</div>
                <div class="historial-desc">${h.descripcion_cambio}</div>
                <div class="historial-usuario">Por: ${h.usuario}</div>
            </div>
        `).join('');
    } catch (err) {
        console.error(err);
        contenido.innerHTML = '<p style="color:#e74c3c;text-align:center;">Error al cargar el historial.</p>';
    }
}

// Modal QR

let qrActivoId = null; // activo cuyo QR se muestra en el modal

async function imprimirEtiqueta() {
    if (!qrActivoId) return;
    const btn = document.getElementById('btn-imprimir-qr');
    btn.disabled = true;
    try {
        const res = await fetch(`${API_URL}/api/activos/${qrActivoId}/etiqueta`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        Ui.mensaje('Etiqueta enviada a la impresora.', 'ok');
    } catch (err) {
        console.error(err);
        Ui.mensaje(err.message || 'No se pudo imprimir la etiqueta.', 'error');
    } finally {
        btn.disabled = false;
    }
}

function verQR(textoQR, nombre, id) {
    qrActivoId = id;
    const contenido = document.getElementById('qr-contenido');
    // Genera el QR usando un servicio de imagen a partir del texto almacenado
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(textoQR)}`;
    contenido.innerHTML = `
        <img src="${qrUrl}" alt="QR de ${nombre}" class="qr-img" />
        <p class="qr-nombre">${nombre}</p>
        <p class="qr-valor">${textoQR}</p>
    `;
    abrirModal('modal-qr');
}

// Utilidades de modal

function abrirModal(id) {
    document.getElementById(id).classList.add('visible');
}

function cerrarModal(id) {
    document.getElementById(id).classList.remove('visible');
}

function formatearFecha(fecha) {
    if (!fecha) return '—';
    // "YYYY-MM-DD" se interpreta como UTC y se mostraba un día antes; se construye como fecha local
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha);
    const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(fecha);
    if (isNaN(d)) return fecha;
    return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
}
