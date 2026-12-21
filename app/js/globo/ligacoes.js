// Ligações e trajetos do globo (data/historia/ligacoes.json): rotas de comércio, viagens, migrações,
// campanhas, difusões, fenômenos do clima e as grandes correntes e ventos. Este arquivo só tem as
// regras, sem tela: quais ligações valem num ano, os pontos de cada trajeto amostrados ao longo dos
// arcos do globo e onde fica um ponto a tantos por cento do caminho (para as setas e as animações).
(function (root) {
  const PASSO_GRAUS = 2.5; // um ponto a cada ~2,5° de arco: o traço fica liso sem pesar

  /**
   * dados: o JSON de ligacoes.json. geo: { geoDistance, geoInterpolate } do d3-geo.
   */
  function criar(dados, { geoDistance, geoInterpolate }) {
    const tipos = dados.tipos || {};
    const grupos = dados.grupos || {}; // categorias do filtro: geopolítico, econômico, migrações...
    const passo = PASSO_GRAUS * Math.PI / 180;

    // cada trecho vira uma lista densa de pontos [lon, lat] com a distância acumulada (em radianos)
    function amostrar(trecho) {
      const pontos = [[trecho[0][0], trecho[0][1]]];
      const dist = [0];
      for (let i = 1; i < trecho.length; i++) {
        const a = [trecho[i - 1][0], trecho[i - 1][1]], b = [trecho[i][0], trecho[i][1]];
        const d = geoDistance(a, b);
        const n = Math.max(1, Math.ceil(d / passo));
        const interp = geoInterpolate(a, b);
        for (let k = 1; k <= n; k++) {
          pontos.push(interp(k / n));
          dist.push(dist[dist.length - 1] + d / n);
        }
      }
      return { pontos, dist, total: dist[dist.length - 1] };
    }

    const lista = (dados.ligacoes || []).map((l, i) => {
      const tipo = tipos[l.k] || { nome: l.k, cor: '#e2e8f0' };
      const trechos = l.trechos.map(amostrar);
      // ponto do meio do trecho mais longo: onde fica o ícone e para onde o globo gira
      const maior = trechos.reduce((m, t) => (t.total > m.total ? t : m), trechos[0]);
      return {
        ...l, n: i, tipo, padrao: !!tipo.padrao, cor: tipo.cor,
        amostras: trechos, meio: pontoEm(maior, 0.5),
        paradas: l.trechos.flat().filter(p => p[2]).map(p => ({ pos: [p[0], p[1]], nome: p[2] })),
        sentido: l.sentido || 'ida',
        ev: l.ev || [],
        g: l.g || [],
      };
    });

    /** Onde fica o ponto a uma fração f (0 a 1) do comprimento do trecho amostrado. */
    function pontoEm(am, f) {
      f = Math.min(1, Math.max(0, f));
      if (!am.total) return am.pontos[0];
      const alvo = f * am.total;
      let lo = 0, hi = am.dist.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (am.dist[m] <= alvo) lo = m; else hi = m; }
      const d0 = am.dist[lo], d1 = am.dist[hi];
      const t = d1 > d0 ? (alvo - d0) / (d1 - d0) : 0;
      return geoInterpolate(am.pontos[lo], am.pontos[hi])(t);
    }

    /**
     * Ligações para mostrar num ano: as que acontecem no ano (ativa) e as que tocam a janela de tempo em
     * volta dele (perto, desenhadas mais apagadas). As correntes e os ventos (padrao) só entram quando
     * pedidos. grupos: as categorias ligadas no filtro (null = todas); a ligação entra se estiver em
     * pelo menos uma delas.
     */
    function noAno(ano, janela, { padroes = false, historicas = true, continente = null, grupos: ligados = null } = {}) {
      const out = [];
      for (const l of lista) {
        if (l.padrao ? !padroes : !historicas) continue;
        if (continente && !l.c.includes(continente)) continue;
        if (ligados && !l.g.some(g => ligados.includes(g))) continue;
        if (l.ate < janela.de || l.de > janela.ate) continue;
        out.push({ lig: l, ativa: ano >= l.de && ano <= l.ate });
      }
      // as que acontecem no ano primeiro; depois as mais perto
      const dist = l => (ano < l.de ? l.de - ano : ano > l.ate ? ano - l.ate : 0);
      return out.sort((a, b) => (b.ativa - a.ativa) || (dist(a.lig) - dist(b.lig)) || (a.lig.de - b.lig.de));
    }

    const porEvento = titulo => lista.filter(l => l.ev.includes(titulo));
    const porId = id => lista.find(l => l.id === id) || null;

    return { lista, tipos, grupos, noAno, pontoEm, porEvento, porId };
  }

  const api = { criar, PASSO_GRAUS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoLigacoes = api; }
})(typeof window !== 'undefined' ? window : globalThis);
