// Gera app/data/historia/fronteiras.json a partir do Cliopatria (Seshat Global History Databank),
// licença CC BY 4.0: https://github.com/Seshat-Global-History-Databank/cliopatria
//
// Uso (na raiz do repositório):
//   npm install --no-save mapshaper@0.6 d3-geo@3 topojson-client@3 world-atlas@2
//   # baixe e descompacte cliopatria.geojson.zip do repositório acima
//   node scripts/gen_historia_fronteiras.js caminho/para/cliopatria.geojson
//
// O que o script muda no dado original (exigência da licença: indicar alterações):
//   - mantém só os registros do tipo POLITY (as alianças/relações ficam de fora);
//   - simplifica os polígonos (1% dos vértices, mantendo as formas) para caber no navegador;
//   - guarda nome, anos, Wikidata e Wikipedia de cada registro e calcula um ponto central e
//     o continente atual em que esse ponto cai.
// Formato de saída: TopoJSON compacto. As linhas de fronteira ("arcs") ficam como no TopoJSON;
// a lista de arcos de cada polígono é codificada como texto (ver decodificarGeometria em
// app/js/globo/fronteiras.js).
const fs = require('fs');
const path = require('path');
const mapshaper = require('mapshaper');
const topojson = require('topojson-client');
const { geoCentroid, geoContains, geoArea } = require('d3-geo');
const world = require('world-atlas/countries-110m.json');

const entrada = process.argv[2];
if (!entrada) { console.error('Informe o caminho do cliopatria.geojson'); process.exit(1); }
const saida = path.join(__dirname, '../app/data/historia/fronteiras.json');

const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
function b36(n) { if (n === 0) return '0'; let s = ''; while (n) { s = B36[n % 36] + s; n = Math.floor(n / 36); } return s; }

function codificarAnel(arcos) {
  const t = []; let ant = 0; let j = 0;
  while (j < arcos.length) {
    const d = arcos[j] - ant;
    if (d === 1) {
      let k = j;
      while (k + 1 < arcos.length && arcos[k + 1] - arcos[k] === 1) k++;
      t.push('*' + b36(k - j + 1));
      ant = arcos[k]; j = k + 1; continue;
    }
    t.push((d < 0 ? '-' : '') + b36(Math.abs(d)));
    ant = arcos[j]; j++;
  }
  return t.join(' ');
}

function codificarGeometria(g) {
  if (g.type === 'Polygon') return 'P' + g.arcs.map(codificarAnel).join('|');
  if (g.type === 'MultiPolygon') return 'M' + g.arcs.map(p => p.map(codificarAnel).join('|')).join(';');
  return '';
}

async function main() {
  const cmd = `-i entrada.geojson -filter "Type=='POLITY'" -simplify 1% keep-shapes -filter-slivers ` +
    `-filter-fields Name,FromYear,ToYear,Wikidata,Wikipedia -o saida.json format=topojson quantization=20000`;
  const out = await mapshaper.applyCommands(cmd, { 'entrada.geojson': fs.readFileSync(entrada) });
  const topo = JSON.parse(out['saida.json']);
  const obj = Object.values(topo.objects)[0];

  // Continentes atuais (para agrupar entidades por continente na tela)
  const paises = topojson.feature(world, world.objects.countries).features;
  const continentes = {};
  JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/countries.json'), 'utf8'))
    .forEach(c => { continentes[c.id] = c.continent; });
  function continenteDe(ponto) {
    for (const p of paises) if (geoContains(p, ponto)) return continentes['c' + p.id] || null;
    return null;
  }
  function continentePorCaixa([lon, lat]) {
    if (lat < -60) return 'Antártida';
    if (lon >= -170 && lon < -30) return lat > 12 ? 'América do Norte' : 'América do Sul';
    if (lon >= 110 && lat < -10) return 'Oceania';
    if (lon >= -30 && lon < 60 && lat < 35) return lon > 35 && lat > 12 ? 'Ásia' : 'África';
    if (lon >= -30 && lon < 45 && lat >= 35) return 'Europa';
    return 'Ásia';
  }

  const textos = []; const idx = {};
  const str = s => { s = s || ''; if (!(s in idx)) { idx[s] = textos.length; textos.push(s); } return idx[s]; };
  const linhas = [];
  for (const g of obj.geometries) {
    if (!g.type) continue;
    const p = g.properties;
    const feat = topojson.feature(topo, g);
    // ponto central: centro do maior polígono (evita cair no mar em entidades com ilhas)
    let alvo = feat;
    if (feat.geometry.type === 'MultiPolygon') {
      let melhor = null, area = -1;
      for (const c of feat.geometry.coordinates) {
        const f = { type: 'Feature', geometry: { type: 'Polygon', coordinates: c } };
        const a = geoArea(f);
        if (a > area && a < 2 * Math.PI) { area = a; melhor = f; }
      }
      if (melhor) alvo = melhor;
    }
    const c = geoCentroid(alvo).map(v => Math.round(v * 100) / 100);
    const cont = continenteDe(c) || continentePorCaixa(c);
    linhas.push([str(p.Name), p.FromYear, p.ToYear, str(p.Wikidata), str(p.Wikipedia), c[0], c[1], str(cont), codificarGeometria(g)]);
  }
  const resultado = {
    fonte: 'Cliopatria (Seshat Global History Databank), CC BY 4.0, https://github.com/Seshat-Global-History-Databank/cliopatria. Simplificado e recodificado para o Eschool.',
    campos: ['nome', 'de', 'ate', 'wikidata', 'wikipedia', 'lon', 'lat', 'continente', 'geometria'],
    textos,
    transform: topo.transform,
    arcs: topo.arcs,
    entidades: linhas,
  };
  fs.writeFileSync(saida, JSON.stringify(resultado));
  console.log('ok', linhas.length, 'registros,', (fs.statSync(saida).size / 1e6).toFixed(1), 'MB');
}
main().catch(e => { console.error(e); process.exit(1); });
