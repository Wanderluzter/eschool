// Testes do motor de perguntas e da análise. Rode com: node tests/motor.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../app/js/quiz/engine.js');
const A = require('../app/js/analise.js');
const M = require('../app/js/markdown.js');
const I = require('../app/js/ia.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }

const dir = path.join(__dirname, '../app/data/licoes');
const questoes = [];
teste('todas as perguntas das lições são válidas', () => {
  for (const f of fs.readdirSync(dir)) {
    const l = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.strictEqual(l.id + '.json', f, 'id da lição deve bater com o nome do arquivo');
    for (const q of l.questoes) {
      const n = E.normalizeQuestion(q, { temaId: l.id, embaralhar: true });
      assert.ok(n, `pergunta inválida em ${f}: ${q.enunciado}`);
      questoes.push(n);
    }
  }
  assert.ok(questoes.length >= 50);
});

teste('lições do catálogo existem', () => {
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/catalogo.json'), 'utf8'));
  const ids = new Set();
  for (const m of cat.materias) for (const a of m.areas) for (const t of a.temas) {
    assert.ok(!ids.has(t.id), 'id repetido: ' + t.id); ids.add(t.id);
    if (t.licao) assert.ok(fs.existsSync(path.join(dir, t.id + '.json')), 'lição ausente: ' + t.id);
  }
});

teste('embaralhar mantém o gabarito', () => {
  const raw = { tipo: 'multipla_escolha', enunciado: 'x', opcoes: ['a', 'b', 'c', 'd'], correta: 2, explicacao: 'e' };
  for (let i = 0; i < 20; i++) {
    const q = E.normalizeQuestion(raw, { embaralhar: true });
    assert.strictEqual(q.opcoes[q.correta], 'c');
  }
});

teste('correção local', () => {
  const vf = E.normalizeQuestion({ tipo: 'verdadeiro_falso', enunciado: 'x', resposta: 'falso', explicacao: 'e' });
  assert.strictEqual(E.gradeLocal(vf, false).score, 1);
  const mr = E.normalizeQuestion({ tipo: 'multipla_resposta', enunciado: 'x', opcoes: ['a', 'b', 'c', 'd'], corretas: [0, 2], explicacao: 'e' }, { embaralhar: false });
  assert.strictEqual(E.gradeLocal(mr, [0, 2]).score, 1);
  assert.ok(E.gradeLocal(mr, [0, 1]).score < 0.5);
  const rc = E.normalizeQuestion({ tipo: 'resposta_curta', enunciado: 'x', resposta_esperada: 'Revolução Francesa', explicacao: 'e' });
  assert.strictEqual(E.gradeLocal(rc, 'revolucao francesa').score, 1);
  assert.strictEqual(E.gradeLocal(rc, 'outra coisa').status, 'pendente');
});

teste('rubrica ponderada', () => {
  const r = [{ criterio: 'a', peso: 2 }, { criterio: 'b', peso: 1 }];
  assert.strictEqual(E.scoreRubrica(r, [4, 4]), 1);
  assert.strictEqual(E.scoreRubrica(r, [0, 0]), 0);
  assert.strictEqual(E.scoreRubrica(r, [4, 0]), 0.67);
});

teste('seleção adaptativa não repete e respeita o total', () => {
  const pool = questoes.slice(0, 13); const feitas = []; let alvo = 2;
  for (let i = 0; i < 8; i++) {
    const q = E.proximaPergunta(pool, feitas, { alvo, modo: 'completo' });
    assert.ok(q && !feitas.includes(q)); feitas.push(q); alvo = E.ajustarAlvo(alvo, i % 2);
  }
});

teste('calibração separa erro convicto de lacuna', () => {
  const q = questoes[0];
  const an = A.analisarTentativa([
    { questao: q, score: 1, confianca: 3 }, { questao: q, score: 1, confianca: 1 },
    { questao: q, score: 0, confianca: 3 }, { questao: q, score: 0.6, confianca: 3 }, { questao: q, score: 0, confianca: 1 },
  ]);
  assert.deepStrictEqual(an.calibracao.contagem, { dominio: 1, fragil: 1, lacuna: 2, equivoco: 1 });
});

teste('revisão espaçada', () => {
  const agora = Date.UTC(2026, 0, 1);
  let e = A.agendarRevisao(null, 0.9, agora); assert.strictEqual(e.caixa, 1);
  e = A.agendarRevisao(e, 0.9, agora); assert.strictEqual(e.caixa, 2);
  assert.strictEqual(e.proxima_revisao - agora, 3 * A.DIA);
  e = A.agendarRevisao(e, 0.3, agora); assert.strictEqual(e.caixa, 1);
  assert.strictEqual(A.revisoesPendentes({ t: e }, agora + 2 * A.DIA).length, 1);
});

teste('markdown escapa HTML', () => {
  assert.ok(!M.render('<script>alert(1)</script>').includes('<script>'));
});

teste('extrai JSON da resposta da IA', () => {
  assert.deepStrictEqual(I.extrairJSON('texto ```json\n{"a":1}\n``` fim'), { a: 1 });
  assert.deepStrictEqual(I.extrairJSON('antes {"b":[1,2]} depois'), { b: [1, 2] });
});

teste('atividades antigas: resposta em número é o texto da alternativa', () => {
  const q = E.fromLegacy({ tipo: 'multipla_escolha', nivel: 'Básico', enunciado: 'Qual é natural?', opcoes: ['-3', '2.5', '7', '1/2'], resposta: '7', explicacao: 'e' }, 't');
  assert.ok(q, 'a pergunta não pode ser descartada');
  assert.strictEqual(E.gabaritoTexto(q), '7');
  const r = E.fromLegacy({ tipo: 'multipla_escolha', enunciado: 'x', opcoes: ['a', 'b', 'c'], resposta: 'b' }, 't');
  assert.strictEqual(E.gabaritoTexto(r), 'b');
});

teste('todas as atividades antigas de múltipla escolha são aproveitadas', () => {
  const ativ = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/atividades.json'), 'utf8'));
  for (const [temaId, lista] of Object.entries(ativ)) for (const a of lista) {
    if (a.tipo !== 'multipla_escolha') continue;
    const q = E.fromLegacy(a, temaId);
    assert.ok(q && q.tipo === 'multipla_escolha', `descartada em ${temaId}: ${a.enunciado}`);
    assert.strictEqual(E.gabaritoTexto(q), a.resposta, `gabarito errado em ${temaId}`);
  }
});

console.log(`\n${ok} testes passaram`);
