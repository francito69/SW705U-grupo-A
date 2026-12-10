import pytest

pytestmark = pytest.mark.integration


def test_salud_responde_ok(client):
    respuesta = client.get("/salud")

    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["estado"] == "ok"
    assert "version" in cuerpo


def test_lista_los_convenios_ficticios(client, login):
    respuesta = client.get("/api/v1/convenios", headers=login("admision.rquispe"))

    assert respuesta.status_code == 200
    codigos = [convenio["codigo_convenio"] for convenio in respuesta.json()]
    assert len(codigos) == 7
    assert codigos[0] == "PARTICULAR"
    assert "SOAT" in codigos
