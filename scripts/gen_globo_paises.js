// Gera app/data/historia/paises-dados.json (população e PIB por ano, 1960 em diante) e copia as bandeiras.
// Fontes: Banco Mundial (CC BY 4.0), via github.com/datasets/population e github.com/datasets/gdp;
// bandeiras do pacote flag-icons (MIT).
// Uso:
//   npm install --no-save i18n-iso-countries flag-icons
//   node scripts/gen_globo_paises.js caminho/population.csv caminho/gdp.csv
const fs = require('fs');
const path = require('path');
const iso = require('i18n-iso-countries');

const [popCsv, gdpCsv] = process.argv.slice(2);
if (!popCsv || !gdpCsv) { console.error('Uso: node scripts/gen_globo_paises.js population.csv gdp.csv'); process.exit(1); }

const raiz = path.join(__dirname, '..');
const paises = JSON.parse(fs.readFileSync(path.join(raiz, 'app/data/countries.json'), 'utf8'));

function lerSerie(arquivo) {
  const porPais = {};
  const linhas = fs.readFileSync(arquivo, 'utf8').trim().split('\n').slice(1);
  for (const linha of linhas) {
    const partes = linha.split(',');
    const valor = Number(partes.pop()), ano = Number(partes.pop()), codigo = partes.pop();
    if (!Number.isFinite(valor) || !Number.isFinite(ano)) continue;
    (porPais[codigo] = porPais[codigo] || {})[ano] = valor;
  }
  return porPais;
}
// série compacta: [primeiro ano, valores...] (null onde falta)
function compactar(serie, arredondar) {
  if (!serie) return null;
  const anos = Object.keys(serie).map(Number).sort((a, b) => a - b);
  const de = anos[0], ate = anos[anos.length - 1];
  const valores = [];
  for (let a = de; a <= ate; a++) valores.push(serie[a] == null ? null : arredondar(serie[a]));
  return [de, ...valores];
}

const pop = lerSerie(popCsv);
const pib = lerSerie(gdpCsv);
const saida = {};
let semDados = 0;
const dirBandeiras = path.join(raiz, 'app/assets/bandeiras');
fs.mkdirSync(dirBandeiras, { recursive: true });
const origemBandeiras = path.dirname(require.resolve('flag-icons/package.json')) + '/flags/4x3';
for (const p of paises) {
  const iso3 = p.iso2 && iso.alpha2ToAlpha3(p.iso2);
  const item = {};
  if (iso3 && pop[iso3]) item.pop = compactar(pop[iso3], Math.round);
  if (iso3 && pib[iso3]) item.pib = compactar(pib[iso3], v => Math.round(v / 1e6)); // milhões de US$ correntes
  if (p.iso2) {
    const svg = path.join(origemBandeiras, p.iso2.toLowerCase() + '.svg');
    if (fs.existsSync(svg)) { fs.copyFileSync(svg, path.join(dirBandeiras, p.iso2.toLowerCase() + '.svg')); item.bandeira = 1; }
  }
  if (!item.pop) semDados++;
  saida[p.id] = item;
}
const destino = path.join(raiz, 'app/data/historia/paises-dados.json');
fs.writeFileSync(destino, JSON.stringify({
  fonte: 'População e PIB (US$ correntes, em milhões): Banco Mundial, CC BY 4.0, via github.com/datasets/population e github.com/datasets/gdp',
  paises: saida,
}));
console.log(`${paises.length} países, ${semDados} sem população; ${(fs.statSync(destino).size / 1024).toFixed(0)} KB`);
