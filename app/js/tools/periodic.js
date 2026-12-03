// Ferramenta: Tabela Periódica interativa (Seção 10.5 da spec).
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  const CATEGORY_COLORS = {
    'Nonmetal': '#22c55e',
    'Noble Gas': '#a855f7',
    'Alkali Metal': '#f97316',
    'Alkaline Earth Metal': '#eab308',
    'Metalloid': '#14b8a6',
    'Halogen': '#06b6d4',
    'Metal': '#94a3b8',
    'Transition Metal': '#3b82f6',
    'Post-Transition Metal': '#64748b',
    'Lanthanide': '#ec4899',
    'Actinide': '#f43f5e',
    'Unknown': '#cbd5e1',
  };

  function colorFor(groupBlock) {
    for (const key of Object.keys(CATEGORY_COLORS)) {
      if (groupBlock && groupBlock.includes(key)) return CATEGORY_COLORS[key];
    }
    return CATEGORY_COLORS.Unknown;
  }

  function render(container) {
    const elements = window.Eschool.data.periodicTable || [];

    container.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/ferramentas">← Voltar às ferramentas</a>
        <h1>🧪 Tabela Periódica</h1>
        <p class="page-subtitle">Clique em um elemento para ver seus dados.</p>
      </div>
      <div class="periodic-wrap">
        <div class="periodic-grid" id="periodic-grid"></div>
        <div class="periodic-detail" id="periodic-detail">
          <p class="empty-state">Selecione um elemento para ver detalhes.</p>
        </div>
      </div>
    `;

    const grid = container.querySelector('#periodic-grid');
    elements.forEach(el => {
      if (!el.row || !el.col) return;
      const cell = document.createElement('button');
      cell.className = 'element-cell';
      cell.style.gridRow = el.row;
      cell.style.gridColumn = el.col;
      cell.style.background = colorFor(el.groupBlock);
      cell.innerHTML = `<span class="element-num">${el.atomicNumber}</span><span class="element-symbol">${esc(el.symbol)}</span>`;
      cell.title = el.name;
      cell.addEventListener('click', () => showDetail(container, el));
      grid.appendChild(cell);
    });
  }

  function showDetail(container, el) {
    container.querySelectorAll('.element-cell').forEach(c => c.classList.remove('element-cell-active'));
    const detail = container.querySelector('#periodic-detail');
    detail.innerHTML = `
      <div class="element-detail-card" style="border-top-color:${colorFor(el.groupBlock)}">
        <div class="element-detail-symbol" style="background:${colorFor(el.groupBlock)}">${esc(el.symbol)}</div>
        <h2>${esc(el.name)} <span class="element-detail-num">#${el.atomicNumber}</span></h2>
        <table class="element-table">
          <tr><td>Massa atômica</td><td>${el.atomicMass ?? '—'}</td></tr>
          <tr><td>Categoria</td><td>${esc(el.groupBlock) || '—'}</td></tr>
          <tr><td>Configuração eletrônica</td><td>${esc(el.electronConfiguration) || '—'}</td></tr>
          <tr><td>Estado padrão</td><td>${esc(el.standardState) || '—'}</td></tr>
          <tr><td>Ponto de fusão</td><td>${el.meltingPoint != null ? el.meltingPoint + ' K' : '—'}</td></tr>
          <tr><td>Ponto de ebulição</td><td>${el.boilingPoint != null ? el.boilingPoint + ' K' : '—'}</td></tr>
          <tr><td>Eletronegatividade</td><td>${el.electronegativity ?? '—'}</td></tr>
          <tr><td>Estados de oxidação</td><td>${esc(el.oxidationStates) || '—'}</td></tr>
          <tr><td>Ano de descoberta</td><td>${esc(el.yearDiscovered) || '—'}</td></tr>
        </table>
        <button class="primary-btn" id="element-ask-btn">💬 Perguntar sobre ${esc(el.name)}</button>
      </div>
    `;
    detail.querySelector('#element-ask-btn').addEventListener('click', () => {
      window.Eschool.chat.openChat({
        agentId: 'orquestrador',
        context: `O usuário está olhando o elemento químico ${el.name} (símbolo ${el.symbol}, número atômico ${el.atomicNumber}) na tabela periódica interativa.`,
      });
    });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.tools = window.Eschool.tools || {};
  window.Eschool.tools.periodic = { render };
})();
