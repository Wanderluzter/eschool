// Ferramenta: Mapa Mundi navegável (Seção 10.5 da spec).
// Nota de produto (Seção 10.6): a versão 3D com filtro de época é visão de futuro, não implementada aqui.
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  let svgLoaded = false;
  let svgMarkup = '';

  async function render(container) {
    const countries = window.Eschool.data.countries || [];
    const byId = {};
    countries.forEach(c => { byId[c.id] = c; });

    container.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/ferramentas">← Voltar às ferramentas</a>
        <h1>🗺️ Mapa Mundi</h1>
        <p class="page-subtitle">Clique em um país no mapa ou busque na lista. <em>Visão de futuro (ainda não implementada): mapa em 3D com filtro de época histórica.</em></p>
      </div>
      <div class="worldmap-wrap">
        <div class="worldmap-svg-holder" id="worldmap-svg-holder">Carregando mapa…</div>
        <div class="worldmap-sidebar">
          <input id="worldmap-search" type="text" placeholder="Buscar país…" />
          <div id="worldmap-list" class="worldmap-list"></div>
        </div>
      </div>
      <div id="worldmap-detail" class="worldmap-detail hidden"></div>
    `;

    if (!svgLoaded) {
      svgMarkup = await fetch('assets/world-map.svg').then(r => r.text());
      svgLoaded = true;
    }
    const holder = container.querySelector('#worldmap-svg-holder');
    holder.innerHTML = svgMarkup;

    const svg = holder.querySelector('svg');
    svg.querySelectorAll('.country').forEach(path => {
      path.addEventListener('click', () => {
        const c = byId[path.id];
        selectCountry(container, path.id, c);
      });
    });

    renderList(container, byId, '');
    container.querySelector('#worldmap-search').addEventListener('input', (e) => {
      renderList(container, byId, e.target.value);
    });
  }

  function renderList(container, byId, query) {
    const list = container.querySelector('#worldmap-list');
    const q = query.toLowerCase();
    const items = Object.values(byId)
      .filter(c => c.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    list.innerHTML = items.map(c => `<button class="worldmap-list-item" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join('');
    list.querySelectorAll('.worldmap-list-item').forEach(btn => {
      btn.addEventListener('click', () => selectCountry(container, btn.dataset.id, byId[btn.dataset.id]));
    });
  }

  function selectCountry(container, pathId, c) {
    const holder = container.querySelector('#worldmap-svg-holder');
    holder.querySelectorAll('.country').forEach(p => p.classList.remove('country-active'));
    const path = holder.querySelector(`#${CSS.escape(pathId)}`);
    if (path) path.classList.add('country-active');

    const detail = container.querySelector('#worldmap-detail');
    detail.classList.remove('hidden');
    if (!c) {
      detail.innerHTML = `<p class="empty-state">Sem dados detalhados para esta região ainda.</p>`;
      return;
    }
    detail.innerHTML = `
      <h2>${esc(c.name)}</h2>
      <table class="element-table">
        <tr><td>Continente</td><td>${esc(c.continent) || '—'}</td></tr>
        <tr><td>Capital</td><td>${esc(c.capital) || '—'}</td></tr>
        <tr><td>Idioma(s)</td><td>${(c.languages || []).join(', ') || '—'}</td></tr>
        <tr><td>Moeda</td><td>${(c.currency || []).join(', ') || '—'}</td></tr>
      </table>
      <button class="primary-btn" id="country-ask-btn">💬 Perguntar sobre a história de ${esc(c.name)}</button>
    `;
    detail.querySelector('#country-ask-btn').addEventListener('click', () => {
      window.Eschool.chat.openChat({
        agentId: 'historia',
        context: `O usuário está explorando o país ${c.name} (${c.continent || 'continente não identificado'}, capital ${c.capital || 'desconhecida'}) no mapa mundi.`,
      });
    });
    detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.tools = window.Eschool.tools || {};
  window.Eschool.tools.worldmap = { render };
})();
