#!/usr/bin/env python3
"""Gera app/data/historia/paleo-merdith2021.json, os dados da deriva dos continentes do Globo.

Fonte: modelo de placas de Merdith et al. (2021), "Extending full-plate tectonic models into deep
time: Linking the Neoproterozoic and the Phanerozoic", Earth-Science Reviews 214, 103477,
doi:10.1016/j.earscirev.2020.103477. Dados: doi:10.5281/zenodo.4485738, licença CC BY 4.0.

Precisa do pygplates (pip install pygplates) e de três arquivos do modelo, numa pasta:
  1000_0_rotfile_Merdith_et_al.rot
  shapes_coastlines_Merdith_et_al_v2.gpmlz
  shapes_static_polygons_Merdith_et_al.gpmlz
Os mesmos arquivos estão no repositório público GPlates/gplates-web-service, em
django/GWS/data/deprecated/MODELS/MERDITH2021/.

Uso: python3 scripts/gen_paleo.py PASTA_DO_MODELO

O que sai: o litoral de hoje de cada pedaço de continente (simplificado), a placa de cada pedaço e,
para cada placa, a rotação que leva o pedaço de hoje até onde ele estava, de 10 em 10 milhões de anos,
de 0 a 1000 milhões de anos atrás (como quatérnios). O app interpola entre os passos, então a deriva
fica contínua ao arrastar a linha do tempo.
"""
import json
import math
import os
import sys

import pygplates

PASSO = 10         # milhões de anos entre rotações guardadas
MAX_MA = 1000      # o modelo vai até 1 bilhão de anos atrás
TOLERANCIA = 0.12  # graus: simplificação do litoral (o Natural Earth 1:110m tem detalhe parecido)
AREA_MIN = 4e-5    # esterradianos (~1.600 km²): ilhas menores que isso ficam de fora
EVENTOS_MA_MIN = 1.0  # eventos com mais de 1 milhão de anos ganham posição antiga

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'app', 'data', 'historia', 'paleo-merdith2021.json')
EVENTOS = os.path.join(RAIZ, 'app', 'data', 'historia', 'eventos.json')


def vetor(lat, lon):
    la, lo = math.radians(lat), math.radians(lon)
    return (math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))


