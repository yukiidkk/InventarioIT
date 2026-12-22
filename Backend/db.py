# db.py — Conexión única a Supabase, compartida por todos los módulos

# Fix SSL para desarrollo local en Windows — debe importarse antes de crear el cliente
import pip_system_certs.wrapt_requests  # noqa: F401

from supabase import create_client, Client
from config import SUPABASE_URL, SUPABASE_KEY

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


def limpiar_select(texto):
    """Convierte un select escrito en varias líneas a una sola línea.

    La librería manda el texto tal cual y, si trae saltos de línea, Supabase ignora el select:
    devuelve todas las columnas y NINGUNO de los joins (categoría, área, usuario...).
    Usar siempre que un select se escriba con triple comilla.
    """
    return ' '.join(texto.split())
