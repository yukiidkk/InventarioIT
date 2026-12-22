// conteo.js — Conteo de activos con pistola lectora o ID a mano

//   Esperados      = activos que cumplen los filtros
//   Contabilizados = escaneados que están entre los esperados
//   Faltantes      = esperados que aún no se escanean
//   Sobrantes      = escaneados que NO están entre los esperados
// Los escaneos se conservan al cambiar de filtro, así que un activo puede pasar de sobrante a contabilizado según el filtro elegido

const CLAVE_SESION = 'conteo_escaneados';

let todosLosActivos = [];   // todo lo que viene de la BD
let activosVisibles = [];   // los esperados tras aplicar filtros
const porId = new Map();    // id 
const porQr = new Map();    // QR en mayúsculas 
const porIdentificador = new Map(); // identificador en minúsculas
const escaneados = new Set(); // ids escaneados

document.addEventListener('DOMContentLoaded', async () => {
    const entrada = document.getElementById('entrada-id');

    document.getElementById('form-escaneo').addEventListener('submit', (e) => {
        e.preventDefault();
        registrarCodigo(entrada.value);
        entrada.value = '';
        entrada.focus();
    });

    document.getElementById('filtro-area').addEventListener('change', alCambiarFiltro);
    document.getElementById('filtro-categoria').addEventListener('change', alCambiarFiltro);
    document.getElementById('btn-exportar').addEventListener('click', exportarConteo);
    document.getElementById('btn-reiniciar').addEventListener('click', reiniciarConteo);

    document.addEventListener('click', (e) => {
        if (!e.target.closest('a, button, select, input, textarea, label')) entrada.focus();
    });

    await cargarActivos();
    await poblarFiltros();
    restaurarEscaneados();
    aplicarFiltros();
    entrada.focus();
});

// Utilidades

function mostrarMensaje(texto, tipo) {
    const el = document.getElementById('escaneo-mensaje');
    el.textContent = texto;
    el.className = `conteo-mensaje aviso aviso-${tipo}`;
}


// Cargar datos

