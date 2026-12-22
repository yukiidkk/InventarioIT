// agregar_activo.js — Formulario para crear un nuevo activo

document.addEventListener('DOMContentLoaded', () => {
    cargarSelect('categoria', '/api/categorias', 'id_categoria', 'nombre_categoria');
    cargarSelect('area', '/api/areas', 'id_area', 'nombre_area');

    // Fuerza el formato de IP y MAC mientras se escribe
    FormatoRed.activar(document.getElementById('direccion-ip'), document.getElementById('direccion-mac'));

    document.getElementById('form-activo').addEventListener('submit', crearActivo);
});

// Crear activo 

async function crearActivo(e) {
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

    // Validación de obligatorios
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
        const res = await fetch(`${API_URL}/api/activos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            Ui.mensaje(data.error || 'Error al crear el activo. Intenta de nuevo.', 'error');
            return;
        }

        // El QR lo genera el servidor al crear el activo, se consulta en la lista de activos
        Ui.irA('activos.html', 'Activo creado correctamente.', 'ok');
    } catch (err) {
        console.error(err);
        Ui.mensaje('Error al crear el activo. Intenta de nuevo.', 'error');
    }
}
