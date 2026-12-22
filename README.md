# Sistema de Gestión de Inventario de Activos

Sistema web para el control y seguimiento de activos tecnológicos de una empresa. Permite registrar equipos, asignarlos a áreas, generar códigos QR para conteo físico, imprimir etiquetas y emitir cartas responsivas en PDF.

---

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | HTML, CSS y JavaScript vanilla |
| Backend | Python 3.12 · Flask 3.0 |
| Base de datos | Supabase (PostgreSQL) |
| Autenticación | Tokens firmados con HMAC-SHA256 (itsdangerous) |
| PDF | Microsoft Word o LibreOffice (headless) |
| Etiquetas | Impresora cab SQUIX via JScript + win32print |

---

## Funcionalidades

- **Activos:** alta, modificación, baja e historial de cambios por activo.
- **Código QR:** generado automáticamente al crear el activo. Se puede visualizar e imprimir una etiqueta directamente desde la tabla.
- **Conteo físico:** escaneo con pistola lectora o ingreso manual. Muestra esperados, contabilizados, faltantes y sobrantes.
- **Carta responsiva:** generación de PDF firmado a partir de una plantilla `.docx`.
- **Estadísticas:** resumen por categoría, área y estado, con exportación a CSV.
- **Usuarios:** dos roles (Administrador y Usuario) con control de acceso por ruta.
- **Seguridad:** RLS habilitado en Supabase, límite de intentos en el login, CORS restringido.

---

## Estructura del proyecto

```
Inventario/
├── Backend/
│   ├── app.py              # Punto de entrada Flask
│   ├── config.py           # Variables de entorno
│   ├── db.py               # Conexión a Supabase
│   ├── routes/             # Endpoints de la API
│   ├── services/           # Lógica de negocio
│   ├── templates/          # Plantilla .docx de la carta responsiva
│   └── requirements.txt
├── Frontend/
│   ├── HTML/               # Páginas del sistema
│   ├── JS/                 # Lógica del cliente
│   └── CSS/                # Estilos
└── vercel.json             # Configuración del despliegue en Vercel
```

---

## Instalación local

**Requisitos previos**
- Python 3.12
- Cuenta en [Supabase](https://supabase.com)
- Microsoft Word o LibreOffice (para generación de PDF)
- Impresora cab SQUIX conectada por USB (para etiquetas)

**1. Clonar el repositorio**
```bash
git clone https://github.com/tu-usuario/inventario.git
cd inventario
```

**2. Crear el entorno virtual e instalar dependencias**
```bash
cd Backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
```

**3. Configurar las variables de entorno**

Copia el archivo de ejemplo y complétalo:
```bash
cp .env.example .env
```

```env
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_KEY=tu-service-role-key
PORT=3000
DEBUG=1
IMPRESORA_ETIQUETAS=cab-SQUIX 4/300P
ETIQUETA_ANCHO_MM=50
ETIQUETA_ALTO_MM=25
ETIQUETA_SEPARACION_MM=3
CORS_ORIGINS=http://localhost:5500
```

**4. Levantar el backend**
```bash
python app.py
```

El servidor queda disponible en `http://localhost:3000`.

**5. Abrir el frontend**

Abre `Frontend/HTML/login.html` en el navegador o usa un servidor estático (Live Server de VS Code, por ejemplo).

---

## Despliegue

El frontend está desplegado en [Vercel](https://vercel.com) como sitio estático. El backend corre en local y se expone con [ngrok](https://ngrok.com) mediante un dominio estático gratuito.

```
Frontend (Vercel) → ngrok → Backend (local) → Supabase
```

**Variables de entorno en producción**
```env
DEBUG=0
CORS_ORIGINS=https://tu-proyecto.vercel.app
```

---

## Base de datos

Las tablas principales son:

| Tabla | Descripción |
|---|---|
| `activos` | Equipos registrados |
| `historial_activo` | Cambios por activo |
| `categorias` | Categorías de activos |
| `areas` | Áreas de la empresa |
| `usuarios` | Cuentas del sistema |

RLS habilitado en todas las tablas. El acceso se gestiona exclusivamente desde el backend con la llave `service_role`.

---

## Notas

- El archivo `Backend/.env` contiene las claves privadas y está excluido del repositorio.
- La impresión de etiquetas y la generación de PDF dependen del sistema operativo local. Para un despliegue completamente en la nube se requiere migrar estas funciones.
