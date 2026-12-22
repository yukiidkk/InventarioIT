# routes — Un Blueprint por módulo. Todos cuelgan de /api.

from routes.auth import bp as auth_bp
from routes.categorias import bp as categorias_bp
from routes.areas import bp as areas_bp
from routes.activos import bp as activos_bp
from routes.usuarios import bp as usuarios_bp
from routes.estadisticas import bp as estadisticas_bp
from services.acceso import verificar_acceso


def registrar_rutas(app):
    # Sesión + permisos por privilegio, antes de cualquier ruta (ver services/acceso.py)
    app.before_request(verificar_acceso)
    for blueprint in (auth_bp, categorias_bp, areas_bp, activos_bp, usuarios_bp, estadisticas_bp):
        app.register_blueprint(blueprint, url_prefix='/api')
