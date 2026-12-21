// Deriva dos continentes no Globo: leva o litoral de hoje de cada pedaço de continente para onde ele
// estava, de 1 bilhão de anos atrás até hoje, com as rotações de placas do modelo de Merdith et al. (2021)
// (dados CC BY 4.0, gerados por scripts/gen_paleo.py). Entre dois passos guardados (10 milhões de anos),
// a rotação é interpolada (slerp de quatérnios), então a deriva é contínua ao arrastar a linha do tempo.
// Não depende do d3: quem usa passa geoArea e geoContains (do d3-geo) em `criar`.
(function (root) {
  const RAD = Math.PI / 180;
  const MA_INICIO = 2;   // até 2 milhões de anos atrás vale o litoral de hoje (Natural Earth)
  const MA_CHEIO = 6;    // a partir de 6 milhões de anos atrás, só os continentes reconstruídos
  const APAGADO = 0.3;   // opacidade do mapa mais antigo, mostrado antes de 1 bilhão de anos atrás

  const paraVetor = (lon, lat) => {
    const la = lat * RAD, lo = lon * RAD, c = Math.cos(la);
    return [c * Math.cos(lo), c * Math.sin(lo), Math.sin(la)];
  };
  const paraLonLat = v => [Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD];

  function slerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    let s = 1;
    if (d < 0) { d = -d; s = -1; }
    let k0, k1;
    if (d > 0.9995) { k0 = 1 - t; k1 = t * s; } else {
      const om = Math.acos(d), so = Math.sin(om);
      k0 = Math.sin((1 - t) * om) / so; k1 = s * Math.sin(t * om) / so;
    }
    const q = [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1];
    const n = Math.hypot(q[0], q[1], q[2], q[3]);
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }

  /** Gira o vetor v pelo quatérnio unitário q = [w, x, y, z]. */
  function girar(q, v) {
    const [w, x, y, z] = q;
    // t = 2 * (q.xyz × v); v' = v + w t + q.xyz × t
    const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  }
  const inverso = q => [q[0], -q[1], -q[2], -q[3]];

  /** Quanto dos continentes reconstruídos mostrar (0 a 1) a tantos milhões de anos atrás. */
  function peso(ma) {
    if (ma <= MA_INICIO) return 0;
    if (ma >= MA_CHEIO) return 1;
    const t = (ma - MA_INICIO) / (MA_CHEIO - MA_INICIO);
    return t * t * (3 - 2 * t);
  }

  function criar(dados, { geoArea, geoContains }) {
    const PASSO = dados.passo, MAX = dados.maxMa;
    const series = dados.rotacoes.map(s => {
      const qs = [];
      for (let i = 0; i < s.q.length; i += 4) qs.push([s.q[i] / 1e4, s.q[i + 1] / 1e4, s.q[i + 2] / 1e4, s.q[i + 3] / 1e4]);
      return { de: s.de, qs };
    });
    const pecas = dados.pecas.map((p, i) => {
      let anel = [];
      for (let k = 0; k < p.anel.length; k += 2) anel.push([p.anel[k] / 100, p.anel[k + 1] / 100]);
      anel.push(anel[0]);
      // o d3 quer o anel externo no sentido em que a área é menor que meio globo
      if (geoArea({ type: 'Polygon', coordinates: [anel] }) > 2 * Math.PI) anel = anel.reverse();
      return { i, r: p.r, ini: p.ini, fim: p.fim, hoje: anel, vetores: anel.map(([lo, la]) => paraVetor(lo, la)) };
    });

    const limitar = ma => Math.min(MAX, Math.max(0, ma));

    /** Rotação (de hoje para a época) da série r a ma milhões de anos atrás. */
    function rotacao(r, ma) {
      const s = series[r];
      const x = limitar(ma) / PASSO - s.de;
      if (x <= 0) return s.qs[0];
      if (x >= s.qs.length - 1) return s.qs[s.qs.length - 1];
      const i = Math.floor(x);
      return slerp(s.qs[i], s.qs[i + 1], x - i);
    }
    const existe = (p, ma) => { const m = limitar(ma); return m <= p.ini && m >= p.fim; };

    let cache = null;
    /** Pedaços que existiam a ma milhões de anos atrás, já na posição da época. */
    function pecasEm(ma) {
      const m = limitar(ma);
      if (cache && cache.ma === m) return cache.lista;
      const rots = new Map();
      const lista = [];
      for (const p of pecas) {
        if (!existe(p, m)) continue;
        let q = rots.get(p.r);
        if (!q) { q = rotacao(p.r, m); rots.set(p.r, q); }
        const anel = p.vetores.map(v => paraLonLat(girar(q, v)));
        lista.push({ peca: p, q, feature: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [anel] } } });
      }
      cache = { ma: m, lista };
      return lista;
    }

    /** Tudo num MultiPolygon, para pintar de uma vez. */
    function geometria(ma) {
      const lista = pecasEm(ma);
      return { type: 'MultiPolygon', coordinates: lista.map(x => x.feature.geometry.coordinates) };
    }

    /** O que há no ponto [lon, lat] da época: o pedaço, o ponto de hoje correspondente e a latitude antiga. */
    function noPonto(ponto, ma) {
      const lista = pecasEm(ma);
      let melhor = null, area = Infinity;
      for (const x of lista) {
        if (!geoContains(x.feature, ponto)) continue;
        const a = geoArea(x.feature);
        if (a < area) { area = a; melhor = x; }
      }
      if (!melhor) return null;
      const hoje = paraLonLat(girar(inverso(melhor.q), paraVetor(ponto[0], ponto[1])));
      return { peca: melhor.peca, feature: melhor.feature, hoje, latitude: ponto[1] };
    }

    /** Posição na época de um evento que tem placa conhecida; senão, a posição de hoje. */
    function posicaoEvento(ev, ma) {
      const r = dados.eventos[`${ev.la},${ev.lo}`];
      if (r == null || -ev.a < 1e6) return [ev.lo, ev.la];
      return paraLonLat(girar(rotacao(r, ma), paraVetor(ev.lo, ev.la)));
    }

    // caixa (lon, lat) de cada pedaço hoje, para descartar rápido quem não contém o ponto
    for (const p of pecas) {
      let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
      for (const [lo, la] of p.hoje) { x0 = Math.min(x0, lo); x1 = Math.max(x1, lo); y0 = Math.min(y0, la); y1 = Math.max(y1, la); }
      p.caixa = x1 - x0 > 180 ? null : [x0, y0, x1, y1]; // atravessa a linha de data: sem caixa
      p.featureHoje = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [p.hoje] } };
    }
    function pecasComPontoDeHoje(hoje) {
      const [lo, la] = hoje;
      return pecas.filter(p => (!p.caixa || (lo >= p.caixa[0] && lo <= p.caixa[2] && la >= p.caixa[1] && la <= p.caixa[3]))
        && geoContains(p.featureHoje, hoje));
    }

    /** Onde um ponto de hoje [lon, lat] estava a ma milhões de anos atrás (null se a terra dele não aparece no modelo). */
    function pontoDeHojeEm(hoje, ma) {
      const m = limitar(ma);
      let melhor = null, area = Infinity;
      for (const p of pecasComPontoDeHoje(hoje)) {
        if (!existe(p, m)) continue;
        if (p.area == null) p.area = geoArea(p.featureHoje);
        if (p.area < area) { area = p.area; melhor = p; }
      }
      if (!melhor) return null;
      const posicao = paraLonLat(girar(rotacao(melhor.r, m), paraVetor(hoje[0], hoje[1])));
      return { peca: melhor, posicao, latitude: posicao[1] };
    }

    /** Desde quando (milhões de anos atrás, no máximo 1000) a terra de um ponto de hoje aparece no modelo. */
    function desdeQuando(hoje) {
      let ini = null;
      for (const p of pecasComPontoDeHoje(hoje)) ini = Math.max(ini == null ? 0 : ini, Math.min(MAX, p.ini));
      return ini;
    }

    /** Opacidade dos continentes: cheia até 1 bilhão de anos, depois vai apagando (não há modelo aceito). */
    function opacidade(ma) {
      if (ma <= MAX) return 1;
      return Math.max(APAGADO, 1 - (1 - APAGADO) * (ma - MAX) / 150);
    }

    return { MAX_MA: MAX, pecas, rotacao, pecasEm, geometria, noPonto, posicaoEvento, opacidade, existe, pontoDeHojeEm, desdeQuando };
  }

  const api = { criar, peso, slerp, girar, paraVetor, paraLonLat, MA_INICIO, MA_CHEIO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoPaleo = api; }
})(typeof window !== 'undefined' ? window : globalThis);
