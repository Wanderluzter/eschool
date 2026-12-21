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
    const E = window.Eschool;
    const esc = E.md.esc;
    const materias = E.data.catalogo.materias;
    const prog = E.store.progresso();
    const pend = E.analise.revisoesPendentes(prog.temas);
    // "Continuar em" aponta para o último teste de um tema, não para uma pergunta solta do Desafio
    const ultima = [...prog.tentativas].reverse().find(t => !E.desafio.NOMES_MODO[t.modo]);
    const des = E.desafio.resumo();
    const ultimoCtx = ultima && E.data.contexto(ultima.temaId);
    const totalTemas = E.data.todosTemas().length;
    view.innerHTML = `
      <section class="hero">
        <h1>Eschool<svg class="hero-rabisco" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M3 8c30-5 62-6 96-3s68 4 98-2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></h1>
        <p class="hero-tagline">Sua enciclopédia de estudo: ${materias.length} matérias e ${totalTemas} temas, com lição completa, testes gerados por IA e uma análise em camadas do que você realmente sabe.</p>
        <div class="hero-actions">
          <a class="primary-btn" href="#/enciclopedia">📚 Abrir a enciclopédia</a>
          <button class="secondary-btn" id="hero-chat-btn">💬 Conversar com o tutor</button>
          <a class="secondary-btn" href="#/caderno">✍️ Abrir o caderno</a>
        </div>
        ${E.ui.temChave() ? '' : `<p class="hint">Para gerar lições e perguntas com IA, configure sua chave da OpenRouter em ⚙️.</p>`}
      </section>

      ${pend.length || ultimoCtx || des.temas ? `
      <section class="home-section">
        <h2>Para hoje</h2>
        <div class="temas-lista">
          ${des.temas ? `<a class="tema-linha" href="#/desafio${des.feitoHoje ? '' : '/diario'}"><span>🔥 ${des.feitoHoje ? 'Desafio do dia feito' : des.emAndamento ? 'Continuar o <strong>desafio do dia</strong>' : 'Fazer o <strong>desafio do dia</strong>'} <small>10 perguntas do que você já estudou</small></span><span class="tema-linha-meta">${des.feitoHoje ? `${E.ui.pct(des.nota)} · ` : ''}sequência de ${des.streak} ${des.streak === 1 ? 'dia' : 'dias'}</span></a>` : ''}
          ${pend.slice(0, 5).map(p => {
            const c = E.data.contexto(p.temaId);
            return c ? `<a class="tema-linha" href="#/teste/${encodeURIComponent(p.temaId)}"><span>🔁 Revisar <strong>${esc(c.tema.titulo)}</strong> <small>${esc(c.materia.nome)}</small></span><span class="tema-linha-meta">última nota ${E.ui.pct(p.ultima_nota)}</span></a>` : '';
          }).join('')}
          ${ultimoCtx ? `<a class="tema-linha" href="#/tema/${encodeURIComponent(ultima.temaId)}"><span>↩️ Continuar em <strong>${esc(ultimoCtx.tema.titulo)}</strong></span><span class="tema-linha-meta">último teste: ${E.ui.pct(ultima.nota)}</span></a>` : ''}
        </div>
      </section>` : ''}

      <section class="home-section">
        <h2>Matérias</h2>
        <div class="materias-grid">
          ${materias.map((m, i) => `
            <a class="materia-card" href="#/enciclopedia/${m.id}" style="border-top-color:${m.cor};--i:${i}">
              <div class="materia-icone">${m.icone}</div>
              <h2>${esc(m.nome)}</h2>
              <p>${m.areas.reduce((n, a) => n + a.temas.length, 0)} temas</p>
            </a>`).join('')}
        </div>
      </section>

      <section class="home-section">
        <h2>Como funciona</h2>
        <div class="passos">
          <div><strong>1. Estude</strong><span>Cada tema tem uma lição completa. Temas sem lição escrita podem ter a lição gerada por IA.</span></div>
          <div><strong>2. Teste</strong><span>Perguntas de múltipla escolha, várias corretas, verdadeiro ou falso, resposta curta e dissertativa, que se ajustam ao seu nível.</span></div>
          <div><strong>3. Entenda</strong><span>Nota, domínio por conceito, nível de raciocínio, confiança x acerto e revisão espaçada.</span></div>
        </div>
      </section>

      <section class="home-section">
        <h2>Ferramentas</h2>
        <div class="tools-grid">
          <a class="tool-card" href="#/ferramentas/calculadora">🧮<span>Calculadora</span></a>
          <a class="tool-card" href="#/ferramentas/mapa">🗺️<span>Mapa Mundi</span></a>
          <a class="tool-card" href="#/ferramentas/tabela-periodica">🧪<span>Tabela Periódica</span></a>
          <a class="tool-card" href="#/glossario">📖<span>Glossário</span></a>
          <a class="tool-card" href="#/caderno">✍️<span>Caderno</span></a>
          <a class="tool-card" href="#/laboratorio">🔬<span>Laboratório</span></a>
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
        <a class="tool-card" href="#/caderno">✍️<span>Caderno</span></a>
        <a class="tool-card" href="#/laboratorio/museu">🏺<span>Museu 3D</span></a>
        <a class="tool-card" href="#/laboratorio/acervo">🗂️<span>Acervo histórico</span></a>
        <a class="tool-card" href="#/laboratorio/fisica">⚛️<span>Bancada de física</span></a>
        <a class="tool-card" href="#/laboratorio/quimica">🧪<span>Bancada de química</span></a>
      </div>
      <div class="page-note">
        <p><strong>Novo:</strong> o <a href="#/globo">Globo da história</a> mostra o planeta em 3D com uma linha do tempo, da formação da Terra até hoje (Seção 10.6 da especificação).</p>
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
        <p>O <strong>Eschool</strong> é um ambiente pessoal de aprendizado e teste de conhecimento: uma enciclopédia de estudo com tutor de IA, lições por tema e testes que medem o que você sabe em várias camadas.</p>
        <h2>O que existe</h2>
        <ul>
          <li><strong>Enciclopédia</strong>: 14 matérias organizadas em áreas e temas, do básico ao avançado. Temas com lição escrita e lições geradas por IA sob demanda, salvas no navegador.</li>
          <li><strong>Testes</strong>: cinco tipos de pergunta (múltipla escolha, várias corretas, verdadeiro ou falso, resposta curta, dissertativa), geradas por IA a partir da lição ou tiradas do banco do tema. A dificuldade se ajusta a cada resposta.</li>
          <li><strong>Correção</strong>: objetivas na hora; abertas corrigidas por IA com critérios (rubrica) ou por autoavaliação guiada.</li>
          <li><strong>Análise em camadas</strong>: nota, domínio por conceito, nível de raciocínio (taxonomia de Bloom), confiança x acerto e evolução com revisão espaçada.</li>
          <li><strong>Progresso</strong> salvo neste navegador, com backup para exportar e importar.</li>
          <li><strong>Desafio</strong>: um desafio do dia com 10 perguntas sorteadas dos temas que você já estudou, que conta uma sequência de dias seguidos, e um modo infinito, com perguntas até você parar e sem sequência.</li>
          <li><strong>Trilhas</strong> como linhas do tempo: uma linha por matéria, com as áreas e os temas na ordem de estudo, e uma linha do tempo geral com as ligações entre matérias, mostrando onde um conhecimento sustenta, é aplicado ou dá contexto a outro.</li>
          <li><strong>Agentes</strong>: um especialista por matéria (14) e um Orquestrador que escolhe o especialista certo ou junta vários quando a pergunta cruza matérias.</li>
          <li><strong>Caderno</strong>: páginas pautadas para anotar a qualquer hora, pelo botão do topo, pelo atalho Alt+N ou em tela cheia. Ficam salvas neste navegador e podem ser baixadas em Markdown.</li>
          <li><strong>Modo claro e escuro</strong>, com a opção de seguir o aparelho.</li>
          <li>Glossário, calculadora, mapa mundi e tabela periódica.</li>
          <li><strong>Laboratório</strong>: um Museu 3D com objetos que mudaram a história (do machado de pedra à pilha elétrica) funcionando e explicados, obras de arte, documentos e livros históricos, um acervo com busca e linha do tempo, e bancadas interativas de física (pêndulo, lançamento, colisões, gás ideal) e de química (béquer com reagentes, indicadores, gases e precipitados).</li>
        </ul>
        <h2>Próximos passos</h2>
        <ul>
          <li>Escrever lições curadas para mais temas e ampliar os bancos de perguntas.</li>
          <li>Diagnóstico inicial por matéria (um teste que percorre vários temas).</li>
          <li>Sincronização do progresso entre dispositivos.</li>
          <li>Globo da história: fronteiras antes de 3400 a.C. (continentes em movimento) e mais eventos locais.</li>
        </ul>
        <p>A especificação do produto está em <code>spec-projeto-aprendizado-agentes.md</code>.</p>
      </div>
    `;
  }

  async function router() {
    await window.Eschool.data.ready;
    // link antigo, de um tema ou matéria que mudou de id: vai para o endereço novo
    const rotaNova = window.Eschool.migracao && window.Eschool.migracao.rotaNova(window.location.hash);
    if (rotaNova) { window.location.replace(rotaNova); return; }
    const hash = window.location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/').filter(Boolean).map(decodeURIComponent);
    // o Globo ocupa a tela toda, abaixo da barra do topo
    document.body.classList.toggle('modo-globo', parts[0] === 'globo');
    document.body.classList.toggle('modo-caderno', parts[0] === 'caderno');

    if (parts.length === 0 || parts[0] === 'inicio') {
      renderHome();
    } else if (parts[0] === 'enciclopedia' && parts.length === 1) {
      setActiveNav('enciclopedia');
      window.Eschool.enciclopedia.renderMaterias(view);
    } else if (parts[0] === 'enciclopedia' && parts.length === 2) {
      setActiveNav('enciclopedia');
      window.Eschool.enciclopedia.renderMateria(view, parts[1]);
    } else if (parts[0] === 'tema' && parts.length === 2) {
      setActiveNav('enciclopedia');
      window.Eschool.enciclopedia.renderTema(view, parts[1]);
    } else if (parts[0] === 'teste' && parts.length === 2) {
      setActiveNav('enciclopedia');
      window.Eschool.teste.render(view, parts[1]);
    } else if (parts[0] === 'progresso') {
      setActiveNav('progresso');
      window.Eschool.progressoView.render(view);
    } else if (parts[0] === 'desafio' && parts.length <= 2) {
      setActiveNav('desafio');
      window.Eschool.desafio.render(view, parts[1]);
    } else if (parts[0] === 'trilhas' && parts.length === 1) {
      setActiveNav('trilhas');
      window.Eschool.trilhasView.renderList(view);
    } else if (parts[0] === 'trilhas' && parts.length <= 3) {
      setActiveNav('trilhas');
      window.Eschool.trilhasView.renderArea(view, parts[1], parts[2]);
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
    } else if (parts[0] === 'globo') {
      setActiveNav('globo');
      renderLoading();
      window.Eschool.globo.render(view, parts[1] !== undefined ? Number(parts[1]) : undefined);
    } else if (parts[0] === 'laboratorio') {
      setActiveNav('laboratorio');
      window.Eschool.lab.render(view, parts.slice(1));
    } else if (parts[0] === 'caderno') {
      setActiveNav('caderno');
      window.Eschool.caderno.render(view);
    } else if (parts[0] === 'sobre') {
      renderSobre();
    } else {
      view.innerHTML = `<div class="page-header"><h1>Página não encontrada</h1><a href="#/inicio">← Voltar ao início</a></div>`;
    }
    window.scrollTo(0, 0);
    animarEntrada();
  }

  // a tela nova entra com um leve deslizar (desligado se o sistema pede menos movimento)
  function animarEntrada() {
    view.classList.remove('entrando');
    void view.offsetWidth;
    view.classList.add('entrando');
    clearTimeout(animarEntrada.t);
    animarEntrada.t = setTimeout(() => view.classList.remove('entrando'), 1200);
  }

  // Esc fecha o painel que estiver aberto (chat, caderno ou configurações)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const E = window.Eschool;
    if (!document.getElementById('notepad-panel').classList.contains('hidden')) E.caderno.close();
    else if (!document.getElementById('chat-panel').classList.contains('hidden')) E.chat.closeChat();
    else if (!document.getElementById('settings-panel').classList.contains('hidden')) E.settings.close();
  });

  window.Eschool = window.Eschool || {};
  window.Eschool.app = { setActiveNav };
  window.addEventListener('hashchange', router);
  document.addEventListener('DOMContentLoaded', () => {
    renderLoading();
    router();
  });
})();
