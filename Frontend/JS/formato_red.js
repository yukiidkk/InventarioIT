// formato_red.js — Formato y validación de direcciones IP y MAC en los formularios de activos.

//   IP  : solo dígitos y puntos, cuatro grupos de hasta 3 dígitos (máx. 15 caracteres).
//         El punto se agrega solo al completar un grupo de 3 dígitos.
//   MAC : solo hexadecimales (0-9, A-F), en mayúsculas, con ":" cada 2 caracteres (máx. 17).

(function () {
    const MSG_IP = 'Escribe una IP válida: cuatro números del 0 al 255 separados por puntos (ej. 192.168.1.10).';
    const MSG_MAC = 'Escribe una MAC válida: 12 caracteres hexadecimales (ej. AA:BB:CC:DD:EE:FF).';

    // Formato mientras se escribe

    function formatearIp(texto, autoPunto = true) {
        const grupos = [''];
        for (const c of String(texto)) {
            const ultimo = grupos.length - 1;
            if (c >= '0' && c <= '9') {
                if (grupos[ultimo].length < 3) grupos[ultimo] += c;
                else if (grupos.length < 4) grupos.push(c); 
            } else if (c === '.') {
                if (grupos[ultimo] !== '' && grupos.length < 4) grupos.push('');
            }
            // cualquier otro carácter se descarta
        }

        let resultado = grupos.join('.');
        if (autoPunto && grupos.length < 4 && grupos[grupos.length - 1].length === 3) resultado += '.';
        return resultado;
    }

    function formatearMac(texto, autoPunto = true) {
        const hex = String(texto).replace(/[^0-9a-fA-F]/g, '').slice(0, 12).toUpperCase();
        let resultado = (hex.match(/.{1,2}/g) || []).join(':');
        if (autoPunto && hex.length > 0 && hex.length < 12 && hex.length % 2 === 0) resultado += ':';
        return resultado;
    }

    // Validación

    function validarIp(valor) {
        if (valor === '') return true;
        const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(valor);
        return Boolean(m) && m.slice(1).every(grupo => Number(grupo) <= 255);
    }

    function validarMac(valor) {
        return valor === '' || /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(valor);
    }

    // Conexión con los campos

    const contar = (texto, esSignificativo) =>
        [...texto].filter(c => esSignificativo.test(c)).length;

    // Posición justo después del n-ésimo carácter significativo
    function posicionTras(texto, n, esSignificativo) {
        if (n === 0) return 0;
        let cuenta = 0;
        for (let i = 0; i < texto.length; i++) {
            if (esSignificativo.test(texto[i]) && ++cuenta === n) return i + 1;
        }
        return texto.length;
    }

    function conectar(input, formatear, validar, mensaje, esSignificativo) {
        const revalidar = () => input.setCustomValidity(validar(input.value) ? '' : mensaje);

        input.addEventListener('input', (e) => {
            const borrando = Boolean(e.inputType) && e.inputType.startsWith('delete');
            const anterior = input.value;
            const pos = input.selectionStart;
            const nuevo = formatear(anterior, !borrando);

            if (nuevo !== anterior) {
                const antes = pos === null ? 0 : contar(anterior.slice(0, pos), esSignificativo);
                input.value = nuevo;
                if (pos !== null && pos < anterior.length) {
                    const p = posicionTras(nuevo, antes, esSignificativo);
                    input.setSelectionRange(p, p);
                }
            }
            revalidar();
        });

        return revalidar;
    }

    // Activa el formato en los dos campos
    function activar(inputIp, inputMac) {
        const revalidarIp = conectar(inputIp, formatearIp, validarIp, MSG_IP, /\d/);
        const revalidarMac = conectar(inputMac, formatearMac, validarMac, MSG_MAC, /[0-9a-f]/i);
        return { revalidar() { revalidarIp(); revalidarMac(); } };
    }

    window.FormatoRed = { formatearIp, formatearMac, validarIp, validarMac, activar, MSG_IP, MSG_MAC };
})();
