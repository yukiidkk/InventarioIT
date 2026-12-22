# app.py — Punto de entrada: crea la app y registra los módulos

# Fix SSL para desarrollo local en Windows — debe importarse primero
import pip_system_certs.wrapt_requests  # noqa: F401

from flask import Flask
from flask_cors import CORS

from config import PORT, CORS_ORIGINS, DEBUG
from routes import registrar_rutas

app = Flask(__name__)
# Solo los orígenes permitidos pueden llamar a la API desde un navegador.
# Content-Disposition se expone para que el frontend lea el nombre del archivo exportado
CORS(app, origins=CORS_ORIGINS, expose_headers=['Content-Disposition'])

registrar_rutas(app)

if __name__ == '__main__':
    app.run(port=PORT, debug=DEBUG)
