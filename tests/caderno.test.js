// Testes das regras do caderno (sem navegador). Rode com: node tests/caderno.test.js
const assert = require('assert');
const C = require('../app/js/caderno-core.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }

teste('estado inválido vira caderno vazio', () => {
  for (const ruim of [null, undefined, 42, 'x', {}, { notas: 'não' }]) {
    const e = C.normalizar(ruim);
    assert.deepStrictEqual(e.notas, []);
    assert.strictEqual(e.aberta, null);
  }
});

teste('normalizar descarta páginas sem id e corrige campos', () => {
  const e = C.normalizar({ notas: [{ id: 'a', titulo: 3, texto: 'oi', criada: 10 }, { titulo: 'sem id' }, null], aberta: 'zzz' });
  assert.strictEqual(e.notas.length, 1);
  assert.strictEqual(e.notas[0].titulo, '');
  assert.strictEqual(e.notas[0].editada, 10);
  assert.strictEqual(e.aberta, null, 'página aberta que não existe é esquecida');
});

teste('título vem do campo ou da primeira linha do texto', () => {
  assert.strictEqual(C.tituloExibido({ titulo: '  Revisão  ', texto: 'x' }), 'Revisão');
  assert.strictEqual(C.tituloExibido({ titulo: '', texto: '\n\n## Leis de **Newton**\nresto' }), 'Leis de Newton');
  assert.strictEqual(C.tituloExibido({ titulo: '', texto: '   ' }), C.SEM_TITULO);
  assert.ok(C.tituloExibido({ titulo: 'a'.repeat(200), texto: '' }).length <= 70);
});

teste('resumo pula a linha que virou título', () => {
  assert.strictEqual(C.resumo({ titulo: '', texto: 'Título\n- item um\n- item dois' }), 'item um item dois');
  assert.strictEqual(C.resumo({ titulo: 'T', texto: 'Primeira\nsegunda' }), 'Primeira segunda');
  assert.ok(C.resumo({ titulo: 'T', texto: 'palavra '.repeat(100) }, 50).endsWith('…'));
});

teste('contagem de palavras', () => {
  assert.strictEqual(C.contarPalavras(''), 0);
  assert.strictEqual(C.contarPalavras('  um   dois\ntrês '), 3);
});

teste('ordenar: fixadas primeiro, depois as mais recentes', () => {
  const n = [
    { id: 'a', fixada: false, editada: 3 },
    { id: 'b', fixada: true, editada: 1 },
    { id: 'c', fixada: false, editada: 9 },
  ];
  assert.deepStrictEqual(C.ordenar(n).map(x => x.id), ['b', 'c', 'a']);
  assert.deepStrictEqual(n.map(x => x.id), ['a', 'b', 'c'], 'não muda a lista original');
});

teste('busca ignora acentos e maiúsculas, e exige todas as palavras', () => {
  const n = [
    { id: '1', titulo: 'Equações', texto: 'segundo grau', contexto: null },
    { id: '2', titulo: 'Física', texto: 'leis de Newton', contexto: { rota: '#/tema/x', rotulo: '⚛️ Física › Dinâmica' } },
  ];
  assert.deepStrictEqual(C.buscar(n, 'equacoes').map(x => x.id), ['1']);
  assert.deepStrictEqual(C.buscar(n, 'DINAMICA newton').map(x => x.id), ['2']);
  assert.deepStrictEqual(C.buscar(n, 'newton grau').map(x => x.id), []);
  assert.strictEqual(C.buscar(n, '   ').length, 2);
});

teste('migra o texto do bloco de notas antigo só na primeira vez', () => {
  const e = C.migrar(null, 'minhas notas antigas', 1000);
  assert.strictEqual(e.notas.length, 1);
  assert.strictEqual(e.notas[0].texto, 'minhas notas antigas');
  assert.strictEqual(e.aberta, e.notas[0].id);
  assert.strictEqual(C.migrar(null, '   ').notas.length, 0, 'bloco vazio não vira página');
  const ja = C.migrar({ notas: [] }, 'texto antigo');
  assert.strictEqual(ja.notas.length, 0, 'caderno já existente não recebe o texto de novo');
});

teste('mesclar backup fica com a versão editada por último', () => {
  const locais = [{ id: 'a', titulo: 'local', texto: '', editada: 5, criada: 1 }, { id: 'b', titulo: 'só local', texto: '', editada: 1, criada: 1 }];
  const importadas = [{ id: 'a', titulo: 'backup', texto: '', editada: 9, criada: 1 }, { id: 'c', titulo: 'nova', texto: '', editada: 2, criada: 2 }];
  const r = C.mesclar(locais, importadas);
  assert.strictEqual(r.length, 3);
  assert.strictEqual(r.find(n => n.id === 'a').titulo, 'backup');
  const antigo = C.mesclar(locais, [{ id: 'a', titulo: 'velho', texto: '', editada: 2, criada: 1 }]);
  assert.strictEqual(antigo.find(n => n.id === 'a').titulo, 'local');
});

teste('anexar escreve em "Anotações rápidas"', () => {
  let r = C.anexar(C.estadoVazio(), 'primeira', 1);
  assert.strictEqual(r.estado.notas.length, 1);
  r = C.anexar(r.estado, 'segunda', 2);
  assert.strictEqual(r.estado.notas.length, 1);
  assert.strictEqual(r.nota.texto, 'primeira\n\nsegunda');
  assert.strictEqual(r.nota.editada, 2);
});

teste('quando: textos relativos de data', () => {
  const agora = new Date(2026, 11, 21, 15, 0).getTime();
  assert.strictEqual(C.quando(agora - 10 * 1000, agora), 'agora há pouco');
  assert.strictEqual(C.quando(agora - 12 * 60000, agora), 'há 12 min');
  assert.ok(C.quando(new Date(2026, 11, 21, 9, 5).getTime(), agora).startsWith('hoje'));
  assert.ok(C.quando(new Date(2026, 11, 20, 9, 5).getTime(), agora).startsWith('ontem'));
});

teste('exporta Markdown e nome de arquivo seguro', () => {
  const nota = C.criarNota({ titulo: 'Revolução Francesa: causas', texto: 'Crise fiscal\n- impostos', contexto: { rota: '#/tema/h', rotulo: '🏛️ História › Revoluções' } }, 1000);
  const md = C.paraMarkdown(nota);
  assert.ok(md.startsWith('# Revolução Francesa: causas'));
  assert.ok(md.includes('> 🏛️ História › Revoluções'));
  assert.ok(md.includes('- impostos'));
  assert.strictEqual(C.nomeArquivo(nota), 'revolucao-francesa-causas.md');
  assert.strictEqual(C.nomeArquivo({ titulo: '', texto: '' }), 'pagina-sem-titulo.md');
  const tudo = C.todasParaMarkdown([nota, C.criarNota({ titulo: 'Outra' }, 2000)]);
  assert.ok(tudo.indexOf('# Outra') < tudo.indexOf('# Revolução'), 'mais recente primeiro');
});

teste('contexto sem rota é ignorado', () => {
  assert.strictEqual(C.criarNota({ contexto: { rotulo: 'x' } }).contexto, null);
});

console.log(`\n${ok} testes passaram.`);
