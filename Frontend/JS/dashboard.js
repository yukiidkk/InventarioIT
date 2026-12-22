// dashboard.js — Datos reales para la pantalla de inicio

const COLORES = ['#7eb6ef', '#444444', '#8ee57e', '#f7a35c', '#c79bf2', '#f2d16b', '#6fd3c9', '#e57e9a'];

const graficas = {};

document.addEventListener('DOMContentLoaded', cargarDashboard);

async function cargarDashboard() {
    try {
        const res = await fetch(`${API_URL}/api/dashboard`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        // Métricas
        document.getElementById('m-activos').textContent = data.total_activos;
        document.getElementById('m-categorias').textContent = data.total_categorias;
        document.getElementById('m-areas').textContent = data.total_areas;
        document.getElementById('m-usuarios').textContent = data.total_usuarios;

        // Gráficas
        dibujarDona('categoria', data.por_categoria);
        dibujarDona('area', data.por_area);

        // Listas
        renderUltimasCategorias(data.ultimas_categorias);
        renderUltimosActivos(data.ultimos_activos);
    } catch (err) {
        console.error('Error al cargar el dashboard:', err);
        Ui.mensaje('No se pudieron cargar los datos. Recarga la página.', 'error');
        document.getElementById('lista-categorias').innerHTML =
            '<li><span style="color:#aaa;">Sin datos disponibles</span></li>';
        document.getElementById('tabla-activos').innerHTML =
            '<tr><td colspan="3" style="color:#aaa;">Sin datos disponibles</td></tr>';
    }
}

// Listas

function renderUltimasCategorias(categorias) {
    const ul = document.getElementById('lista-categorias');

    if (!categorias || categorias.length === 0) {
        ul.innerHTML = '<li><span style="color:#aaa;">Sin categorías registradas</span></li>';
        return;
    }

    // El número es la cantidad de activos de esa categoría
    ul.innerHTML = categorias.map(c =>
        `<li><span>${esc(c.nombre)}</span> <strong>${c.cantidad}</strong></li>`
    ).join('');
}

function renderUltimosActivos(activos) {
    const tbody = document.getElementById('tabla-activos');

    if (!activos || activos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" style="color:#aaa;">Sin activos registrados</td></tr>';
        return;
    }

    tbody.innerHTML = activos.map(a => `
        <tr>
            <td>${esc(a.nombre)}</td>
            <td>${esc(a.categoria)}</td>
            <td>${esc(a.area)}</td>
        </tr>
    `).join('');
}

// Gráficas

function dibujarDona(clave, datos) {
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
        type: 'doughnut',
        data: {
            labels: datos.map(d => d.nombre),
            datasets: [{
                data: datos.map(d => d.cantidad),
                backgroundColor: datos.map((_, i) => COLORES[i % COLORES.length]),
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '55%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: { boxWidth: 12, font: { family: 'Poppins', size: 11 } }
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.label}: ${ctx.parsed} (${(ctx.parsed / total * 100).toFixed(1)} %)`
                    }
                }
            }
        }
    });
}
