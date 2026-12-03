// Glossário — dicionário de conhecimento com página própria por termo (Seção 10.3 da spec).
(function () {
  function esc(s) {
    return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function areaBadgeColor(area) {
    return { 'Matemática': '#2563eb', 'História': '#b45309', 'Filosofia': '#7c3aed' }[area] || '#475569';
  }

  function renderList(container, { filterArea = 'todas', query = '' } = {}) {
    const glossario = window.Eschool.data.glossario || [];
    const areas = ['todas', ...new Set(glossario.map(t => t.area))];

    let items = glossario;
    if (filterArea !== 'todas') items = items.filter(t => t.area === filterArea);
    if (query) {
      const q = query.toLowerCase();
      items = items.filter(t => t.termo.toLowerCase().includes(q) || t.definicao_simples.toLowerCase().includes(q));
    }
    items = [...items].sort((a, b) => a.termo.localeCompare(b.termo, 'pt-BR'));

    container.innerHTML = `
      <div class="page-header">
        <h1>📖 Glossário — Dicionário de Conhecimento</h1>
        <p class="page-subtitle">Cada termo tem sua própria página, com definição expandida, exemplo e referência visual quando disponível.</p>
      </div>
      <div class="glossary-controls">
        <input id="glossary-search" type="text" placeholder="Buscar termo…" value="${esc(query)}" />
        <div class="area-filter-row" id="glossary-area-filter">
          ${areas.map(a => `<button class="chip ${a === filterArea ? 'chip-active' : ''}" data-area="${esc(a)}">${a === 'todas' ? 'Todas as áreas' : esc(a)}</button>`).join('')}
        </div>
      </div>
      <div class="glossary-grid">
        ${items.map(t => `
          <a class="glossary-card" href="#/glossario/${encodeURIComponent(t.id)}">
            <div class="glossary-card-thumb" style="background:${t.imagem ? `url('${esc(t.imagem.url)}') center/cover` : areaBadgeColor(t.area)}">
              ${!t.imagem ? `<span class="glossary-card-thumb-fallback">${esc(t.termo[0])}</span>` : ''}
            </div>
            <div class="glossary-card-body">
              <span class="area-badge" style="background:${areaBadgeColor(t.area)}22;color:${areaBadgeColor(t.area)}">${esc(t.area)}</span>
              <h3>${esc(t.termo)}</h3>
              <p>${esc(t.definicao_simples)}</p>
            </div>
          </a>
        `).join('') || '<p class="empty-state">Nenhum termo encontrado.</p>'}
      </div>
    `;

    container.querySelector('#glossary-search').addEventListener('input', (e) => {
      renderList(container, { filterArea, query: e.target.value });
    });
    container.querySelectorAll('#glossary-area-filter .chip').forEach(btn => {
      btn.addEventListener('click', () => renderList(container, { filterArea: btn.dataset.area, query }));
    });
  }

  function renderDetail(container, termoId) {
    const glossario = window.Eschool.data.glossario || [];
    const termo = glossario.find(t => t.id === termoId);
    if (!termo) {
      container.innerHTML = `<div class="page-header"><h1>Termo não encontrado</h1><a href="#/glossario">← Voltar ao glossário</a></div>`;
      return;
    }
    const relacionados = (termo.termos_relacionados || [])
      .map(id => glossario.find(t => t.id === id))
      .filter(Boolean);

    container.innerHTML = `
      <div class="term-page">
        <a class="back-link" href="#/glossario">← Voltar ao glossário</a>
        <div class="term-header">
          <span class="area-badge" style="background:${areaBadgeColor(termo.area)}22;color:${areaBadgeColor(termo.area)}">${esc(termo.area)} · nível: ${esc(termo.nivel_introducao)}</span>
          <h1>${esc(termo.termo)}</h1>
          <p class="term-simple">${esc(termo.definicao_simples)}</p>
        </div>

        ${termo.imagem ? `
          <figure class="term-image">
            <img src="${esc(termo.imagem.url)}" alt="${esc(termo.imagem.descricao)}" loading="lazy" onerror="this.parentElement.classList.add('term-image-broken')" />
            <figcaption>${esc(termo.imagem.descricao)} <span class="credito">— ${esc(termo.imagem.credito)}</span></figcaption>
          </figure>
        ` : ''}

        <section class="term-section">
          <h2>Descrição expandida</h2>
          <p>${esc(termo.definicao_expandida)}</p>
        </section>

        <section class="term-section">
          <h2>Exemplo do cotidiano</h2>
          <p>${esc(termo.exemplo_cotidiano)}</p>
        </section>

        ${relacionados.length ? `
          <section class="term-section">
            <h2>Termos relacionados</h2>
            <div class="related-terms">
              ${relacionados.map(r => `<a class="chip" href="#/glossario/${encodeURIComponent(r.id)}">${esc(r.termo)}</a>`).join('')}
            </div>
          </section>
        ` : ''}

        <div class="term-actions">
          <button class="primary-btn" id="term-ask-btn">💬 Perguntar mais sobre "${esc(termo.termo)}"</button>
        </div>
      </div>
    `;

    container.querySelector('#term-ask-btn').addEventListener('click', () => {
      const agentId = { 'Matemática': 'matematica', 'História': 'historia', 'Filosofia': 'filosofia' }[termo.area] || 'orquestrador';
      window.Eschool.chat.openChat({ agentId, context: `O usuário está na página de glossário do termo "${termo.termo}" (${termo.area}). Definição simples: ${termo.definicao_simples}` });
    });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.glossaryView = { renderList, renderDetail };
})();
