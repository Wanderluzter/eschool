// Confere o conteúdo de cada matéria e escreve um relatório em Markdown do que já existe e do que falta.
// Uso: node scripts/conferir_conteudo.js [docs/conferencia-conteudo.md]
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '../app/data');
const ler = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const catalogo = ler('catalogo.json');
const conexoes = ler('conexoes.json');
const agentes = ler('agentes.json').agentes;
const textos = ler('textos-materias.json').materias;
const glossario = ler('glossario.json');
const atividades = ler('atividades.json');
const trilhasAntigas = ler('trilhas.json');
const licoes = new Set(fs.readdirSync(path.join(dir, 'licoes')).map(f => f.replace(/\.json$/, '')));
const ids = new Set(catalogo.materias.flatMap(m => m.areas.flatMap(a => a.temas.map(t => t.id))));
const mat = id => id.split('.')[0];

const linhas = [];
const L = s => linhas.push(s);
const total = ids.size;
const comLicao = [...ids].filter(id => licoes.has(id)).length;
let perguntas = 0;
licoes.forEach(id => { perguntas += (JSON.parse(fs.readFileSync(path.join(dir, 'licoes', id + '.json'), 'utf8')).questoes || []).length; });

L('# Conferência do conteúdo do Eschool');
L('');
L(`Gerado por \`node scripts/conferir_conteudo.js\`. ${catalogo.materias.length} matérias, ${total} temas.`);
L('');
L('## Resumo');
L('');
L('| Item | Situação |');
L('|---|---|');
L(`| Texto de apresentação das matérias | ${catalogo.materias.filter(m => textos[m.id]).length} de ${catalogo.materias.length} |`);
L(`| Texto de cada área | ${catalogo.materias.reduce((n, m) => n + m.areas.filter(a => textos[m.id] && textos[m.id].areas[a.id]).length, 0)} de ${catalogo.materias.reduce((n, m) => n + m.areas.length, 0)} |`);
L(`| Agente especialista por matéria | ${catalogo.materias.filter(m => agentes[m.id]).length} de ${catalogo.materias.length} |`);
L(`| Lições escritas e revisadas | ${comLicao} de ${total} temas (os outros usam lição gerada por IA sob demanda) |`);
L(`| Perguntas no banco das lições escritas | ${perguntas} |`);
L(`| Temas com atividade pronta | ${Object.keys(atividades).filter(id => ids.has(id)).length} de ${total} |`);
L(`| Verbetes no glossário | ${glossario.length}, em ${new Set(glossario.map(g => g.area)).size} matérias |`);
L(`| Ligações entre temas (linhas do tempo) | ${conexoes.ligacoes.length}, das quais ${conexoes.ligacoes.filter(l => mat(l.de) !== mat(l.para)).length} entre matérias |`);
L('');
L('## Por matéria');
L('');
L('| Matéria | Temas | Texto | Áreas com texto | Agente | Lições escritas | Atividades | Glossário | Ligações com outras matérias |');
L('|---|---|---|---|---|---|---|---|---|');
for (const m of catalogo.materias) {
  const temas = m.areas.flatMap(a => a.temas);
  const t = textos[m.id];
  const lig = conexoes.ligacoes.filter(l => (mat(l.de) === m.id) !== (mat(l.para) === m.id));
  L(`| ${m.icone} ${m.nome} | ${temas.length} | ${t ? 'sim' : '**falta**'} | ${m.areas.filter(a => t && t.areas[a.id]).length}/${m.areas.length} | ${agentes[m.id] ? 'sim' : '**falta**'} | ${temas.filter(x => licoes.has(x.id)).length}/${temas.length} | ${temas.filter(x => (atividades[x.id] || []).length).length} | ${glossario.filter(g => g.area === m.nome).length} | ${lig.length} (chegam ${lig.filter(l => mat(l.para) === m.id).length}, saem ${lig.filter(l => mat(l.de) === m.id).length}) |`);
}
L('');
L('## O que falta');
L('');
const semLicao = catalogo.materias.map(m => ({ m, faltam: m.areas.flatMap(a => a.temas).filter(t => !licoes.has(t.id)) }));
L(`1. **Lições escritas para ${total - comLicao} temas.** Só ${comLicao} temas têm lição escrita e revisada, com banco de perguntas. Nos demais, a lição é gerada pela IA quando você abre o tema (precisa da chave da OpenRouter) e fica salva só no navegador.`);
L(`2. **Glossário em ${catalogo.materias.length - new Set(glossario.map(g => g.area)).size} matérias.** Hoje só há verbetes de ${[...new Set(glossario.map(g => g.area))].join(', ')}.`);
L(`3. **Atividades prontas em ${catalogo.materias.length - new Set(Object.keys(atividades).map(mat)).size} matérias.** Só ${[...new Set(Object.keys(atividades).map(mat))].map(id => catalogo.materias.find(m => m.id === id).nome).join(', ')} têm atividades fixas; nas outras, as perguntas vêm da IA.`);
const antigas = Object.values(trilhasAntigas).flatMap(t => t.temas).flatMap(t => t.conexoes_interdisciplinares || []).filter(id => !ids.has(id));
if (antigas.length) L(`4. **Ligações antigas sem tema.** O arquivo antigo \`trilhas.json\` cita ${new Set(antigas).size} tema(s) que não existem no catálogo (${[...new Set(antigas)].join(', ')}). As linhas do tempo novas usam \`conexoes.json\` e ignoram essas referências.`);
L('');
L('### Temas sem lição escrita, por matéria');
L('');
semLicao.forEach(({ m, faltam }) => {
  if (!faltam.length) return;
  L(`- **${m.nome}** (${faltam.length}): ${faltam.map(t => t.titulo).join('; ')}`);
});
L('');
const saida = process.argv[2];
if (saida) { fs.writeFileSync(saida, linhas.join('\n')); console.log('Relatório escrito em', saida); }
else console.log(linhas.join('\n'));
