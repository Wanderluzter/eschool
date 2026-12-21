// Testes do Globo da história (escala da linha do tempo, fronteiras e dados). Rode com: node tests/globo.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const T = require('../app/js/globo/tempo.js');
const F = require('../app/js/globo/fronteiras.js');
const topojson = require('../app/vendor/topojson-client.min.js');
const N = require('../app/js/globo/nomes.js');
const S = require('../app/js/globo/solar.js');
const O = require('../app/js/globo/oceanos.js');
const P = require('../app/js/globo/paleo.js');
const Lg = require('../app/js/globo/ligacoes.js');

// d3-geo (UMD que procura o d3-array no escopo global): carregado num contexto próprio
const d3 = (() => {
  const vm = require('vm');
  const ctx = {};
  vm.createContext(ctx);
  for (const f of ['d3-array', 'd3-geo']) vm.runInContext(fs.readFileSync(path.join(__dirname, `../app/vendor/${f}.min.js`), 'utf8'), ctx);
  return ctx.d3;
})();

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

teste('órbitas: a Terra e os planetas ficam onde a astronomia diz', () => {
  const solar = lerJSON('sistema-solar.json');
  const corpo = id => solar.corpos.find(c => c.id === id);
  const terraJ2000 = S.posicao(corpo('terra').orbita, new Date(Date.UTC(2000, 0, 1, 12)));
  assert.ok(Math.abs(S.longitude(terraJ2000) - 100.4) < 0.5, 'longitude da Terra em J2000');
  assert.ok(Math.abs(Math.hypot(terraJ2000.x, terraJ2000.y, terraJ2000.z) - 0.9833) < 0.002, 'distância da Terra em J2000');
  // em oposição, o planeta e a Terra ficam do mesmo lado do Sol (mesma longitude heliocêntrica)
  for (const [id, data] of [['marte', Date.UTC(2020, 9, 13)], ['jupiter', Date.UTC(2023, 10, 3)]]) {
    const dt = new Date(data);
    const diff = Math.abs(S.longitude(S.posicao(corpo('terra').orbita, dt)) - S.longitude(S.posicao(corpo(id).orbita, dt)));
    assert.ok(Math.min(diff, 360 - diff) < 2, `oposição de ${id}`);
  }
  // ordem dos planetas pela distância média e órbitas fechadas
  const planetas = solar.corpos.filter(c => c.orbita);
  assert.deepStrictEqual(planetas.map(c => c.id), ['mercurio', 'venus', 'terra', 'marte', 'jupiter', 'saturno', 'urano', 'netuno']);
  for (let i = 1; i < planetas.length; i++) assert.ok(planetas[i].orbita.a[0] > planetas[i - 1].orbita.a[0]);
  const pts = S.orbitaCompleta(corpo('marte').orbita, new Date(), 90);
  const r = pts.map(p => Math.hypot(p.x, p.y, p.z));
  assert.ok(Math.min(...r) > 1.38 && Math.max(...r) < 1.67, 'Marte entre periélio e afélio');
  for (const c of solar.corpos) assert.ok(c.nome && c.dados && c.texto && c.cor, `ficha completa de ${c.id}`);
});

teste('oceanos: o clique na água cai no oceano certo', () => {
  const casos = [[-150, 0, 'pacifico'], [170, 30, 'pacifico'], [-30, 0, 'atlantico'], [-90, 25, 'atlantico'], [-40, 45, 'atlantico'],
    [70, -10, 'indico'], [38, 20, 'indico'], [0, 80, 'artico'], [100, -65, 'austral'], [51, 42, 'caspio'], [-80, -20, 'pacifico']];
  for (const [lon, lat, esperado] of casos) assert.strictEqual(O.oceanoEm(lon, lat), esperado, `${lon},${lat}`);
  const oc = lerJSON('oceanos-continentes.json');
  const ids = oc.oceanos.map(o => o.id);
  for (const [lon, lat] of [[-150, 0], [-30, 0], [70, -10], [0, 80], [100, -65], [51, 42]]) assert.ok(ids.includes(O.oceanoEm(lon, lat)));
  for (const o of oc.oceanos) assert.ok(o.nome && o.rotulo && Object.keys(o.secoes).length, `ficha de ${o.id}`);
  for (const c of [...lerJSON('eras.json').continentes, 'Antártida']) assert.ok(oc.continentes[c] && oc.continentes[c].centro, `ficha de ${c}`);
});

