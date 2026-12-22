// estadisticas.js — Consultas, gráficas de pastel y exportación de reportes (CSV)
// Los reportes los genera el backend (GET /api/estadisticas/exportar) con las fechas seleccionadas.

// Paleta tomada del diseño; si hay más grupos, se repite
const COLORES = ['#7eb6ef', '#444444', '#8ee57e', '#f7a35c', '#c79bf2', '#f2d16b', '#6fd3c9', '#e57e9a'];

Chart.register(ChartDataLabels);

const graficas = {}; // instancias activas por id de canvas

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('fecha-inicial').addEventListener('change', cargarEstadisticas);
    document.getElementById('fecha-final').addEventListener('change', cargarEstadisticas);

    // Reporte general y reportes por categoría / área / estado (data-grafica = tipo de reporte)
    document.getElementById('btn-exportar-general').addEventListener('click', (e) => {
        exportarReporte('general', e.currentTarget);
    });
    document.querySelectorAll('.btn-exportar-chico').forEach(boton => {
        boton.addEventListener('click', () => exportarReporte(boton.dataset.grafica, boton));
    });

    cargarEstadisticas();
});

// Utilidades

// fromato de fechas
function mesAnio(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
}

function actualizarRango(desde, hasta) {
    const el = document.getElementById('stats-rango');
    if (!desde && !hasta) el.textContent = 'Todo el historial';
    else if (desde && hasta) el.textContent = `${mesAnio(desde)} - ${mesAnio(hasta)}`;
    else if (desde) el.textContent = `Desde ${mesAnio(desde)}`;
    else el.textContent = `Hasta ${mesAnio(hasta)}`;
}

// Cargar datos

async function cargarEstadisticas() {
    const desde = document.getElementById('fecha-inicial').value;
    const hasta = document.getElementById('fecha-final').value;
    if (desde && hasta && desde > hasta) {
        Ui.mensaje('La fecha inicial no puede ser posterior a la final.', 'aviso');
        return;
    }

    const query = new URLSearchParams();
    if (desde) query.set('desde', desde);
    if (hasta) query.set('hasta', hasta);

    try {
        const res = await fetch(`${API_URL}/api/estadisticas?${query}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        actualizarRango(desde, hasta);
        document.getElementById('m-activos').textContent = data.total_activos;
        document.getElementById('m-categorias').textContent = data.total_categorias;
        document.getElementById('m-areas').textContent = data.total_areas;
        document.getElementById('m-usuarios').textContent = data.total_usuarios;

        dibujarPastel('categoria', data.por_categoria);
        dibujarPastel('area', data.por_area);
        dibujarPastel('estado', data.por_estado);
    } catch (err) {
        console.error('Error al cargar estadísticas:', err);
        Ui.mensaje('No se pudieron cargar las estadísticas. Recarga la página.');
    }
}

// Gráficas

function dibujarPastel(clave, datos) {
    const canvas = document.getElementById(`chart-${clave}`);
    const vacio = document.getElementById(`vacio-${clave}`);

    if (graficas[clave]) {
        graficas[clave].destroy();
        delete graficas[clave];
    }

    if (!datos || datos.length === 0) {
        canvas.style.display = 'none';
        vacio.style.display = 'block';
        return;
    }
    canvas.style.display = 'block';
    vacio.style.display = 'none';

    const total = datos.reduce((suma, d) => suma + d.cantidad, 0);

    graficas[clave] = new Chart(canvas, {
        type: 'pie',
        data: {
            labels: datos.map(d => d.nombre),
            datasets: [{
                data: datos.map(d => d.cantidad),
                backgroundColor: datos.map((_, i) => COLORES[i % COLORES.length]),
                borderWidth: 1,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            radius: '78%',
            layout: { padding: { top: 12, left: 24, right: 24, bottom: 8 } },
            plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 12, padding: 12, font: { family: 'Poppins', size: 11 } } },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.label}: ${ctx.parsed} (${(ctx.parsed / total * 100).toFixed(1)} %)`
                    }
                },
                datalabels: {
                    anchor: 'end',
                    align: 'end',
                    offset: 4,
                    color: '#333',
                    font: { family: 'Poppins', size: 10, weight: '600' },
                    formatter: (valor) => `${(valor / total * 100).toFixed(1)} %`
                }
            }
        }
    });
}

// Exportar reportes

function nombreDeArchivo(respuesta, tipo) {
    const cabecera = respuesta.headers.get('Content-Disposition') || '';
    const m = /filename="?([^";]+)"?/i.exec(cabecera);
    return m ? m[1] : `reporte_${tipo}.csv`;
}

function descargar(blob, nombre) {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
}

// tipo
async function exportarReporte(tipo, boton) {
    const desde = document.getElementById('fecha-inicial').value;
    const hasta = document.getElementById('fecha-final').value;

    if (desde && hasta && desde > hasta) {
        Ui.mensaje('La fecha inicial no puede ser posterior a la final.', 'aviso');
        return;
    }

    const query = new URLSearchParams({ tipo });
    if (desde) query.set('desde', desde);
    if (hasta) query.set('hasta', hasta);

    // Evita descargas duplicadas por doble clic mientras el servidor arma el reporte
    const textoOriginal = boton.textContent;
    boton.disabled = true;
    boton.textContent = 'Exportando…';
    try {
        const res = await fetch(`${API_URL}/api/estadisticas/exportar?${query}`);
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || 'No se pudo generar el reporte.');
        }

        descargar(await res.blob(), nombreDeArchivo(res, tipo));
        Ui.mensaje('Reporte exportado correctamente.', 'ok');
    } catch (err) {
        console.error('Error al exportar el reporte:', err);
        Ui.mensaje(err instanceof TypeError
            ? 'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.'
            : err.message);
    } finally {
        boton.disabled = false;
        boton.textContent = textoOriginal;
    }
}
