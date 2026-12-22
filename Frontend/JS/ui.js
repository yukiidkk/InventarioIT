// ui.js — Avisos y confirmaciones unificados (reemplazan alert/confirm y los textos de color sueltos).

// Escapa texto escrito por usuarios antes de insertarlo en HTML
function esc(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Validación de caracteres
function bloquearNumeros(input) {
    input.addEventListener('input', () => {
        const limpio = input.value.replace(/\p{Nd}/gu, '');
        if (limpio === input.value) return;
        const pos = input.selectionStart;
        const quitados = input.value.length - limpio.length;
        input.value = limpio;
        if (pos !== null) input.setSelectionRange(Math.max(0, pos - quitados), Math.max(0, pos - quitados));
    });
}

// Fila de texto que ocupa todo el ancho de la tabla 
function filaTexto(texto, columnas) {
    return `<tr><td colspan="${columnas}" style="text-align:center;color:#aaa;padding:1.5rem;">${texto}</td></tr>`;
}

// Llena un <select> con los registros que devuelve la API 
async function cargarSelect(idSelect, ruta, campoValor, campoTexto) {
    try {
        const res = await fetch(`${API_URL}${ruta}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        const select = document.getElementById(idSelect);
        data.forEach(registro => {
            const opt = document.createElement('option');
            opt.value = registro[campoValor];
            opt.textContent = registro[campoTexto];
            select.appendChild(opt);
        });
    } catch (err) {
        console.error(`Error al cargar ${ruta}:`, err);
    }
}

const Ui = (() => {
    // Avisos en línea

    const AVISO = {
        ok:    { marca: '✓', duracion: 4000, rol: 'status' },
        info:  { marca: 'i', duracion: 5000, rol: 'status' },
        aviso: { marca: '!', duracion: 6000, rol: 'status' },
        error: { marca: '✕', duracion: 8000, rol: 'alert'  } 
    };
    const MAX_VISIBLES = 3;
    const CLAVE_PENDIENTE = 'ui_aviso_pendiente';

    let contenedor = null;

    function nodo(tag, clase, texto) {
        const n = document.createElement(tag);
        if (clase) n.className = clase;
        if (texto !== undefined) n.textContent = texto;
        return n;
    }

    function obtenerContenedor() {
        if (contenedor && contenedor.isConnected) return contenedor;

        contenedor = nodo('div', 'aviso-contenedor');
        contenedor.setAttribute('role', 'region');
        contenedor.setAttribute('aria-label', 'Avisos');

        const titulo = document.querySelector('.section-main-title');
        const login = document.querySelector('.btn-ingresar');
        if (titulo) {
            const fila = titulo.closest('.activos-header, .categorias-header, .conteo-header') || titulo;
            fila.insertAdjacentElement('afterend', contenedor);
        } else if (login) {
            login.insertAdjacentElement('afterend', contenedor);
        } else {
            contenedor.classList.add('aviso-contenedor-flotante');
            document.body.appendChild(contenedor);
        }
        return contenedor;
    }

    function cerrarAviso(aviso) {
        if (!aviso || aviso.dataset.cerrando) return;
        aviso.dataset.cerrando = '1';
        clearTimeout(aviso._temporizador);
        aviso.classList.add('aviso-saliendo');
        setTimeout(() => aviso.remove(), 200);
    }

    function programarCierre(aviso, restante) {
        clearTimeout(aviso._temporizador);
        aviso._inicio = Date.now();
        aviso._restante = restante;
        aviso._temporizador = setTimeout(() => cerrarAviso(aviso), restante);
    }

    function pausar(aviso) {
        clearTimeout(aviso._temporizador);
        aviso._restante = Math.max(1500, aviso._restante - (Date.now() - aviso._inicio));
    }

    function mostrarAviso(texto, tipo) {
        const conf = AVISO[tipo];
        const lista = obtenerContenedor();

        const repetido = [...lista.children].find(a =>
            !a.dataset.cerrando && a.dataset.tipo === tipo && a.dataset.texto === texto);
        if (repetido) {
            programarCierre(repetido, conf.duracion);
            return repetido;
        }

        const aviso = nodo('div', `aviso aviso-${tipo}`);
        aviso.setAttribute('role', conf.rol);
        aviso.dataset.tipo = tipo;
        aviso.dataset.texto = texto;

        const marca = nodo('span', 'aviso-marca', conf.marca);
        marca.setAttribute('aria-hidden', 'true');

        const textos = nodo('div', 'aviso-textos');
        textos.append(nodo('span', 'aviso-mensaje', texto));

        const cerrar = nodo('button', 'aviso-cerrar', '✕');
        cerrar.type = 'button';
        cerrar.setAttribute('aria-label', 'Cerrar aviso');
        cerrar.addEventListener('click', () => cerrarAviso(aviso));

        aviso.append(marca, textos, cerrar);
        lista.appendChild(aviso);

        // Máximo de avisos a la vez
        const activos = [...lista.children].filter(a => !a.dataset.cerrando);
        activos.slice(0, Math.max(0, activos.length - MAX_VISIBLES)).forEach(cerrarAviso);

        // Pasar el cursor o enfocar el aviso pausa el cierre automático
        const reanudar = () => programarCierre(aviso, aviso._restante);
        aviso.addEventListener('mouseenter', () => pausar(aviso));
        aviso.addEventListener('mouseleave', reanudar);
        aviso.addEventListener('focusin', () => pausar(aviso));
        aviso.addEventListener('focusout', reanudar);

        programarCierre(aviso, conf.duracion);

        const caja = aviso.getBoundingClientRect();
        if (caja.top < 0 || caja.bottom > window.innerHeight) {
            aviso.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        return aviso;
    }

    function normalizarTipo(tipo) {
        return AVISO[tipo] ? tipo : 'info';
    }

    // Aviso guardado antes de redirigir
    function mostrarPendiente() {
        let pendiente = null;
        try { pendiente = JSON.parse(sessionStorage.getItem(CLAVE_PENDIENTE)); } catch (_) { /* dato corrupto */ }
        sessionStorage.removeItem(CLAVE_PENDIENTE);
        if (pendiente && pendiente.texto) {
            mostrarAviso(String(pendiente.texto), normalizarTipo(pendiente.tipo));
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mostrarPendiente);
    } else {
        mostrarPendiente();
    }

    // Modal de confirmación
    const TIPOS_MODAL = {
        confirmar: { titulo: 'Confirmación',          icono: '?' },
        peligro:   { titulo: 'Confirmar eliminación', icono: '!' }
    };

    let el = null;          
    let resolver = null;    
    let foco = null;        

    function construir() {
        if (el) return;
        const overlay = nodo('div', 'modal-overlay modal-ui');

        const caja = nodo('div', 'modal-box');
        caja.setAttribute('role', 'alertdialog');
        caja.setAttribute('aria-modal', 'true');
        caja.setAttribute('aria-labelledby', 'ui-titulo');
        caja.setAttribute('aria-describedby', 'ui-mensaje');

        const head = nodo('div', 'modal-head');
        const titulo = nodo('h3');
        titulo.id = 'ui-titulo';
        const cerrar = nodo('button', 'modal-close', '✕');
        cerrar.type = 'button';
        cerrar.setAttribute('aria-label', 'Cerrar');
        head.append(titulo, cerrar);

        const cuerpo = nodo('div', 'modal-body');
        const fila = nodo('div', 'ui-fila');
        const icono = nodo('div', 'ui-icono');
        icono.setAttribute('aria-hidden', 'true');
        const textos = nodo('div', 'ui-textos');
        const mensaje = nodo('p', 'ui-mensaje');
        mensaje.id = 'ui-mensaje';
        const detalle = nodo('p', 'ui-detalle');
        textos.append(mensaje, detalle);
        fila.append(icono, textos);

        const botones = nodo('div', 'modal-botones');
        const cancelar = nodo('button', 'btn-modal btn-modal-secundario');
        cancelar.type = 'button';
        const aceptar = nodo('button', 'btn-modal btn-modal-primario');
        aceptar.type = 'button';
        botones.append(cancelar, aceptar);

        cuerpo.append(fila, botones);
        caja.append(head, cuerpo);
        overlay.append(caja);
        document.body.appendChild(overlay);

        cerrar.addEventListener('click', () => resolverCon(false));
        cancelar.addEventListener('click', () => resolverCon(false));
        aceptar.addEventListener('click', () => resolverCon(true));
        overlay.addEventListener('click', (e) => { if (e.target === overlay) resolverCon(false); });
        document.addEventListener('keydown', teclado);

        el = { overlay, caja, titulo, icono, mensaje, detalle, cancelar, aceptar };
    }

    function teclado(e) {
        if (!el || !el.overlay.classList.contains('visible')) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            resolverCon(false);
            return;
        }
        if (e.key === 'Tab') { // el foco se queda dentro del diálogo
            const botones = [...el.caja.querySelectorAll('button')].filter(b => !b.hidden);
            const primero = botones[0], ultimo = botones[botones.length - 1];
            if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        }
    }

    function resolverCon(valor) {
        if (!el) return;
        el.overlay.classList.remove('visible');
        const r = resolver;
        resolver = null;
        if (foco && document.contains(foco)) foco.focus();
        foco = null;
        if (r) r(valor);
    }

    // Muestra el diálogo y devuelve una promesa con el botón elegido
    function abrirModal({ tipo, titulo, mensaje, detalle, textoAceptar, textoCancelar, peligro }) {
        construir();
        if (resolver) resolverCon(false);
        if (!el.overlay.classList.contains('visible')) foco = document.activeElement;

        const conf = TIPOS_MODAL[tipo];
        el.caja.className = `modal-box modal-ui-box ui-${tipo}`;
        el.titulo.textContent = titulo || conf.titulo;
        el.icono.textContent = conf.icono;
        el.mensaje.textContent = mensaje;
        el.detalle.textContent = detalle || '';
        el.detalle.hidden = !detalle;

        el.aceptar.textContent = textoAceptar || 'Aceptar';
        el.aceptar.className = 'btn-modal ' + (peligro ? 'btn-modal-peligro' : 'btn-modal-primario');
        el.cancelar.textContent = textoCancelar || 'Cancelar';

        el.overlay.classList.add('visible');
        // En acciones destructivas el foco inicial va a "Cancelar" para evitar confirmar sin querer
        (peligro ? el.cancelar : el.aceptar).focus();

        return new Promise(res => { resolver = res; });
    }

    // API pública

    return {
        mensaje(texto, tipo = 'error') {
            if (!texto) return null;
            return mostrarAviso(String(texto), normalizarTipo(tipo));
        },

        mensajeDespues(texto, tipo = 'info') {
            sessionStorage.setItem(CLAVE_PENDIENTE, JSON.stringify({ texto, tipo }));
        },

        irA(url, texto, tipo = 'ok') {
            if (texto) Ui.mensajeDespues(texto, tipo);
            window.location.href = url;
        },

        confirmar({ mensaje, detalle, titulo, textoConfirmar = 'Aceptar', textoCancelar = 'Cancelar', peligro = false }) {
            return abrirModal({
                tipo: peligro ? 'peligro' : 'confirmar',
                titulo, mensaje, detalle, peligro,
                textoAceptar: textoConfirmar, textoCancelar
            });
        },

        // Confirmación estándar de borrado indica qué registro se elimina
        confirmarEliminar(tipoRegistro, articulo, nombre, detalle) {
            const quien = nombre ? `${articulo} ${tipoRegistro} "${nombre}"` : `${articulo === 'la' ? 'esta' : 'este'} ${tipoRegistro}`;
            return Ui.confirmar({
                titulo: `Eliminar ${tipoRegistro}`,
                mensaje: `¿Seguro que deseas eliminar ${quien}?`,
                detalle: detalle || 'Esta acción no se puede deshacer.',
                textoConfirmar: 'Eliminar',
                peligro: true
            });
        }
    };
})();
