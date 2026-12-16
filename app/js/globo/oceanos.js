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
  const api = { oceanoEm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoOceanos = api; }
})(typeof window !== 'undefined' ? window : globalThis);