teste('dados dos países: população e PIB do Banco Mundial e bandeiras', () => {
  const pd = lerJSON('paises-dados.json');
  const br = pd.paises.c076;
  const valor = (serie, ano) => serie[1 + ano - serie[0]];
  assert.strictEqual(br.pop[0], 1960);
  assert.ok(valor(br.pop, 2020) > 200e6 && valor(br.pop, 2020) < 220e6, 'população do Brasil em 2020');
  assert.ok(valor(br.pib, 2020) > 1e6 && valor(br.pib, 2020) < 3e6, 'PIB do Brasil em 2020, em milhões de US$');
  assert.ok(Object.keys(pd.paises).length > 150);
  const bandeiras = path.join(__dirname, '../app/assets/bandeiras');
  assert.ok(fs.existsSync(path.join(bandeiras, 'br.svg')) && fs.existsSync(path.join(bandeiras, 'jp.svg')));
});

teste('deriva: rotações e pedaços de continente do modelo de Merdith et al. (2021)', () => {
  const dados = lerJSON('paleo-merdith2021.json');
  assert.strictEqual(dados.licenca, 'CC BY 4.0');
  assert.strictEqual(dados.maxMa, 1000);
  const pal = P.criar(dados, { geoArea: d3.geoArea, geoContains: d3.geoContains });
  // hoje (0 milhões de anos) as rotações são a identidade: tudo fica onde está
  for (let r = 0; r < dados.rotacoes.length; r++) {
    if (dados.rotacoes[r].de !== 0) continue;
    const q = pal.rotacao(r, 0);
    assert.ok(Math.abs(Math.abs(q[0]) - 1) < 1e-3, `rotação ${r} em 0 Ma`);
  }
  // terra: perto de 29% do globo hoje, e nenhum anel invertido (um anel invertido cobriria o globo todo)
  for (const ma of [0, 250, 600, 1000]) {
    let area = 0;
    for (const x of pal.pecasEm(ma)) {
      const a = d3.geoArea(x.feature);
      assert.ok(a < 2 * Math.PI, `anel invertido em ${ma} Ma`);
      area += a;
    }
    if (ma === 0) assert.ok(area / (4 * Math.PI) > 0.22 && area / (4 * Math.PI) < 0.32, 'área de terra hoje');
  }
  // quatérnio e slerp: girar e voltar devolve o mesmo ponto
  const v = P.paraVetor(-47.9, -15.8);
  const q = pal.rotacao(dados.pecas[0].r, 237);
  const ida = P.girar(q, v), volta = P.girar([q[0], -q[1], -q[2], -q[3]], ida);
  assert.ok(Math.hypot(volta[0] - v[0], volta[1] - v[1], volta[2] - v[2]) < 1e-9);
});

teste('deriva: a América do Sul encosta na África na Pangeia e se afasta hoje', () => {
  const pal = P.criar(lerJSON('paleo-merdith2021.json'), { geoArea: d3.geoArea, geoContains: d3.geoContains });
  // dois pontos de hoje: Recife (América do Sul) e Lagos (África)
  const achar = (lon, lat) => pal.noPonto([lon, lat], 0);
  const recife = achar(-34.9, -8.05), lagos = achar(3.4, 6.5);
  assert.ok(recife && lagos, 'os dois pontos ficam em terra hoje');
  const onde = (x, ma) => P.paraLonLat(P.girar(pal.rotacao(x.peca.r, ma), P.paraVetor(x.hoje[0], x.hoje[1])));
  const hoje = d3.geoDistance(onde(recife, 0), onde(lagos, 0)) * 6371;
  const pangeia = d3.geoDistance(onde(recife, 250), onde(lagos, 250)) * 6371;
  assert.ok(hoje > 3500, `hoje ficam longe (${Math.round(hoje)} km)`);
  assert.ok(pangeia < hoje - 2000, `na Pangeia ficam bem mais perto (${Math.round(pangeia)} km)`);
  // noPonto na época devolve o lugar de hoje
  const pos = onde(recife, 250);
  const volta = pal.noPonto(pos, 250);
  assert.ok(volta && d3.geoDistance(volta.hoje, [-34.9, -8.05]) * 6371 < 5, 'o clique na época volta para Recife');
  assert.ok(P.peso(0) === 0 && P.peso(10) === 1 && P.peso(4) > 0 && P.peso(4) < 1);
});

