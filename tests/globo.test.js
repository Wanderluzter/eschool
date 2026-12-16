// Testes do Globo da história (escala da linha do tempo, fronteiras e dados). Rode com: node tests/globo.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const T = require('../app/js/globo/tempo.js');
const F = require('../app/js/globo/fronteiras.js');
const topojson = require('../app/vendor/topojson-client.min.js');
const N = require('../app/js/globo/nomes.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }
const lerJSON = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/historia', f), 'utf8'));

teste('a linha do tempo vai da formação da Terra até 2024', () => {
  assert.strictEqual(T.anoEm(0), T.ANO_MIN);
  assert.strictEqual(T.anoEm(1), T.ANO_MAX);
  assert.strictEqual(T.formatar(T.ANO_MIN), '4,54 bilhões de anos atrás');
});

teste('a escala é crescente e volta ao mesmo ponto', () => {
  let anterior = -Infinity;
  for (let i = 0; i <= 1000; i++) {
    const y = T.anoEm(i / 1000);
    assert.ok(y >= anterior, `ano deve crescer (posição ${i / 1000})`);
    anterior = y;
  }
  for (const y of [-4e9, -66e6, -300000, -9700, -3400, -753, 1, 1500, 1822, 2000]) {
    const p = T.posicaoDe(y);
    assert.ok(p >= 0 && p <= 1);
    assert.ok(Math.abs(T.anoEm(p) - y) <= Math.max(2, Math.abs(y) * 0.01), `ida e volta de ${y}`);
  }
});

teste('formata anos para leitura', () => {
  assert.strictEqual(T.formatar(-753), '753 a.C.');
  assert.strictEqual(T.formatar(1822), '1822');
  assert.match(T.formatar(-66000000), /milhões de anos atrás/);
  assert.strictEqual(T.arredondar(0), 1);
});

teste('passo da linha do tempo avança e recua', () => {
  for (const y of [-1e9, -50000, -500, 1900]) {
    assert.ok(T.proximo(y, 1) > y);
    assert.ok(T.proximo(y, -1) < y);
  }
});

const bruto = lerJSON('fronteiras.json');
const acervo = F.criar(bruto, topojson);

teste('fronteiras do Cliopatria decodificam e cobrem 3400 a.C. a 2024', () => {
  assert.ok(acervo.entidades.length > 10000);
  assert.strictEqual(acervo.primeiroAno, -3400);
  assert.strictEqual(acervo.ultimoAno, 2024);
  for (const e of acervo.entidades.filter((_, i) => i % 97 === 0)) {
    const f = acervo.feature(e);
    assert.ok(f.geometry && f.geometry.coordinates.length, `geometria de ${e.nome}`);
  }
});

teste('entidades ativas por ano', () => {
  assert.strictEqual(acervo.ativas(-5000).length, 0);
  assert.ok(acervo.ativas(100).some(e => e.nome === 'Roman Empire'));
  assert.ok(acervo.ativas(2000).length > 150);
  for (const e of acervo.ativas(1500)) assert.ok(e.de <= 1500 && e.ate >= 1500);
  assert.ok(acervo.historico('Roman Empire').length > 1);
});

teste('eras, panoramas e eventos são válidos', () => {
  const { eras, continentes, panoramas } = lerJSON('eras.json');
  assert.strictEqual(eras[0].de, T.ANO_MIN);
  for (let i = 1; i < eras.length; i++) assert.strictEqual(eras[i].de, eras[i - 1].ate, `eras contínuas em ${eras[i].id}`);
  for (const p of panoramas) {
    assert.ok(continentes.includes(p.continente));
    assert.ok(p.de < p.ate && p.texto.length > 40);
  }
  const { eventos } = lerJSON('eventos.json');
  assert.ok(eventos.length >= 150);
  for (const ev of eventos) {
    assert.ok(ev.a >= T.ANO_MIN && ev.a <= T.ANO_MAX, `ano de ${ev.t}`);
    assert.ok(ev.t && ev.d && ev.k, `campos de ${ev.t}`);
    if (ev.la != null) assert.ok(Math.abs(ev.la) <= 90 && Math.abs(ev.lo) <= 180, `coordenadas de ${ev.t}`);
  }
});

teste('nomes em português', () => {
  const paises = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/countries.json'), 'utf8'));
  const nomes = N.criar(paises, new Intl.DisplayNames(['pt-BR'], { type: 'region' }));
  assert.strictEqual(nomes.nome('Roman Empire'), 'Império Romano');
  assert.strictEqual(nomes.nome('(Kingdom of France)'), 'Reino da França');
  assert.strictEqual(nomes.nome('Tang Dynasty'), 'Dinastia Tang');
  assert.strictEqual(nomes.nome('Republic of Brazil'), 'Brasil');
  assert.strictEqual(nomes.nome('Xiongnu'), 'Xiongnu');
  // sem Intl, cai no dicionário ou no nome original
  assert.strictEqual(N.criar(paises, null).nome('Republic of Turkey'), 'República de Turkey');
});

console.log(`\n${ok} testes passaram`);
