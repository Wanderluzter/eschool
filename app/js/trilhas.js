// Trilhas — grafo de pré-requisitos por área (Seção 3.3 da spec).
(function () {
  function esc(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function renderList(container) {
    const trilhas = window.Eschool.data.trilhas || {};
    container.innerHTML = `
      <div class="page-header">
        <h1>🗺️ Trilhas de Aprendizado</h1>
        <p class="page-subtitle">Cada trilha é um grafo de pré-requisitos — nada é ensinado sem mapear o que vem antes.</p>
      </div>
      <div class="trilhas-grid">
        ${Object.entries(trilhas).map(([area, trilha]) => `
          <a class="trilha-card" href="#/trilhas/${encodeURIComponent(area)}" style="border-top-color:${trilha.cor}">
            <h2>${esc(trilha.nome)}</h2>
            <p>${trilha.temas.length} temas · dos Fundamentos ao ${trilha.temas[trilha.temas.length - 1]?.nivel || 'Avançado'}</p>
            <span class="trilha-cta" style="color:${trilha.cor}">Ver trilha →</span>
          </a>
        `).join('')}
      </div>
      <div class="page-note">
        <p><strong>Próximas áreas:</strong> Física, Química, Biologia, Geografia, Sociologia, Línguas, Artes e mais — ver roadmap na página <a href="#/sobre">Sobre</a>.</p>
      </div>
    `;
  }

  const NIVEIS = ['Fundamentos', 'Básico', 'Intermediário', 'Avançado', 'Especialista/Aplicado'];

  function renderArea(container, areaKey) {
    const trilhas = window.Eschool.data.trilhas || {};
    const trilha = trilhas[areaKey];
    if (!trilha) {
      container.innerHTML = `<div class="page-header"><h1>Trilha não encontrada</h1><a href="#/trilhas">← Voltar</a></div>`;
      return;
    }
    const byId = {};
    trilha.temas.forEach(t => { byId[t.id] = t; });

    container.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/trilhas">← Voltar às trilhas</a>
        <h1 style="color:${trilha.cor}">${esc(trilha.nome)}</h1>
      </div>
      <div class="trilha-graph">
        ${NIVEIS.map(nivel => {
          const temas = trilha.temas.filter(t => t.nivel === nivel);
          if (!temas.length) return '';
          return `
            <div class="trilha-nivel-col">
              <h3 class="trilha-nivel-title">${esc(nivel)}</h3>
              ${temas.map(t => `
                <div class="tema-node" data-tema="${esc(t.id)}" style="border-left-color:${trilha.cor}">
                  <div class="tema-node-title">${esc(t.objetivos_aprendizagem[0] || t.id)}</div>
                  <div class="tema-node-meta">${(t.conceitos_chave || []).slice(0, 3).map(esc).join(' · ')}</div>
                  ${t.pre_requisitos.length ? `<div class="tema-node-prereq">pré-requisito: ${t.pre_requisitos.map(pid => esc(byId[pid]?.objetivos_aprendizagem[0] || pid)).join(', ')}</div>` : ''}
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}
      </div>
      <div id="tema-detail" class="tema-detail hidden"></div>
    `;

    container.querySelectorAll('.tema-node').forEach(node => {
      node.addEventListener('click', () => {
        container.querySelectorAll('.tema-node').forEach(n => n.classList.remove('tema-node-active'));
        node.classList.add('tema-node-active');
        renderTemaDetail(container, byId[node.dataset.tema], trilha);
      });
    });
  }

  function renderTemaDetail(container, tema, trilha) {
    const atividades = (window.Eschool.data.atividades || {})[tema.id] || [];
    const detail = container.querySelector('#tema-detail');
    detail.classList.remove('hidden');
    const agentId = { 'Matemática': 'matematica', 'História': 'historia', 'Filosofia': 'filosofia' }[tema.area] || 'orquestrador';

    detail.innerHTML = `
      <h2>${esc(tema.objetivos_aprendizagem[0])}</h2>
      <p class="tema-detail-meta"><strong>${esc(tema.area)}</strong> · ${esc(tema.subarea)} · nível ${esc(tema.nivel)} · ⏱️ ${esc(tema.tempo_estimado)}</p>

      <h3>Objetivos de aprendizagem</h3>
      <ul>${tema.objetivos_aprendizagem.map(o => `<li>${esc(o)}</li>`).join('')}</ul>

      <h3>Conceitos-chave</h3>
      <p>${tema.conceitos_chave.map(esc).join(' · ')}</p>

      ${tema.conexoes_interdisciplinares.length ? `
        <h3>Conexões interdisciplinares</h3>
        <p>${tema.conexoes_interdisciplinares.map(esc).join(' · ')}</p>
      ` : ''}

      ${atividades.length ? `
        <h3>Atividade prática</h3>
        ${atividades.map(a => `
          <div class="atividade-card">
            <span class="atividade-tipo">${esc(a.tipo)} · ${esc(a.nivel)}</span>
            <p>${esc(a.enunciado)}</p>
            ${a.opcoes ? `<ul class="atividade-opcoes">${a.opcoes.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
            <details>
              <summary>Ver resposta / explicação</summary>
              ${a.resposta ? `<p><strong>Resposta:</strong> ${esc(a.resposta)}</p>` : ''}
              <p>${esc(a.explicacao)}</p>
            </details>
          </div>
        `).join('')}
      ` : ''}

      <button class="primary-btn" id="tema-ask-btn">💬 Estudar este tema com o agente de ${esc(tema.area)}</button>
    `;

    detail.querySelector('#tema-ask-btn').addEventListener('click', () => {
      window.Eschool.chat.openChat({
        agentId,
        context: `O usuário quer estudar o tema "${tema.objetivos_aprendizagem[0]}" (${tema.area}, nível ${tema.nivel}). Pré-requisitos: ${tema.pre_requisitos.join(', ') || 'nenhum'}. Conceitos-chave: ${tema.conceitos_chave.join(', ')}.`,
      });
    });
    detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.trilhasView = { renderList, renderArea };
})();
