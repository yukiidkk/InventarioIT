// modificar_activo.js — Formulario para editar un activo existente

// El ID del activo viene como parámetro en la URL
const params = new URLSearchParams(window.location.search);
const activoId = params.get('id');

document.addEventListener('DOMContentLoaded', async () => {
    if (!activoId) {
        Ui.irA('activos.html', 'No se especificó qué activo modificar. Selecciónalo en la tabla.', 'aviso');
        return;
    }

    // Fuerza el formato de IP y MAC mientras se escribe
    const formatoRed = FormatoRed.activar(
        document.getElementById('direccion-ip'),
        document.getElementById('direccion-mac')
    );

    // Cargar dropdowns primero, luego los datos del activo
    await Promise.all([
        cargarSelect('categoria', '/api/categorias', 'id_categoria', 'nombre_categoria'),
        cargarSelect('area', '/api/areas', 'id_area', 'nombre_area')
    ]);
    await cargarActivo();

    // Si el activo ya traía una IP/MAC con formato inválido, se marca para que se corrija o se borre
    formatoRed.revalidar();

    document.getElementById('form-activo').addEventListener('submit', modificarActivo);
});

// Precargar datos del activo

async function cargarActivo() {
    try {
        const res = await fetch(`${API_URL}/api/activos/${activoId}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        document.getElementById('nombre').value = data.nombre_activo || '';
        document.getElementById('identificador').value = data.identificador || '';
        document.getElementById('estado').value = data.estado || '';
        document.getElementById('categoria').value = data.categorias_id_categoria || '';
        document.getElementById('area').value = data.areas_id_area || '';
        document.getElementById('direccion-ip').value = data.direccion_ip || '';
        document.getElementById('direccion-mac').value = data.direccion_mac || '';
    } catch (err) {
        console.error(err);
        Ui.mensaje('No se pudo cargar el activo. Recarga la página.', 'error');
    }
}

// Modificar activo

async function modificarActivo(e) {
    e.preventDefault();

    const sesion = JSON.parse(sessionStorage.getItem('sesion'));
    if (!sesion) {
        Ui.irA('login.html', 'Sesión no encontrada. Inicia sesión primero.', 'aviso');
        return;
    }

    const payload = {
        nombre_activo:            document.getElementById('nombre').value.trim(),
        identificador:            document.getElementById('identificador').value.trim(),
        estado:                   document.getElementById('estado').value,
        categorias_id_categoria:  document.getElementById('categoria').value,
        areas_id_area:            document.getElementById('area').value,
        direccion_ip:             document.getElementById('direccion-ip').value.trim(),
        direccion_mac:            document.getElementById('direccion-mac').value.trim(),
        usuario_id:               sesion.id
    };

    if (!payload.nombre_activo || !payload.estado || !payload.categorias_id_categoria || !payload.areas_id_area) {
        Ui.mensaje('Completa los campos obligatorios (*).', 'aviso');
        return;
    }

    if (!FormatoRed.validarIp(payload.direccion_ip)) {
        Ui.mensaje(FormatoRed.MSG_IP, 'aviso');
        return;
    }
    if (!FormatoRed.validarMac(payload.direccion_mac)) {
        Ui.mensaje(FormatoRed.MSG_MAC, 'aviso');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/api/activos/${activoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al modificar el activo. Intenta de nuevo.', 'error');
            return;
        }

        Ui.irA('activos.html', 'Activo modificado correctamente.', 'ok');
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al modificar el activo. Intenta de nuevo.', 'error');
    }
}