teste('deriva: eventos antigos têm placa e os recentes ficam onde estão', () => {
  const dados = lerJSON('paleo-merdith2021.json');
  const pal = P.criar(dados, { geoArea: d3.geoArea, geoContains: d3.geoContains });
  const eventos = lerJSON('eventos.json').eventos;
  const antigos = eventos.filter(e => e.la != null && e.a < -1e6);
  const comPlaca = antigos.filter(e => dados.eventos[`${e.la},${e.lo}`] != null);
  assert.ok(comPlaca.length >= antigos.length * 0.8, 'quase todo evento antigo tem placa');
  const recente = eventos.find(e => e.la != null && e.a > 0);
  assert.deepStrictEqual(pal.posicaoEvento(recente, 300), [recente.lo, recente.la]);
});

teste('oceanos: regiões para pintar cobrem o globo uma vez só, sem anel invertido', () => {
  const { regioes, limites } = O.regioes(2);
  let total = 0;
  for (const [id, coords] of Object.entries(regioes)) {
    const a = d3.geoArea({ type: 'MultiPolygon', coordinates: coords });
    assert.ok(a < 2 * Math.PI || id === 'pacifico', `área de ${id}`);
    total += a;
  }
  assert.ok(Math.abs(total / (4 * Math.PI) - 1) < 0.01, 'as regiões somam o globo');
  assert.deepStrictEqual(Object.keys(regioes).sort(), ['artico', 'atlantico', 'austral', 'caspio', 'indico', 'pacifico']);
  assert.ok(limites.length > 100);
  const oc = lerJSON('oceanos-continentes.json');
  for (const o of oc.oceanos) assert.ok(o.origem && o.origem.ano < 0 && o.origem.texto, `origem de ${o.id}`);
});

teste('deriva: um ponto de hoje anda com a sua placa e diz desde quando existe no modelo', () => {
  const pal = P.criar(lerJSON('paleo-merdith2021.json'), { geoArea: d3.geoArea, geoContains: d3.geoContains });
  const recife = [-34.9, -8.05];
  assert.strictEqual(pal.desdeQuando(recife), 1000);
  const hoje = pal.pontoDeHojeEm(recife, 0);
  assert.ok(d3.geoDistance(hoje.posicao, recife) * 6371 < 5, 'em 0 Ma fica no lugar');
  const antes = pal.pontoDeHojeEm(recife, 250);
  assert.ok(d3.geoDistance(antes.posicao, recife) * 6371 > 2000, 'na Pangeia estava longe de onde está hoje');
  assert.strictEqual(pal.pontoDeHojeEm([-30, 0], 100), null, 'no meio do Atlântico não há terra');
});

