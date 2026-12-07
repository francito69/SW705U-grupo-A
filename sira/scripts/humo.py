"""Prueba de humo: verifica que la versión desplegada de SIRA responde y funciona lo esencial."""

import random
import sys

try:
    import httpx
except ModuleNotFoundError:
    import httpx2 as httpx

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
ESPERADA = sys.argv[2] if len(sys.argv) > 2 else "0.2.0"


def comprobar(nombre: str, ok: bool) -> bool:
    print(f"[{'OK' if ok else 'FALLA'}] {nombre}")
    return ok


def main() -> None:
    resultados: list[bool] = []

    r = httpx.get(f"{URL}/salud", timeout=5)
    resultados.append(comprobar("GET /salud responde 200", r.status_code == 200))
    resultados.append(
        comprobar(
            f"versión desplegada = {ESPERADA}",
            r.status_code == 200 and r.json().get("version") == ESPERADA,
        )
    )

    login = httpx.post(
        f"{URL}/api/v1/auth/login",
        json={"username": "admision.rquispe", "password": "Sira2026"},
        timeout=5,
    )
    resultados.append(comprobar("POST /api/v1/auth/login autentica cuenta demo (200)", login.status_code == 200))
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"} if login.status_code == 200 else {}

    dni_ficticio = f"9{random.randint(1000000, 9999999)}"
    r = httpx.post(
        f"{URL}/api/v1/pacientes",
        json={
            "tipo_documento": "DNI",
            "numero_documento": dni_ficticio,
            "nombres": "Paciente",
            "apellido_paterno": "Ficticio",
            "apellido_materno": "Humo",
            "fecha_nacimiento": "1995-05-10",
            "sexo": "M",
            "telefono": "900000001",
            "email": f"humo.{dni_ficticio}@ejemplo.pe",
            "id_convenio": 1,
        },
        headers=headers,
        timeout=5,
    )
    resultados.append(comprobar("POST /api/v1/pacientes crea un paciente ficticio (201)", r.status_code == 201))

    r = httpx.get(f"{URL}/api/v1/pacientes", params={"q": dni_ficticio}, headers=headers, timeout=5)
    resultados.append(
        comprobar(
            "GET /api/v1/pacientes?q={dni} lo encuentra (200)",
            r.status_code == 200 and len(r.json()) == 1,
        )
    )

    r = httpx.get(f"{URL}/api/v1/pacientes/999999", headers=headers, timeout=5)
    resultados.append(comprobar("GET /api/v1/pacientes/999999 inexistente da 404", r.status_code == 404))

    print("RESULTADO:", "APROBADA" if all(resultados) else "RECHAZADA")
    sys.exit(0 if all(resultados) else 1)


if __name__ == "__main__":
    main()
