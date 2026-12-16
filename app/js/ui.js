// Pequenos componentes visuais compartilhados pelas telas.
(function () {
  const esc = s => window.Eschool.md.esc(s);

  function pct(x) { return x == null ? '–' : `${Math.round(x * 100)}%`; }

  function corNivel(score) {
    const n = window.Eschool.analise.nivelDominio(score).id;
    return { novo: '#94a3b8', construir: '#dc2626', progresso: '#d97706', bom: '#2563eb', dominado: '#16a34a' }[n];
  }

  function barra(score, { rotulo = '', detalhe = '' } = {}) {
    const w = score == null ? 0 : Math.round(score * 100);
    return `
      <div class="barra-linha">
        <span class="barra-rotulo">${esc(rotulo)}</span>
        <span class="barra"><span class="barra-fill" style="width:${w}%;background:${corNivel(score)}"></span></span>
        <span class="barra-valor">${pct(score)}${detalhe ? ` <small>${esc(detalhe)}</small>` : ''}</span>
      </div>`;
  }

  function seloDominio(score) {
    const n = window.Eschool.analise.nivelDominio(score);
    return `<span class="selo-dominio" style="background:${corNivel(score)}1f;color:${corNivel(score)}">${esc(n.nome)}${score != null ? ` · ${pct(score)}` : ''}</span>`;
  }

  function data(ts) {
    return ts ? new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '–';
  }

  function dificuldade(n) {
    return `<span class="dificuldade" title="Dificuldade ${n} de 5">${'●'.repeat(n)}${'○'.repeat(5 - n)}</span>`;
  }

  function agenteDaMateria(materia) {
    return { matematica: 'matematica', historia: 'historia', filosofia: 'filosofia' }[materia && materia.id] || 'orquestrador';
  }

  function temChave() { return !!window.Eschool.openrouter.getApiKey(); }

  function avisoChave(texto) {
    return `<div class="aviso">${esc(texto)} <button class="link-btn" data-abrir-config>Abrir Configurações</button></div>`;
  }

  function ligarAvisos(container) {
    container.querySelectorAll('[data-abrir-config]').forEach(b => b.addEventListener('click', () => window.Eschool.settings.open()));
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.ui = { esc, pct, corNivel, barra, seloDominio, data, dificuldade, agenteDaMateria, temChave, avisoChave, ligarAvisos };
})();
