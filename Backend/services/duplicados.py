# services/duplicados.py — Detección de registros repetidos

import unicodedata

from db import supabase

_PAGINA = 1000


def normalizar(valor):
    """Minúsculas, sin acentos y con espacios colapsados: la forma en que se comparan los textos."""
    texto = unicodedata.normalize('NFKD', str(valor or ''))
    texto = ''.join(c for c in texto if not unicodedata.combining(c))
    return ' '.join(texto.casefold().split())


def _filas(tabla, columnas):
    inicio = 0
    while True:
        lote = supabase.table(tabla).select(', '.join(columnas)) \
            .range(inicio, inicio + _PAGINA - 1).execute().data
        yield from lote
        if len(lote) < _PAGINA:
            return
        inicio += _PAGINA


def existe_combinacion(tabla, columna_id, valores, excluir_id=None):
    """True si otro registro de `tabla` repite TODOS los textos de `valores` ({columna: texto}).

    `excluir_id` omite el propio registro al modificar.
    """
    objetivo = {c: normalizar(v) for c, v in valores.items()}
    for fila in _filas(tabla, [columna_id, *valores]):
        if excluir_id is not None and fila[columna_id] == excluir_id:
            continue
        if all(normalizar(fila[c]) == v for c, v in objetivo.items()):
            return True
    return False


def existe(tabla, columna, valor, columna_id, excluir_id=None, exacto=False):
    """True si otro registro de `tabla` tiene `valor` en `columna` (ver existe_combinacion).

    `exacto=True` compara con igualdad estricta (IP y MAC, que ya se guardan normalizadas).
    """
    if exacto:
        consulta = supabase.table(tabla).select(columna_id).eq(columna, valor)
        if excluir_id is not None:
            consulta = consulta.neq(columna_id, excluir_id)
        return bool(consulta.limit(1).execute().data)
    return existe_combinacion(tabla, columna_id, {columna: valor}, excluir_id)
