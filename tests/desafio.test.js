// Testes das regras do Desafio (sem navegador). Rode com: node tests/desafio.test.js
const assert = require('assert');
const D = require('../app/js/desafio-core.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }

// gerador previsível, para os sorteios darem sempre o mesmo resultado
function rndFixo(seed = 1) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const q = (id, tipo = 'multipla_escolha') => ({ id, tipo, enunciado: id });

teste('dias: formato local e deslocamento entre meses e anos', () => {
  assert.strictEqual(D.diaLocal(new Date(2026, 11, 21, 23, 59).getTime()), '2026-12-21');
  assert.strictEqual(D.deslocarDia('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(D.deslocarDia('2026-03-01', -1), '2026-02-28');
  assert.strictEqual(D.deslocarDia('2024-03-01', -1), '2024-02-29');
});

teste('temas estudados: lição lida, tema testado ou com tentativa', () => {
  const ids = D.temasEstudados({
    temas: { a: { licao_lida: 1 }, b: { ultimo_teste: 2 }, c: {} },
    tentativas: [{ temaId: 'd' }, { temaId: 'a' }],
  });
  assert.deepStrictEqual(ids.sort(), ['a', 'b', 'd']);
  assert.deepStrictEqual(D.temasEstudados(null), []);
});

teste('sorteio: só tipos objetivos, sem repetir e com o tema marcado', () => {
  const bancos = { t1: [q('a'), q('b', 'dissertativa'), q('c', 'verdadeiro_falso')], t2: [q('d', 'resposta_curta'), q('a')] };
  const s = D.montarSorteio(bancos, 10, { rnd: rndFixo() });
  assert.deepStrictEqual(s.map(x => x.id).sort(), ['a', 'c']);
  assert.ok(s.every(x => x.temaId === 't1'));
});

teste('sorteio reveza os temas', () => {
  const grande = Array.from({ length: 30 }, (_, i) => q('g' + i));
  const bancos = { grande, p1: [q('p1a'), q('p1b')], p2: [q('p2a')] };
  const s = D.montarSorteio(bancos, 10, { rnd: rndFixo(7) });
  assert.strictEqual(s.length, 10);
  // nas três primeiras rodadas cabem todas as perguntas dos temas pequenos
  ['p1a', 'p1b', 'p2a'].forEach(id => assert.ok(s.some(x => x.id === id), id));
  assert.strictEqual(new Set(s.map(x => x.id)).size, 10);
});

teste('sorteio deixa as perguntas a evitar para o fim', () => {
  const bancos = { t: [q('a'), q('b'), q('c'), q('d')] };
  const s = D.montarSorteio(bancos, 3, { rnd: rndFixo(3), evitar: new Set(['a', 'b']) });
  assert.deepStrictEqual(s.slice(0, 2).map(x => x.id).sort(), ['c', 'd']);
  assert.ok(['a', 'b'].includes(s[2].id));
});

teste('sorteio infinito usa tudo', () => {
  const bancos = { t1: [q('a'), q('b')], t2: [q('c')] };
  assert.strictEqual(D.montarSorteio(bancos, Infinity).length, 3);
  assert.deepStrictEqual(D.montarSorteio({}, 10), []);
});

teste('sequência: conta dias seguidos, zera ao pular e guarda o recorde', () => {
  let s = D.registrarDia(null, '2026-12-20');
  assert.deepStrictEqual(s, { atual: 1, melhor: 1, ultimoDia: '2026-12-20' });
  s = D.registrarDia(s, '2026-12-21');
  s = D.registrarDia(s, '2026-12-21'); // o mesmo dia não conta duas vezes
  assert.strictEqual(s.atual, 2);
  s = D.registrarDia(s, '2026-12-22');
  assert.strictEqual(s.melhor, 3);
  s = D.registrarDia(s, '2026-12-25');
  assert.deepStrictEqual(s, { atual: 1, melhor: 3, ultimoDia: '2026-12-25' });
  assert.strictEqual(D.registrarDia(s, '2026-12-24').ultimoDia, '2026-12-25', 'dia anterior não volta a sequência');
});

teste('sequência vigente: viva até o fim do dia seguinte', () => {
  const s = { atual: 4, melhor: 6, ultimoDia: '2026-12-20' };
  assert.strictEqual(D.streakAtual(s, '2026-12-20'), 4);
  assert.strictEqual(D.streakAtual(s, '2026-12-21'), 4);
  assert.strictEqual(D.streakAtual(s, '2026-12-22'), 0);
  assert.strictEqual(D.streakAtual(null, '2026-12-22'), 0);
});

teste('dias recentes marcam o que foi feito', () => {
  const dias = D.diasRecentes([{ dia: '2026-12-20', nota: 0.8 }], '2026-12-21', 3);
  assert.deepStrictEqual(dias.map(d => d.dia), ['2026-12-19', '2026-12-20', '2026-12-21']);
  assert.deepStrictEqual(dias.map(d => d.feito), [false, true, false]);
  assert.ok(dias[2].hoje);
});

teste('respostas viram uma tentativa por tema', () => {
  const rs = [
    { temaId: 'a', qid: '1', score: 1 }, { temaId: 'b', qid: '2', score: 0 }, { temaId: 'a', qid: '3', score: 0 },
  ];
  const ts = D.agruparEmTentativas(rs, { modo: 'desafio', agora: 1000, materiaDe: id => 'm_' + id });
  assert.strictEqual(ts.length, 2);
  const a = ts.find(t => t.temaId === 'a');
  assert.strictEqual(a.nota, 0.5);
  assert.strictEqual(a.materiaId, 'm_a');
  assert.strictEqual(a.modo, 'desafio');
  assert.strictEqual(a.respostas.length, 2);
  assert.ok(!('temaId' in a.respostas[0]));
  assert.notStrictEqual(ts[0].id, ts[1].id);
});

teste('estado inválido vira estado vazio', () => {
  for (const ruim of [null, 42, 'x', { streak: 'x', diario: { dia: 3 }, historico: 'n' }]) {
    const e = D.normalizarEstado(ruim);
    assert.deepStrictEqual(e.streak, { atual: 0, melhor: 0, ultimoDia: null });
    assert.strictEqual(e.diario, null);
    assert.deepStrictEqual(e.historico, []);
  }
});

teste('backup: fica a sequência mais recente e os maiores recordes', () => {
  const local = { streak: { atual: 2, melhor: 2, ultimoDia: '2026-12-21' }, historico: [{ dia: '2026-12-21', nota: 1 }], infinito: { melhorSequencia: 3 } };
  const backup = { streak: { atual: 1, melhor: 9, ultimoDia: '2026-12-10' }, historico: [{ dia: '2026-12-10', nota: 0.5 }], infinito: { melhorSequencia: 12 } };
  const m = D.mesclarEstado(local, backup);
  assert.deepStrictEqual(m.streak, { atual: 2, melhor: 9, ultimoDia: '2026-12-21' });
  assert.deepStrictEqual(m.historico.map(h => h.dia), ['2026-12-10', '2026-12-21']);
  assert.strictEqual(m.infinito.melhorSequencia, 12);
});

console.log(`\n${ok} testes do desafio passaram.`);
