"""Almacenamiento privado de los archivos de resultados (HU10): fuera de la carpeta pública."""

import hashlib
from pathlib import Path

from backend.core.config import config
from backend.core.errores import NoEncontrado, ReglaNegocio

TAMANO_MAXIMO = 5 * 1024 * 1024
FIRMAS = ((b"%PDF-", ".pdf", "application/pdf"), (b"\xff\xd8\xff", ".jpg", "image/jpeg"))


def _formato(contenido: bytes) -> str:
    if not contenido:
        raise ReglaNegocio("El archivo está vacío", campo="archivo")
    if len(contenido) > TAMANO_MAXIMO:
        raise ReglaNegocio("El archivo supera el máximo de 5 MB", campo="archivo")
    for firma, extension, _ in FIRMAS:
        if contenido.startswith(firma):
            return extension
    raise ReglaNegocio("Solo se admiten archivos PDF o JPG", campo="archivo")


def guardar(codigo_orden: str, contenido: bytes) -> tuple[str, str]:
    extension = _formato(contenido)
    huella = hashlib.sha256(contenido).hexdigest()
    relativa = f"resultados/{codigo_orden}-{huella[:12]}{extension}"
    destino = Path(config.archivos_dir) / relativa
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(contenido)
    return relativa, huella


def leer(relativa: str, huella: str) -> tuple[bytes, str]:
    ruta = Path(config.archivos_dir) / relativa
    if not ruta.is_file():
        raise NoEncontrado("El archivo del resultado no está disponible")
    contenido = ruta.read_bytes()
    if hashlib.sha256(contenido).hexdigest() != huella:
        raise ReglaNegocio("El archivo no coincide con el registrado: no se puede entregar")
    tipo = "application/pdf" if relativa.endswith(".pdf") else "image/jpeg"
    return contenido, tipo
