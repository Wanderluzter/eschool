// Carregamento dos dados de conteúdo (catálogo da enciclopédia, trilhas, glossário, atividades,
// mapa, tabela periódica) e acesso às lições e aos bancos de perguntas de cada tema.
window.Eschool = window.Eschool || {};
window.Eschool.data = {
  catalogo: null,
  trilhas: null,
  glossario: null,
  atividades: null,
  countries: null,
  periodicTable: null,
  indice: {}, // temaId -> { tema, materia, area, ordem }
  ready: null,
};

window.Eschool.data.ready = (async function loadAll() {
  const D = window.Eschool.data;
  const [catalogo, trilhas, glossario, atividades, countries, periodicTable] = await Promise.all([
    fetch('data/catalogo.json').then(r => r.json()),
    fetch('data/trilhas.json').then(r => r.json()),
    fetch('data/glossario.json').then(r => r.json()),
    fetch('data/atividades.json').then(r => r.json()),
    fetch('data/countries.json').then(r => r.json()),
    fetch('data/periodic-table.json').then(r => r.json()),
  ]);
  Object.assign(D, { catalogo, trilhas, glossario, atividades, countries, periodicTable });
  catalogo.materias.forEach(materia => {
    materia.areas.forEach(area => {
      area.temas.forEach((tema, ordem) => { D.indice[tema.id] = { tema, materia, area, ordem }; });
    });
  });
  return D;
})();

(function () {
  const D = window.Eschool.data;
  const cacheLicoes = {};

  D.materia = id => (D.catalogo.materias || []).find(m => m.id === id) || null;
  D.contexto = temaId => D.indice[temaId] || null;
  D.todosTemas = () => Object.values(D.indice);

  /** Lição de um tema: a curada (arquivo em data/licoes) ou a gerada por IA e salva no navegador. */
  D.licao = async function (temaId) {
    const ctx = D.indice[temaId];
    if (!ctx) return null;
    if (ctx.tema.licao) {
      if (!cacheLicoes[temaId]) {
        cacheLicoes[temaId] = fetch(`data/licoes/${encodeURIComponent(temaId)}.json`).then(r => (r.ok ? r.json() : null)).catch(() => null);
      }
      const l = await cacheLicoes[temaId];
      if (l) return l;
    }
    return window.Eschool.store.licaoGerada(temaId);
  };

  /** Banco de perguntas de um tema: as da lição curada, as antigas atividades e as já geradas por IA. */
  D.banco = async function (temaId) {
    const quiz = window.Eschool.quiz;
    const lista = [];
    const licao = await D.licao(temaId);
    (licao && licao.questoes || []).forEach(q => lista.push(quiz.normalizeQuestion(q, { temaId })));
    ((D.atividades || {})[temaId] || []).forEach(a => lista.push(quiz.fromLegacy(a, temaId)));
    window.Eschool.store.bancoGerado(temaId).forEach(q => lista.push(quiz.normalizeQuestion(q, { temaId })));
    const vistos = new Set();
    return lista.filter(q => q && !vistos.has(q.id) && vistos.add(q.id));
  };
})();
