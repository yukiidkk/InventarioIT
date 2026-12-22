// session.js — Sesión, permisos y dirección de la API compartidos por todas las páginas.
   
const API_URL = 'https://unbaked-encode-rumbling.ngrok-free.dev';

const Permisos = (() => {
    const PRIVILEGIOS_RESTRINGIDOS = ['usuario', 'usuario general'];

    const DENEGADOS_A_RESTRINGIDOS = ['categorias', 'areas', 'usuarios', 'historial', 'responsiva'];

    // Permisos necesarios
    const PERMISO_DE_PAGINA = {
        'categorias.html':       'categorias',
        'areas.html':            'areas',
        'usuarios.html':         'usuarios',
        'agregar_usuario.html':  'usuarios',
        'modificar_usuario.html': 'usuarios'
    };

    function leerSesion() {
        try { return JSON.parse(sessionStorage.getItem('sesion')); } catch (_) { return null; }
    }

    function puede(permiso) {
        const sesion = leerSesion();
        if (!sesion) return true;
        const restringido = PRIVILEGIOS_RESTRINGIDOS.includes(String(sesion.privilegios || '').trim().toLowerCase());
        return !(restringido && DENEGADOS_A_RESTRINGIDOS.includes(permiso));
    }

    function paginaActual() {
        return location.pathname.split('/').pop().toLowerCase();
    }

    function puedeAbrirPagina(pagina) {
        const requerido = PERMISO_DE_PAGINA[pagina];
        return !requerido || puede(requerido);
    }

    return { puede, puedeAbrirPagina, paginaActual };
})();

// Acceso directo a una página sin permiso
if (!Permisos.puedeAbrirPagina(Permisos.paginaActual())) {
    document.documentElement.style.display = 'none'; // evita ver el contenido mientras redirige
    location.replace('dashboard.html');
}

// Token de sesión en las peticiones a la API 
(() => {
    const fetchOriginal = window.fetch.bind(window);

    window.fetch = (entrada, opciones = {}) => {
        const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
        if (!url.startsWith(`${API_URL}/api/`) || url === `${API_URL}/api/login`) {
            return fetchOriginal(entrada, opciones);
        }

        const sesion = JSON.parse(sessionStorage.getItem('sesion') || 'null');
        const headers = new Headers(opciones.headers || (entrada instanceof Request ? entrada.headers : undefined));
        if (sesion && sesion.token) headers.set('Authorization', `Bearer ${sesion.token}`);
        // Evita la página de advertencia de ngrok en peticiones a la API
        headers.set('ngrok-skip-browser-warning', '1');

        return fetchOriginal(entrada, { ...opciones, headers }).then(respuesta => {
            if (respuesta.status === 401) { // sesión ausente, vencida o inválida
                sessionStorage.removeItem('sesion');
                Ui.mensajeDespues('Tu sesión terminó. Inicia sesión de nuevo para continuar.', 'aviso');
                location.replace('login.html');
            }
            return respuesta;
        });
    };
})();

document.addEventListener('DOMContentLoaded', () => {
    // Quita del DOM los módulos, botones y opciones sin permiso
    document.querySelectorAll('[data-permiso]').forEach(el => {
        if (!Permisos.puede(el.dataset.permiso)) el.remove();
    });

    const sesion = JSON.parse(sessionStorage.getItem('sesion'));
    const userNameEl = document.querySelector('.user-name');

    if (!userNameEl) return;

    if (!sesion) {
        userNameEl.textContent = 'Inicia sesión';
        userNameEl.style.cssText = 'color: #e74c3c; cursor: pointer; font-size: 0.85rem;';
        userNameEl.addEventListener('click', () => {
            window.location.href = 'login.html';
        });
        return;
    }

    userNameEl.textContent = `${sesion.nombre} ${sesion.apellidos}`;
});
