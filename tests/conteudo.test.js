// Testes do conteúdo das matérias, das ligações das linhas do tempo e do roteamento dos agentes.
// Rode com: node tests/conteudo.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const O = require('../app/js/orquestrador.js');
const AG = require('../app/js/agents.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('ok -', nome); }
const ler = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data', f), 'utf8'));
const catalogo = ler('catalogo.json');
const conexoes = ler('conexoes.json');
const agentes = ler('agentes.json');
const textos = ler('textos-materias.json');
const indice = {};
catalogo.materias.forEach(m => m.areas.forEach(a => a.temas.forEach((tema, ordem) => { indice[tema.id] = { tema, materia: m, area: a, ordem }; })));
const D = { catalogo, conexoes, agentes, textosMaterias: textos.materias, indice };

teste('toda ligação liga dois temas que existem, sem repetição', () => {
  const vistos = new Set();
  for (const l of conexoes.ligacoes) {
    assert.ok(indice[l.de], 'tema de origem inexistente: ' + l.de);
    assert.ok(indice[l.para], 'tema de destino inexistente: ' + l.para);
    assert.notStrictEqual(l.de, l.para);
    assert.ok(conexoes.tipos[l.tipo], 'tipo desconhecido: ' + l.tipo);
    assert.ok(l.porque && l.porque.length > 15, 'ligação sem explicação: ' + l.de + ' → ' + l.para);
    const k = l.de + '>' + l.para;
    assert.ok(!vistos.has(k), 'ligação repetida: ' + k); vistos.add(k);
  }
});

teste('toda matéria tem ligações com outras matérias', () => {
  const mat = id => id.split('.')[0];
  for (const m of catalogo.materias) {
    const n = conexoes.ligacoes.filter(l => (mat(l.de) === m.id) !== (mat(l.para) === m.id)).length;
    assert.ok(n >= 2, `${m.nome} tem só ${n} ligação(ões) com outras matérias`);
  }
});

teste('toda matéria tem agente com persona, metodologia e regras', () => {
  for (const m of catalogo.materias) {
    const a = agentes.agentes[m.id];
    assert.ok(a, 'sem agente: ' + m.id);
    for (const campo of ['descricao', 'persona', 'metodologia']) assert.ok(a[campo] && a[campo].length > 20, `${m.id}.${campo}`);
    assert.ok(a.regras.length >= 2 && a.nunca.length >= 1 && a.palavras_chave.length >= 8, m.id);
    for (const outro of Object.keys(a.chama)) assert.ok(agentes.agentes[outro], `${m.id} chama agente inexistente ${outro}`);
  }
});

teste('toda matéria e toda área têm texto de apresentação', () => {
  for (const m of catalogo.materias) {
    const t = textos.materias[m.id];
    assert.ok(t, 'sem texto: ' + m.id);
    for (const campo of ['resumo', 'apresentacao', 'por_que', 'como_estudar']) assert.ok(t[campo] && t[campo].length > 40, `${m.id}.${campo}`);
    for (const a of m.areas) assert.ok(t.areas[a.id], 'área sem texto: ' + a.id);
    assert.ok(t.referencias.length >= 2, 'poucas referências: ' + m.id);
  }
});

teste('o prompt de cada especialista traz persona, mapa da matéria e pontes', () => {
  AG.registrar(D);
  assert.strictEqual(AG.ESPECIALISTAS.length, catalogo.materias.length);
  for (const id of AG.ESPECIALISTAS) {
    const p = AG.especialistaPrompt(id, { progresso: 'teste', trechos: 'trecho' });
    const m = catalogo.materias.find(x => x.id === id);
    assert.ok(p.includes(agentes.agentes[id].persona), id);
    assert.ok(p.includes(m.areas[0].temas[0].titulo), id + ': mapa da matéria');
    assert.ok(p.includes('Pontes com outras matérias'), id + ': pontes');
    assert.ok(p.includes('Regras gerais'), id);
  }
  assert.ok(AG.orquestradorPrompt().includes('quimica: Química'));
});

teste('o roteamento local manda cada pergunta para a matéria certa', () => {
  const casos = [
    ['Como resolver uma equação do 2º grau com Bhaskara?', 'matematica'],
    ['Qual a diferença entre velocidade e aceleração no MRUV?', 'fisica'],
    ['Como balancear a reação de combustão do metano?', 'quimica'],
    ['O que acontece na meiose?', 'biologia'],
    ['Quais foram as causas da Revolução Francesa?', 'historia'],
    ['Por que o clima do Cerrado tem estação seca?', 'geografia'],
    ['O que é o imperativo categórico de Kant?', 'filosofia'],
    ['O que Durkheim chamou de fato social?', 'sociologia'],
    ['Quando usar crase antes de palavra feminina?', 'portugues'],
    ['Como usar o present perfect em inglês?', 'linguas'],
    ['Quais as características do cubismo de Picasso?', 'artes'],
    ['Vale mais a pena Tesouro Selic ou CDB?', 'financas'],
    ['Como funciona a busca binária em Python?', 'programacao'],
    ['Como fazer uma boa proposta de intervenção na redação do ENEM?', 'redacao'],
    ['Qual a diferença entre criptografia simétrica e assimétrica?', 'ti'],
    ['Como o sistema operacional faz o escalonamento de processos?', 'ti'],
    ['Para que serve um contêiner Docker na nuvem?', 'ti'],
  ];
  for (const [pergunta, esperado] of casos) {
    const r = O.escolherLocal(O.pontuarLocal(pergunta, D));
    assert.strictEqual(r[0], esperado, `"${pergunta}" foi para ${r.join(', ') || 'nenhuma'}`);
  }
});

teste('pergunta que cruza matérias chama mais de um especialista', () => {
  const r = O.escolherLocal(O.pontuarLocal('Como os juros compostos usam a função exponencial e o logaritmo?', D));
  assert.ok(r.includes('financas') && r.includes('matematica'), r.join(', '));
  assert.ok(r.length <= 3);
});

teste('pergunta sem assunto não é roteada', () => {
  assert.deepStrictEqual(O.escolherLocal(O.pontuarLocal('oi, tudo bem?', D)), []);
});

console.log(`\n${ok} testes passaram.`);
