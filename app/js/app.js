// Router principal do app (SPA baseada em hash, sem build step).
(function () {
  const view = document.getElementById('view');

  function renderLoading() {
    view.innerHTML = `<div class="loading">Carregando…</div>`;
  }

  function setActiveNav(routeKey) {
    document.querySelectorAll('.topnav a').forEach(a => {
      a.classList.toggle('active', a.dataset.route === routeKey);
    });
  }

  function renderHome() {
    setActiveNav('inicio');
    const trilhas = window.Eschool.data.trilhas || {};
    const glossario = window.Eschool.data.glossario || [];
    view.innerHTML = `
      <section class="hero">
        <h1>🎓 Eschool</h1>
        <p class="hero-tagline">A enciclopédia definitiva do conhecimento acadêmico — tutor multiagente, glossário vivo e ferramentas de apoio, tudo em um só lugar.</p>
        <div class="hero-actions">
          <button class="primary-btn" id="hero-chat-btn">💬 Conversar com o Orquestrador</button>
          <a class="secondary-btn" href="#/trilhas">Ver trilhas de aprendizado</a>
        </div>
      </section>

      <section class="home-section">
        <h2>Trilhas piloto</h2>
        <div class="trilhas-grid">
          ${Object.entries(trilhas).map(([area, t]) => `
            <a class="trilha-card" href="#/trilhas/${encodeURIComponent(area)}" style="border-top-color:${t.cor}">
              <h2>${t.nome}</h2>
              <p>${t.temas.length} temas</p>
              <span class="trilha-cta" style="color:${t.cor}">Ver trilha →</span>
            </a>
          `).join('')}
        </div>
      </section>

      <section class="home-section">
        <h2>Termos em destaque no glossário</h2>
        <div class="glossary-grid">
          ${glossario.slice(0, 4).map(t => `
            <a class="glossary-card" href="#/glossario/${encodeURIComponent(t.id)}">
              <div class="glossary-card-thumb" style="background:${t.imagem ? `url('${t.imagem.url}') center/cover` : '#475569'}">
                ${!t.imagem ? `<span class="glossary-card-thumb-fallback">${t.termo[0]}</span>` : ''}
              </div>
              <div class="glossary-card-body">
                <span class="area-badge">${t.area}</span>
                <h3>${t.termo}</h3>
                <p>${t.definicao_simples}</p>
              </div>
            </a>
          `).join('')}
        </div>
      </section>

      <section class="home-section">
        <h2>Ferramentas</h2>
        <div class="tools-grid">
          <a class="tool-card" href="#/ferramentas/calculadora">🧮<span>Calculadora</span></a>
          <a class="tool-card" href="#/ferramentas/mapa"> 🗺️<span>Mapa Mundi</span></a>
          <a class="tool-card" href="#/ferramentas/tabela-periodica">🧪<span>Tabela Periódica</span></a>
        </div>
      </section>
    `;
    view.querySelector('#hero-chat-btn').addEventListener('click', () => window.Eschool.chat.openChat());
  }

  function renderFerramentasHome() {
    setActiveNav('ferramentas');
    view.innerHTML = `
      <div class="page-header">
        <h1>🧰 Ferramentas</h1>
        <p class="page-subtitle">Utilitários de apoio ao estudo.</p>
      </div>
      <div class="tools-grid tools-grid-lg">
        <a class="tool-card" href="#/ferramentas/calculadora">🧮<span>Calculadora</span></a>
        <a class="tool-card" href="#/ferramentas/mapa">🗺️<span>Mapa Mundi</span></a>
        <a class="tool-card" href="#/ferramentas/tabela-periodica">🧪<span>Tabela Periódica</span></a>
      </div>
      <div class="page-note">
        <p><strong>Visão de futuro:</strong> mapa mundi renderizado em 3D com filtro de época histórica (ver documentação do projeto, Seção 10.6). Ainda não implementado neste protótipo.</p>
      </div>
    `;
  }

  function renderSobre() {
    setActiveNav('sobre');
    view.innerHTML = `
      <div class="page-header">
        <h1>ℹ️ Sobre o Eschool</h1>
      </div>
      <div class="about-content">
        <p>O <strong>Eschool</strong> é um protótipo de plataforma de aprendizado multidisciplinar orientada por agentes de IA especializados, com o objetivo final de se tornar uma <strong>enciclopédia definitiva do conhecimento acadêmico</strong>: tutor + dicionário vivo + banco de ferramentas.</p>
        <h2>O que já existe neste protótipo</h2>
        <ul>
          <li>Chat com orquestrador + agentes especialistas (Matemática, História, Filosofia), acessível em qualquer tela.</li>
          <li>Bloco de notas pessoal, salvo automaticamente no seu navegador.</li>
          <li>Glossário com página própria por termo, com referências visuais.</li>
          <li>Trilhas (grafo de pré-requisitos) das 3 áreas piloto, com atividades práticas.</li>
          <li>Ferramentas: calculadora, mapa mundi navegável e tabela periódica interativa.</li>
        </ul>
        <h2>Próximos passos</h2>
        <ul>
          <li>Expandir para as demais áreas (Física, Química, Biologia, Geografia, Sociologia, Línguas, Artes...).</li>
          <li>Diagnóstico inicial adaptativo e acompanhamento de progresso do aprendiz.</li>
          <li>Mapa mundi 3D com filtro de época histórica.</li>
        </ul>
        <p>A especificação completa do produto (visão, arquitetura de agentes, modelo de dados) está no documento <code>spec-projeto-aprendizado-agentes.md</code>, mantido no Claude Project "Eschool".</p>
      </div>
    `;
  }

  async function router() {
    await window.Eschool.data.ready;
    const hash = window.location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/').filter(Boolean).map(decodeURIComponent);

    if (parts.length === 0 || parts[0] === 'inicio') {
      renderHome();
    } else if (parts[0] === 'trilhas' && parts.length === 1) {
      setActiveNav('trilhas');
      window.Eschool.trilhasView.renderList(view);
    } else if (parts[0] === 'trilhas' && parts.length === 2) {
      setActiveNav('trilhas');
      window.Eschool.trilhasView.renderArea(view, parts[1]);
    } else if (parts[0] === 'glossario' && parts.length === 1) {
      setActiveNav('glossario');
      window.Eschool.glossaryView.renderList(view);
    } else if (parts[0] === 'glossario' && parts.length === 2) {
      setActiveNav('glossario');
      window.Eschool.glossaryView.renderDetail(view, parts[1]);
    } else if (parts[0] === 'ferramentas' && parts.length === 1) {
      renderFerramentasHome();
    } else if (parts[0] === 'ferramentas' && parts[1] === 'calculadora') {
      setActiveNav('ferramentas');
      window.Eschool.tools.calculator.render(view);
    } else if (parts[0] === 'ferramentas' && parts[1] === 'mapa') {
      setActiveNav('ferramentas');
      renderLoading();
      window.Eschool.tools.worldmap.render(view);
    } else if (parts[0] === 'ferramentas' && parts[1] === 'tabela-periodica') {
      setActiveNav('ferramentas');
      window.Eschool.tools.periodic.render(view);
    } else if (parts[0] === 'sobre') {
      renderSobre();
    } else {
      view.innerHTML = `<div class="page-header"><h1>Página não encontrada</h1><a href="#/inicio">← Voltar ao início</a></div>`;
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', router);
  document.addEventListener('DOMContentLoaded', () => {
    renderLoading();
    router();
  });
})();
