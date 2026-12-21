// Testes da migração de ids salvos no navegador (Lógica e Programação dentro de TI e Computação).
// Rode com: node tests/migracao.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('../app/js/migracao.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }
const catalogo = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/catalogo.json'), 'utf8'));
const ids = new Set(catalogo.materias.flatMap(m => m.areas.flatMap(a => a.temas.map(t => t.id))));
const VELHO = 'programacao.computacao.redes_e_internet';
const NOVO = 'ti.redes_e_infraestrutura.redes_e_internet';

function memoria(inicial = {}) {
  const d = { ...inicial };
  return { getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, d };
}

teste('todo id antigo aponta para um tema que existe, e nenhum id antigo sobrou no catálogo', () => {
  for (const [velho, novo] of Object.entries(M.TEMAS)) {
    assert.ok(ids.has(novo), 'destino inexistente: ' + novo);
    assert.ok(!ids.has(velho), 'id antigo ainda no catálogo: ' + velho);
  }
  assert.ok(!catalogo.materias.some(m => m.id === 'programacao'));
  for (const [velho, novo] of Object.entries(M.MATERIAS)) assert.ok(catalogo.materias.some(m => m.id === novo), velho);
});

teste('progresso: tentativas, estado dos temas e matéria passam para os ids novos', () => {
  const progresso = {
    versao: 1,
    tentativas: [{ id: 't1', temaId: VELHO, materiaId: 'programacao', nota: 0.8, respostas: [{ q: 'q_1', score: 1 }] },
                 { id: 't2', temaId: 'fisica.mecanica.leis_de_newton', materiaId: 'fisica', nota: 0.5 }],
    temas: { [VELHO]: { caixa: 2, ultimo_teste: 10 }, 'fisica.mecanica.leis_de_newton': { caixa: 1 } },
  };
  const ls = memoria({ 'eschool.progresso.v1': JSON.stringify(progresso) });
  assert.strictEqual(M.migrarArmazenamento(ls), 1);
  const p = JSON.parse(ls.d['eschool.progresso.v1']);
  assert.strictEqual(p.tentativas[0].temaId, NOVO);
  assert.strictEqual(p.tentativas[0].materiaId, 'ti');
  assert.strictEqual(p.tentativas[1].materiaId, 'fisica');
  assert.deepStrictEqual(p.temas[NOVO], { caixa: 2, ultimo_teste: 10 });
  assert.ok(!(VELHO in p.temas));
  assert.ok(p.temas['fisica.mecanica.leis_de_newton']);
});

teste('lições geradas, banco de perguntas e desafio também migram', () => {
  const ls = memoria({
    'eschool.licoes.geradas.v1': JSON.stringify({ [VELHO]: { id: VELHO, titulo: 'Redes e internet' } }),
    'eschool.banco.gerado.v1': JSON.stringify({ [VELHO]: [{ id: 'q_9', temaId: VELHO }] }),
    'eschool.desafio.v1': JSON.stringify({ hoje: { perguntas: [{ id: 'q_9', temaId: VELHO }] } }),
  });
  assert.strictEqual(M.migrarArmazenamento(ls), 3);
  assert.strictEqual(JSON.parse(ls.d['eschool.licoes.geradas.v1'])[NOVO].id, NOVO);
  assert.strictEqual(JSON.parse(ls.d['eschool.banco.gerado.v1'])[NOVO][0].temaId, NOVO);
  assert.strictEqual(JSON.parse(ls.d['eschool.desafio.v1']).hoje.perguntas[0].temaId, NOVO);
});

teste('caderno: links e rótulos das páginas ligadas a temas antigos', () => {
  const caderno = { notas: [
    { id: 'n1', titulo: 'programacao', texto: 'anotei sobre programacao', contexto: { rota: '#/tema/' + VELHO, rotulo: '💻 Lógica e Programação › Redes e internet' } },
    { id: 'n2', titulo: 'x', texto: '', contexto: { rota: '#/enciclopedia/programacao', rotulo: '💻 Lógica e Programação' } },
  ] };
  const ls = memoria({ 'eschool.caderno.v1': JSON.stringify(caderno) });
  M.migrarArmazenamento(ls);
  const c = JSON.parse(ls.d['eschool.caderno.v1']);
  assert.strictEqual(c.notas[0].contexto.rota, '#/tema/' + NOVO);
  assert.strictEqual(c.notas[0].contexto.rotulo, '🖥️ TI e Computação › Redes e internet');
  assert.strictEqual(c.notas[1].contexto.rota, '#/enciclopedia/ti');
  // o que o aluno escreveu não muda
  assert.strictEqual(c.notas[0].titulo, 'programacao');
  assert.strictEqual(c.notas[0].texto, 'anotei sobre programacao');
});

teste('chat: agente escolhido e rotas das respostas', () => {
  const ls = memoria({
    'eschool.chat.agent': 'programacao',
    'eschool.chat.history': JSON.stringify([{ role: 'user', content: 'programacao' }, { role: 'assistant', content: 'oi', rota: { materias: ['programacao', 'matematica'] } }]),
  });
  M.migrarArmazenamento(ls);
  assert.strictEqual(ls.d['eschool.chat.agent'], 'ti');
  const h = JSON.parse(ls.d['eschool.chat.history']);
  assert.strictEqual(h[0].content, 'programacao');
  assert.deepStrictEqual(h[1].rota.materias, ['ti', 'matematica']);
});

teste('rodar de novo não muda nada, e dados sem ids antigos ficam iguais', () => {
  const ls = memoria({ 'eschool.progresso.v1': JSON.stringify({ tentativas: [{ temaId: VELHO, materiaId: 'programacao' }], temas: {} }) });
  M.migrarArmazenamento(ls);
  const depois = ls.d['eschool.progresso.v1'];
  assert.strictEqual(M.migrarArmazenamento(ls), 0);
  assert.strictEqual(ls.d['eschool.progresso.v1'], depois);
  const limpo = memoria({ 'eschool.progresso.v1': '{"tentativas":[],"temas":{"fisica.mecanica.leis_de_newton":{}}}', 'eschool.chat.agent': 'fisica' });
  assert.strictEqual(M.migrarArmazenamento(limpo), 0);
});

teste('backup antigo importado: ids novos e, se o tema novo já existe, fica o que já estava', () => {
  const dados = M.trocar({ app: 'eschool', progresso: { temas: { [VELHO]: { caixa: 1 }, [NOVO]: { caixa: 3 } } } });
  assert.deepStrictEqual(dados.progresso.temas, { [NOVO]: { caixa: 3 } });
});

teste('links antigos do app vão para o endereço novo', () => {
  assert.strictEqual(M.rotaNova('#/tema/' + VELHO), '#/tema/' + NOVO);
  assert.strictEqual(M.rotaNova('#/teste/' + VELHO), '#/teste/' + NOVO);
  assert.strictEqual(M.rotaNova('#/enciclopedia/programacao'), '#/enciclopedia/ti');
  assert.strictEqual(M.rotaNova('#/trilhas/programacao'), '#/trilhas/ti');
  assert.strictEqual(M.rotaNova('#/trilhas/programacao/' + VELHO), '#/trilhas/ti/' + NOVO);
  assert.strictEqual(M.rotaNova('#/tema/fisica.mecanica.leis_de_newton'), null);
  assert.strictEqual(M.rotaNova('#/enciclopedia/fisica'), null);
});

console.log(`\n${ok} testes da migração passaram.`);