def dist_ao_grande_circulo(p, a, b):
    """Distância angular (rad) de p ao arco a-b (aproximação: ao grande círculo, limitada às pontas)."""
    n = (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
    nn = math.sqrt(sum(x * x for x in n))
    ang = lambda u, v: math.acos(max(-1.0, min(1.0, sum(x * y for x, y in zip(u, v)))))
    if nn < 1e-12:
        return ang(p, a)
    d = abs(sum(x * y for x, y in zip(p, n))) / nn
    perp = math.asin(min(1.0, d))
    ab = ang(a, b)
    if ang(p, a) > ab or ang(p, b) > ab:  # fora do arco: usa a ponta mais perto
        return min(ang(p, a), ang(p, b))
    return perp


def simplificar(pontos, tol_rad):
    """Douglas-Peucker na esfera, sem recursão (pontos = lista de (lat, lon))."""
    if len(pontos) < 4:
        return pontos
    vs = [vetor(*p) for p in pontos]
    manter = [False] * len(pontos)
    manter[0] = manter[-1] = True
    pilha = [(0, len(pontos) - 1)]
    while pilha:
        i, j = pilha.pop()
        maior, k = 0.0, -1
        for m in range(i + 1, j):
            d = dist_ao_grande_circulo(vs[m], vs[i], vs[j])
            if d > maior:
                maior, k = d, m
        if k >= 0 and maior > tol_rad:
            manter[k] = True
            pilha.append((i, k))
            pilha.append((k, j))
    return [p for p, ok in zip(pontos, manter) if ok]


def numero_js(x):
    """Número escrito como o JavaScript escreve (30 e não 30.0), para a chave bater no app."""
    x = float(x)
    return str(int(x)) if x.is_integer() else repr(x)


def quaternio(rot):
    """Quatérnio (w, x, y, z) de uma pygplates.FiniteRotation."""
    if rot.represents_identity_rotation():
        return (1.0, 0.0, 0.0, 0.0)
    lat, lon, ang = rot.get_lat_lon_euler_pole_and_angle_degrees()
    ex, ey, ez = vetor(lat, lon)
    h = math.radians(ang) / 2
    s = math.sin(h)
    return (math.cos(h), ex * s, ey * s, ez * s)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    pasta = sys.argv[1]
    modelo = pygplates.RotationModel(os.path.join(pasta, '1000_0_rotfile_Merdith_et_al.rot'))
    litoral = pygplates.FeatureCollection(os.path.join(pasta, 'shapes_coastlines_Merdith_et_al_v2.gpmlz'))
    estaticos = pygplates.FeatureCollection(os.path.join(pasta, 'shapes_static_polygons_Merdith_et_al.gpmlz'))
    tol = math.radians(TOLERANCIA)
    tempos = list(range(0, MAX_MA + 1, PASSO))

    # 1) pedaços de litoral (hoje), com placa e intervalo de existência
    pecas = []
    for f in litoral:
        pid = f.get_reconstruction_plate_id()
        ini, fim = f.get_valid_time()
        ini = MAX_MA + PASSO if ini == float('inf') or ini > MAX_MA else float(ini)
        fim = 0.0 if fim == float('-inf') or fim < 0 else float(fim)
        if fim > MAX_MA or ini <= 0:
            continue
        for g in f.get_geometries():
            if not isinstance(g, pygplates.PolygonOnSphere) or g.get_area() < AREA_MIN:
                continue
            pts = [p.to_lat_lon() for p in g.get_exterior_ring_points()]
            pts = simplificar(pts + [pts[0]], tol)[:-1]
            if len(pts) < 3:
                continue
            anel = []
            for la, lo in pts:
                anel += [round(lo * 100), round(la * 100)]
            pecas.append({'pid': pid, 'ini': ini, 'fim': fim, 'anel': anel})

    # 2) eventos antigos: em que placa estavam (pelos polígonos estáticos de hoje)
    eventos_pid = {}
    divisor = pygplates.PlatePartitioner(estaticos, modelo, reconstruction_time=0)
    with open(EVENTOS, encoding='utf8') as fh:
        eventos = json.load(fh)['eventos']
    for ev in eventos:
        if ev.get('la') is None or -ev['a'] < EVENTOS_MA_MIN * 1e6:
            continue
        placa = divisor.partition_point(pygplates.PointOnSphere(ev['la'], ev['lo']))
        if placa is not None:
            eventos_pid[f"{numero_js(ev['la'])},{numero_js(ev['lo'])}"] = placa.get_feature().get_reconstruction_plate_id()

    # 3) rotações por placa, só no intervalo em que a placa aparece; placas iguais dividem a série
    alcance = {}
    for p in pecas:
        a = alcance.setdefault(p['pid'], [MAX_MA, 0])
        a[0] = min(a[0], p['fim']); a[1] = max(a[1], min(MAX_MA, p['ini']))
    for pid in eventos_pid.values():
        alcance[pid] = [0, MAX_MA]
    series, indice_serie, rot_da_placa = [], {}, {}
    for pid in sorted(alcance):
        de = int(math.floor(alcance[pid][0] / PASSO))
        ate = min(len(tempos) - 1, int(math.ceil(alcance[pid][1] / PASSO)))
        qs, ant = [], None
        for t in tempos[de:ate + 1]:
            q = quaternio(modelo.get_rotation(float(t), pid))
            if ant and sum(a * b for a, b in zip(q, ant)) < 0:  # mesmo hemisfério: interpolação pelo caminho curto
                q = tuple(-x for x in q)
            ant = q
            qs += [round(x * 10000) for x in q]
        chave = (de, tuple(qs))
        if chave not in indice_serie:
            indice_serie[chave] = len(series)
            series.append({'de': de, 'q': qs})
        rot_da_placa[pid] = indice_serie[chave]

    saida = {
        'fonte': 'Merdith et al. (2021), Earth-Science Reviews 214, 103477, doi:10.1016/j.earscirev.2020.103477; '
                 'dados doi:10.5281/zenodo.4485738',
        'licenca': 'CC BY 4.0',
        'nota': 'Gerado por scripts/gen_paleo.py. Anéis: lon e lat de hoje x100, em sequência. '
                'Rotações: quatérnios (w, x, y, z) x10000 de PASSO em PASSO milhões de anos, a partir de de*PASSO; '
                'levam um ponto de hoje para onde ele estava. ini/fim: milhões de anos em que o pedaço existe.',
        'passo': PASSO,
        'maxMa': MAX_MA,
        'rotacoes': series,
        'pecas': [{'r': rot_da_placa[p['pid']], 'ini': p['ini'], 'fim': p['fim'], 'anel': p['anel']} for p in pecas],
        'eventos': {k: rot_da_placa[v] for k, v in eventos_pid.items()},
    }
    with open(SAIDA, 'w', encoding='utf8') as fh:
        json.dump(saida, fh, separators=(',', ':'))
    pontos = sum(len(p['anel']) // 2 for p in pecas)
    print(f'{len(pecas)} pedaços, {pontos} pontos, {len(series)} séries de rotação, '
          f'{len(eventos_pid)} eventos, {os.path.getsize(SAIDA) / 1024:.0f} KB -> {SAIDA}')


if __name__ == '__main__':
    main()
