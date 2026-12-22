# services/responsivas.py — Genera la carta responsiva (PDF) a partir de la plantilla .docx

# La plantilla NO se modifica: se reemplaza únicamente el texto de los marcadores dentro de
# word/document.xml y el resto de las partes del .docx se copian tal cual. Después se convierte
# a PDF con LibreOffice para conservar el diseño original.

import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from datetime import date
from xml.sax.saxutils import escape

PLANTILLA = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'templates', 'PlantillaCartaResponsiva.docx')

# Marcadores tal cual aparecen en la plantilla (cada uno vive en un único <w:t>)
MARCADOR_ACTIVOS = 'CATEGORÍA, NOMBRE DE ACTIVO, IDENTIFICADOR'
MARCADORES_PERSONA = ('NOMBRE DE PERSONA A CARGO', 'NOMBRE DE LA PERSONA A CARGO')

PERSONA_MAX = 150
TIMEOUT_CONVERSION = 90  # segundos


class ResponsivaError(Exception):
    """Error al generar la responsiva; `status` es el código HTTP sugerido."""

    def __init__(self, mensaje, status=500):
        super().__init__(mensaje)
        self.status = status


def limpiar_persona(valor):
    """Normaliza el nombre ingresado: sin caracteres de control ni espacios repetidos."""
    texto = re.sub(r'[\x00-\x1f\x7f]', ' ', str(valor or ''))
    return ' '.join(texto.split())


def texto_activo(activo):
    """'Categoría, Nombre, Identificador' (el identificador es opcional)."""
    partes = [activo.get('categoria'), activo.get('nombre_activo'), activo.get('identificador')]
    return ', '.join(p.strip() for p in partes if p and str(p).strip())


def _reemplazar_texto(xml, marcador, nuevo):
    objetivo = f'<w:t>{marcador}</w:t>'
    if objetivo not in xml:
        raise ResponsivaError(
            f'La plantilla no contiene el marcador "{marcador}". Verifica el archivo de plantilla.', 500)
    return xml.replace(objetivo, f'<w:t xml:space="preserve">{escape(nuevo)}</w:t>')


MESES = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
         'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre')


def llenar_plantilla(activos, persona, destino_docx):
    if not os.path.isfile(PLANTILLA):
        raise ResponsivaError('No se encontró la plantilla de la carta responsiva en el servidor.', 500)

    with zipfile.ZipFile(PLANTILLA) as origen:
        xml = origen.read('word/document.xml').decode('utf-8')

        xml = _reemplazar_texto(xml, MARCADOR_ACTIVOS, '; '.join(texto_activo(a) for a in activos))
        for marcador in MARCADORES_PERSONA:
            xml = _reemplazar_texto(xml, marcador, persona)

        hoy = date.today()
        xml = _reemplazar_texto(xml, 'dia', str(hoy.day))
        xml = _reemplazar_texto(xml, 'mes', MESES[hoy.month - 1])
        xml = _reemplazar_texto(xml, 'anio', str(hoy.year))

        with zipfile.ZipFile(destino_docx, 'w', zipfile.ZIP_DEFLATED) as salida:
            for item in origen.infolist():
                datos = xml.encode('utf-8') if item.filename == 'word/document.xml' else origen.read(item.filename)
                salida.writestr(item, datos)


def _buscar_libreoffice():
    candidatos = [
        os.environ.get('LIBREOFFICE_PATH'),
        shutil.which('soffice'),
        r'C:\Program Files\LibreOffice\program\soffice.exe',
        r'C:\Program Files (x86)\LibreOffice\program\soffice.exe',
    ]
    for ruta in candidatos:
        if ruta and os.path.isfile(ruta):
            return ruta
    return None


def _word_disponible():
    if os.name != 'nt':
        return False
    return any(os.path.isfile(os.path.join(base, 'Microsoft Office', 'root', carpeta, 'WINWORD.EXE'))
               for base in (r'C:\Program Files', r'C:\Program Files (x86)')
               for carpeta in ('Office16', 'Office15'))


# Las rutas llegan por variables de entorno
_SCRIPT_WORD = r'''
$ErrorActionPreference = 'Stop'
$word = New-Object -ComObject Word.Application
try {
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $doc = $word.Documents.Open($env:RESP_DOCX, $false, $true)
    $doc.ExportAsFixedFormat($env:RESP_PDF, 17)
    $doc.Close(0)
} finally {
    $word.Quit()
}
'''


def _convertir_con_word(docx, pdf):
    entorno = dict(os.environ, RESP_DOCX=docx, RESP_PDF=pdf)
    subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', _SCRIPT_WORD],
                   env=entorno, capture_output=True, timeout=TIMEOUT_CONVERSION, check=True)


def _convertir_con_libreoffice(soffice, docx, tmp):
    # Perfil propio por ejecución evita bloqueos si LibreOffice ya está abierto
    perfil = 'file:///' + os.path.join(tmp, 'perfil').replace('\\', '/')
    subprocess.run([soffice, f'-env:UserInstallation={perfil}', '--headless', '--norestore',
                    '--convert-to', 'pdf', '--outdir', tmp, docx],
                   capture_output=True, timeout=TIMEOUT_CONVERSION, check=True)


def generar_pdf(activos, persona):
    """Devuelve los bytes del PDF de la carta responsiva."""
    usar_word = _word_disponible()
    soffice = None if usar_word else _buscar_libreoffice()
    if not usar_word and not soffice:
        raise ResponsivaError(
            'No se encontró Microsoft Word ni LibreOffice en el servidor, necesarios para generar el PDF. '
            'Instala alguno (o define LIBREOFFICE_PATH).', 503)

    with tempfile.TemporaryDirectory(prefix='responsiva_') as tmp:
        docx = os.path.join(tmp, 'responsiva.docx')
        pdf = os.path.join(tmp, 'responsiva.pdf')
        llenar_plantilla(activos, persona, docx)

        try:
            if usar_word:
                _convertir_con_word(docx, pdf)
            else:
                _convertir_con_libreoffice(soffice, docx, tmp)
        except subprocess.TimeoutExpired:
            raise ResponsivaError('La conversión a PDF tardó demasiado. Intenta de nuevo.', 504)
        except subprocess.CalledProcessError:
            raise ResponsivaError('No se pudo convertir la carta a PDF.', 500)

        if not os.path.isfile(pdf):
            raise ResponsivaError('No se pudo convertir la carta a PDF.', 500)
        with open(pdf, 'rb') as f:
            return f.read()
