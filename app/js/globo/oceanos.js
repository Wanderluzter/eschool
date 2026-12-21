// Diz em que oceano fica um ponto de água (longitude, latitude), por regras simples de limites.
// É uma aproximação para o clique no globo, não um mapa oficial de limites marítimos.
(function (root) {
  function oceanoEm(lon, lat) {
    lon = ((lon + 540) % 360) - 180;
    if (lat > 66) return 'artico';
    if (lat < -60) return 'austral';
    if (lat > 36 && lat < 48 && lon > 46 && lon < 56) return 'caspio';
    // Índico: entre a África e a Austrália, ao sul da Ásia (o mar ao norte da Indonésia é do Pacífico)
    if (lon >= 20 && lon <= 147 && lat <= 30 && !(lon > 100 && lat > -8) && !(lon > 130 && lat > -12)) {
      if (!(lon < 32 && lat > 0)) return 'indico';
    }
    // Atlântico x Pacífico pelas Américas
    let limiteOeste;
    if (lat <= 0) limiteOeste = -68;
    else if (lat < 8) limiteOeste = -70;
    else if (lat < 20) limiteOeste = -79 - (lat - 8);
    else if (lat < 31) limiteOeste = -100;
    else limiteOeste = -100;
    const limiteLeste = lat > 30 ? 46 : 20;
    if (lon > limiteOeste && lon < limiteLeste) return 'atlantico';
    return 'pacifico';
  }
  /**
   * Regiões de cada oceano para pintar no globo, montadas com as mesmas regras do clique, numa grade de
   * `passo` graus: { regioes: { id: coordenadas de MultiPolygon }, limites: coordenadas de MultiLineString }.
   * As regiões passam por baixo da terra (quem desenha pinta a terra por cima).
   */
  function regioes(passo = 2) {
    const LAT = 89.5; // evita os polos exatos, onde o anel degenera
    const id = (lon, lat) => oceanoEm(lon + passo / 2, lat + passo / 2);
    const lat0 = la => Math.max(-LAT, la), lat1 = la => Math.min(LAT, la + passo);
    const out = {};
    function faixa(o, lo0, lo1, la) {
      // anel no sentido horário (o d3 entende o lado de dentro como a área menor)
      const a = lat0(la), b = lat1(la), anel = [];
      for (let lo = lo0; lo <= lo1; lo += passo) anel.push([lo, b]);
      for (let lo = lo1; lo >= lo0; lo -= passo) anel.push([lo, a]);
      anel.push(anel[0]);
      (out[o] = out[o] || []).push([anel]);
    }
    const limites = [];
    for (let la = -90; la < 90; la += passo) {
      let ini = -180, atual = id(-180, la);
      for (let lo = -180 + passo; lo <= 180; lo += passo) {
        const o = lo < 180 ? id(lo, la) : null;
        if (lo < 180 && o !== atual) limites.push([[lo, lat0(la)], [lo, lat1(la)]]);
        if (o !== atual) { faixa(atual, ini, lo, la); ini = lo; atual = o; }
        // limite com a faixa de cima
        if (la + passo < 90 && id(lo - passo, la) !== id(lo - passo, la + passo)) limites.push([[lo - passo, lat1(la)], [lo, lat1(la)]]);
      }
      if (id(180 - passo, la) !== id(-180, la)) limites.push([[180, lat0(la)], [180, lat1(la)]]);
    }
    return { regioes: out, limites };
  }

  const api = { oceanoEm, regioes };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoOceanos = api; }
})(typeof window !== 'undefined' ? window : globalThis);
