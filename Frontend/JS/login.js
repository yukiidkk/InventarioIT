document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('form');
    const inputUsuario = document.getElementById('usuario');
    const inputContrasena = document.getElementById('contrasena');
    const btnToggle = document.getElementById('toggle-password');

    // Mostrar / ocultar contraseña
    btnToggle.addEventListener('click', () => {
        const visible = inputContrasena.type === 'text';
        inputContrasena.type = visible ? 'password' : 'text';
        btnToggle.setAttribute('aria-pressed', String(!visible));
        btnToggle.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
        btnToggle.querySelector('i').className = visible ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const usuario = inputUsuario.value.trim();
        const contrasena = inputContrasena.value.trim();

        if (!usuario || !contrasena) {
            Ui.mensaje('Por favor completa todos los campos.', 'aviso');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuario, contrasena })
            });

            const data = await response.json();

            if (!response.ok) {
                Ui.mensaje(data.error || 'Usuario o contraseña incorrectos.', 'error');
                return;
            }

            // Guarda la sesión y redirige al dashboard
            sessionStorage.setItem('sesion', JSON.stringify(data));
            window.location.href = 'dashboard.html';

        } catch (error) {
            console.error('Error al conectar con el servidor:', error);
            Ui.mensaje('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.', 'error');
        }
    });
});