teste('ligações: dados válidos, ligados a eventos que existem, com tipos, cores e continentes conhecidos', () => {
  const bruto = lerJSON('ligacoes.json');
  const eventos = new Set(lerJSON('eventos.json').eventos.map(e => e.t));
  const continentes = new Set([...lerJSON('eras.json').continentes, 'Antártida']);
  const ids = new Set();
  assert.ok(bruto.ligacoes.length >= 30);
  assert.ok(bruto.ligacoes.filter(l => (l.g || []).includes('cultural')).length >= 10, 'Cultural e científico tem pelo menos 10 trajetos');
  for (const [k, ti] of Object.entries(bruto.tipos)) assert.match(ti.cor, /^#[0-9a-f]{6}$/i, `cor de ${k}`);
  for (const l of bruto.ligacoes) {
    assert.ok(l.id && !ids.has(l.id), `id único: ${l.id}`); ids.add(l.id);
    assert.ok(bruto.tipos[l.k], `tipo de ${l.id}`);
    assert.ok(l.t && l.d && l.d.length > 60, `texto de ${l.id}`);
    assert.ok(Number.isInteger(l.de) && Number.isInteger(l.ate) && l.de <= l.ate && l.ate <= T.ANO_MAX, `datas de ${l.id}`);
    assert.ok(l.c.length && l.c.every(c => continentes.has(c)), `continentes de ${l.id}`);
    for (const t of l.ev || []) assert.ok(eventos.has(t), `evento "${t}" de ${l.id} existe`);
    assert.ok(l.g && l.g.length && l.g.every(g => bruto.grupos[g]), `categorias de ${l.id}`);
    assert.ok(l.trechos.length && l.trechos.every(tr => tr.length >= 2), `trechos de ${l.id}`);
    for (const tr of l.trechos) for (const p of tr) {
      assert.ok(Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90, `coordenada de ${l.id}`);
      assert.ok(p.length === 2 || (p.length === 3 && typeof p[2] === 'string'), `ponto de ${l.id}`);
    }
    if (l.foco) assert.ok(Math.abs(l.foco[0]) <= 180 && Math.abs(l.foco[1]) <= 90);
    // padrões do clima (correntes e ventos) só nos últimos 2 milhões de anos: antes disso o globo mostra a deriva
    if (bruto.tipos[l.k].padrao) assert.ok(l.de >= -2000000, `${l.id} não entra no tempo da deriva`);
    else assert.ok(l.i, `ícone de ${l.id}`);
  }
});

teste('ligações: trajetos amostrados pelo globo, ponto a uma fração do caminho e o que vale em cada ano', () => {
  const L = Lg.criar(lerJSON('ligacoes.json'), { geoDistance: d3.geoDistance, geoInterpolate: d3.geoInterpolate });
  const colombo = L.porId('colombo');
  const am = colombo.amostras[0];
  assert.ok(d3.geoDistance(L.pontoEm(am, 0), [-6.9, 37.2]) < 1e-9, 'começo do trecho');
  const fim = L.pontoEm(am, 1);
  assert.ok(d3.geoDistance(fim, [-72.2, 19.7]) < 1e-6, 'fim do trecho');
  // pontos seguidos ficam a no máximo o passo de amostragem
  for (const l of L.lista) for (const a of l.amostras) for (let i = 1; i < a.pontos.length; i++)
    assert.ok(d3.geoDistance(a.pontos[i - 1], a.pontos[i]) <= (Lg.PASSO_GRAUS + 0.01) * Math.PI / 180, `passo de ${l.id}`);
  // meio do caminho: a meia distância do começo e do fim
  const meio = L.pontoEm(am, 0.5);
  const atePara = p => { let d = 0; for (let i = 1; i < am.pontos.length; i++) d += d3.geoDistance(am.pontos[i - 1], am.pontos[i]); return d; };
  assert.ok(atePara() > 0 && Math.abs(am.total - atePara()) < 1e-9);
  assert.ok(d3.geoDistance(meio, am.pontos[0]) > 0.3 && d3.geoDistance(meio, fim) > 0.3);
  // Magalhães e Elcano cruzam a linha de data pelo caminho curto: a viagem real teve perto de 70 mil km
  const km = l => l.amostras.reduce((s, a) => s + a.total, 0) * 6371;
  const mag = km(L.porId('magalhaes'));
  assert.ok(mag > 45000 && mag < 75000, `volta ao mundo com ${Math.round(mag)} km`);
  assert.ok(km(L.porId('dia-d')) < 300, 'o Canal da Mancha é curto');
  // no ano 1500: Cabral acontece, a Rota da Seda aparece por perto e o Katrina não aparece
  const em1500 = L.noAno(1500, T.janela(1500));
  const pega = id => em1500.find(x => x.lig.id === id);
  assert.ok(pega('cabral').ativa, 'Cabral acontece em 1500');
  assert.ok(pega('seda') && !pega('seda').ativa, 'a Rota da Seda (até 1453) aparece perto, mais apagada');
  assert.ok(!pega('katrina') && !em1500.some(x => x.lig.padrao), 'correntes só quando pedidas');
  assert.ok(em1500[0].ativa, 'as que acontecem no ano vêm primeiro');
  const comPadroes = L.noAno(1500, T.janela(1500), { padroes: true, historicas: false });
  assert.ok(comPadroes.length && comPadroes.every(x => x.lig.padrao));
  const soOceania = L.noAno(1500, T.janela(1500), { continente: 'Oceania' });
  assert.ok(soOceania.every(x => x.lig.c.includes('Oceania')));
  // filtro por categoria: só as que estão em pelo menos uma categoria ligada
  assert.deepStrictEqual(Object.keys(L.grupos), ['geopolitico', 'economico', 'migracoes', 'exploracoes', 'saude', 'ambiental', 'cultural']);
  const so = L.noAno(1347, T.janela(1347), { grupos: ['saude'] });
  assert.ok(so.length && so.every(x => x.lig.g.includes('saude')) && so.some(x => x.lig.id === 'peste'));
  const doisGrupos = L.noAno(1500, T.janela(1500), { grupos: ['economico'] });
  assert.ok(doisGrupos.some(x => x.lig.id === 'trafico-atlantico') && !doisGrupos.some(x => x.lig.id === 'cabral'));
  assert.strictEqual(L.noAno(1500, T.janela(1500), { grupos: [] }).length, 0, 'sem categoria ligada, nada aparece');
  for (const id of Object.keys(L.grupos)) assert.ok(L.lista.some(l => l.g.includes(id)), `categoria ${id} tem ligações`);
  // evento ligado ao trajeto
  assert.deepStrictEqual(L.porEvento('Peste Negra').map(l => l.id), ['peste']);
  assert.ok(colombo.paradas.some(p => p.nome === 'Canárias'));
});

console.log(`\n${ok} testes passaram`);