async function cargarActivos() {
    try {
        const res = await fetch(`${API_URL}/api/activos`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        todosLosActivos = data;
        porId.clear();
        porQr.clear();
        porIdentificador.clear();
        data.forEach(a => {
            porId.set(a.id_activos, a);
            if (a.qr) porQr.set(String(a.qr).toUpperCase(), a);

            const ident = (a.identificador || '').trim().toLowerCase();
            if (ident) {
                if (!porIdentificador.has(ident)) porIdentificador.set(ident, []);
                porIdentificador.get(ident).push(a);
            }
        });
    } catch (err) {
        console.error('Error al cargar activos:', err);
        Ui.mensaje('No se pudieron cargar los activos. Recarga la página.', 'error');
        document.getElementById('conteo-tbody').innerHTML = filaTexto('Sin datos disponibles', 3);
    }
}

function poblarFiltros() {
    return Promise.all([
        cargarSelect('filtro-area', '/api/areas', 'nombre_area', 'nombre_area'),
        cargarSelect('filtro-categoria', '/api/categorias', 'nombre_categoria', 'nombre_categoria')
    ]);
}

// Evita perder un conteo largo si se recarga la página por accidente
function guardarEscaneados() {
    try {
        sessionStorage.setItem(CLAVE_SESION, JSON.stringify([...escaneados]));
    } catch (err) {
        console.warn('No se pudo guardar el conteo en la sesión:', err);
    }
}

function restaurarEscaneados() {
    try {
        const guardados = JSON.parse(sessionStorage.getItem(CLAVE_SESION) || '[]');
        if (!Array.isArray(guardados)) return;
        // Se descartan ids que ya no existan (p. ej. activos eliminados)
        guardados.forEach(id => { if (porId.has(id)) escaneados.add(id); });
        guardarEscaneados();
    } catch (err) {
        console.warn('No se pudo restaurar el conteo de la sesión:', err);
    }
}

// Filtros

function alCambiarFiltro() {
    aplicarFiltros();
    document.getElementById('entrada-id').focus();
}

function aplicarFiltros() {
    const area = document.getElementById('filtro-area').value;
    const categoria = document.getElementById('filtro-categoria').value;

    activosVisibles = todosLosActivos.filter(a =>
        (!area || a.area === area) &&
        (!categoria || a.categoria === categoria)
    );

    renderTodo();
}

// Cálculo del conteo

function calcularConteo() {
    const idsEsperados = new Set(activosVisibles.map(a => a.id_activos));

    return {
        esperados: activosVisibles,
        contabilizados: activosVisibles.filter(a => escaneados.has(a.id_activos)),
        faltantes: activosVisibles.filter(a => !escaneados.has(a.id_activos)),
        sobrantes: [...escaneados]
            .filter(id => !idsEsperados.has(id))
            .map(id => porId.get(id))
            .filter(Boolean)
    };
}

//  Escaneo / ingreso manual 
function resolverCodigo(texto) {
    const limpio = texto.trim();
    if (!limpio) return { activo: null };

    const qr = /^ACTIVO-(\d+)$/i.exec(limpio);
    if (qr) return { activo: porId.get(Number(qr[1])) ?? null };

    const candidatos = new Map(); // por id, para no contar dos veces el mismo activo
    if (/^\d+$/.test(limpio)) {
        const porNumero = porId.get(Number(limpio));
        if (porNumero) candidatos.set(porNumero.id_activos, porNumero);
    }
    (porIdentificador.get(limpio.toLowerCase()) || []).forEach(a => candidatos.set(a.id_activos, a));

    if (candidatos.size === 1) return { activo: [...candidatos.values()][0] };
    if (candidatos.size > 1) return { ambiguo: [...candidatos.values()] };

    return { activo: porQr.get(limpio.toUpperCase()) ?? null };
}

function descripcionFiltro() {
    const area = document.getElementById('filtro-area').value;
    const categoria = document.getElementById('filtro-categoria').value;
    const partes = [];
    if (area) partes.push(`Área: ${area}`);
    if (categoria) partes.push(`Categoría: ${categoria}`);
    return partes.join(' / ');
}

function registrarCodigo(texto) {
    const limpio = texto.trim();
    if (!limpio) {
        mostrarMensaje('Escanea un código o escribe un ID.', 'info');
        return;
    }

    if (todosLosActivos.length === 0) {
        mostrarMensaje('No hay activos cargados para contar.', 'error');
        return;
    }

    const mostrado = limpio.length > 30 ? `${limpio.slice(0, 30)}…` : limpio;
    const resultado = resolverCodigo(limpio);

    if (resultado.ambiguo) {
        const lista = resultado.ambiguo.map(a => `ID ${a.id_activos} (${a.nombre_activo})`).join(' y ');
        mostrarMensaje(`"${mostrado}" coincide con más de un activo: ${lista}. Escribe ACTIVO-<ID> para elegir uno.`, 'error');
        return;
    }

    const activo = resultado.activo;
    if (!activo) {
        mostrarMensaje(`"${mostrado}" no corresponde a ningún activo registrado.`, 'error');
        return;
    }

    if (escaneados.has(activo.id_activos)) {
        mostrarMensaje(`${activo.nombre_activo} (ID ${activo.id_activos}) ya estaba escaneado.`, 'info');
        return;
    }

    escaneados.add(activo.id_activos);
    guardarEscaneados();

    const esEsperado = activosVisibles.some(a => a.id_activos === activo.id_activos);
    if (esEsperado) {
        mostrarMensaje(`✓ ${activo.nombre_activo} (ID ${activo.id_activos}) contabilizado.`, 'ok');
    } else {
        const filtro = descripcionFiltro();
        mostrarMensaje(
            `Sobrante: ${activo.nombre_activo} (ID ${activo.id_activos}) no pertenece a los filtros actuales` +
            (filtro ? ` (${filtro}).` : '.'),
            'aviso'
        );
    }

    renderTodo();

    // Lleva la vista a la fila recién contabilizada
    const fila = document.querySelector(`#conteo-tbody tr[data-id="${activo.id_activos}"]`);
    if (fila && fila.scrollIntoView) fila.scrollIntoView({ block: 'nearest' });
}

async function reiniciarConteo() {
    if (escaneados.size > 0 && !await Ui.confirmar({
        titulo: 'Reiniciar conteo',
        mensaje: '¿Reiniciar el conteo?',
        detalle: 'Se perderán los activos escaneados.',
        textoConfirmar: 'Reiniciar',
        peligro: true
    })) return;

    escaneados.clear();
    guardarEscaneados();
    mostrarMensaje('Conteo reiniciado.', 'info');
    renderTodo();
    document.getElementById('entrada-id').focus();
}

// Render

function renderTodo() {
    const conteo = calcularConteo();
    renderTabla();
    renderResumen(conteo);
    renderSobrantes(conteo.sobrantes);
}

function renderTabla() {
    const tbody = document.getElementById('conteo-tbody');
    tbody.innerHTML = '';

    if (activosVisibles.length === 0) {
        tbody.innerHTML = filaTexto('Sin activos para estos filtros', 3);
        return;
    }

    activosVisibles.forEach(a => {
        const escaneado = escaneados.has(a.id_activos);
        const tr = document.createElement('tr');
        tr.dataset.id = a.id_activos;
        if (escaneado) tr.className = 'escaneado';
        tr.innerHTML = `
            <td class="celda-estado">${escaneado ? '<i class="fa-solid fa-check" title="Contabilizado"></i><span class="sr-only">Contabilizado</span>' : ''}</td>
            <td>${a.id_activos}</td>
            <td class="col-nombre">${esc(a.nombre_activo)}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderResumen(conteo) {
    document.getElementById('total-esperados').textContent = conteo.esperados.length;
    document.getElementById('total-contabilizados').textContent = conteo.contabilizados.length;
    document.getElementById('total-faltantes').textContent = conteo.faltantes.length;
    document.getElementById('total-sobrantes').textContent = conteo.sobrantes.length;
}

function renderSobrantes(sobrantes) {
    const ul = document.getElementById('lista-sobrantes');

    if (sobrantes.length === 0) {
        ul.innerHTML = '<li class="vacio">Ninguno</li>';
        return;
    }

    ul.innerHTML = sobrantes.map(a => `
        <li>
            <strong>ID ${a.id_activos}</strong> · ${esc(a.nombre_activo)}
            <span class="sobrante-detalle">${esc(a.categoria)} / ${esc(a.area)}</span>
        </li>
    `).join('');
}

// Exportar a CSV

function celdaCsv(valor) {
    let texto = String(valor ?? '');
    if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
    return `"${texto.replace(/"/g, '""')}"`;
}

function filaCsv(...celdas) {
    return celdas.map(celdaCsv).join(',');
}

function exportarConteo() {
    const conteo = calcularConteo();

    if (conteo.esperados.length === 0 && conteo.sobrantes.length === 0) {
        Ui.mensaje('No hay nada que exportar: no hay activos esperados ni escaneados.', 'aviso');
        return;
    }

    const area = document.getElementById('filtro-area').value || 'Todas';
    const categoria = document.getElementById('filtro-categoria').value || 'Todas';

    const lineas = [
        filaCsv('Reporte de conteo de activos'),
        filaCsv('Fecha', new Date().toLocaleString('es-MX')),
        filaCsv('Área', area),
        filaCsv('Categoría', categoria),
        '',
        filaCsv('ID', 'Nombre del activo', 'Categoría', 'Área', 'Resultado')
    ];

    conteo.esperados.forEach(a => {
        lineas.push(filaCsv(
            a.id_activos, a.nombre_activo, a.categoria, a.area,
            escaneados.has(a.id_activos) ? 'Contabilizado' : 'FALTANTE'
        ));
    });
    conteo.sobrantes.forEach(a => {
        lineas.push(filaCsv(a.id_activos, a.nombre_activo, a.categoria, a.area, 'SOBRANTE'));
    });

    lineas.push(
        '',
        filaCsv('Esperados', conteo.esperados.length),
        filaCsv('Contabilizados', conteo.contabilizados.length),
        filaCsv('Faltantes', conteo.faltantes.length),
        filaCsv('Sobrantes', conteo.sobrantes.length)
    );

    // BOM para que Excel lea bien los acentos
    const blob = new Blob(['\ufeff' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `conteo_${new Date().toISOString().slice(0, 10)}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
}
