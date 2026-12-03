// Carregamento dos dados de conteúdo (trilhas, glossário, atividades, mapa, tabela periódica).
window.Eschool = window.Eschool || {};
window.Eschool.data = {
  trilhas: null,
  glossario: null,
  atividades: null,
  countries: null,
  periodicTable: null,
  ready: null,
};

window.Eschool.data.ready = (async function loadAll() {
  const [trilhas, glossario, atividades, countries, periodicTable] = await Promise.all([
    fetch('data/trilhas.json').then(r => r.json()),
    fetch('data/glossario.json').then(r => r.json()),
    fetch('data/atividades.json').then(r => r.json()),
    fetch('data/countries.json').then(r => r.json()),
    fetch('data/periodic-table.json').then(r => r.json()),
  ]);
  window.Eschool.data.trilhas = trilhas;
  window.Eschool.data.glossario = glossario;
  window.Eschool.data.atividades = atividades;
  window.Eschool.data.countries = countries;
  window.Eschool.data.periodicTable = periodicTable;
  return window.Eschool.data;
})();
