// Laboratório (#/laboratorio): a entrada do Museu 3D e das bancadas de física e química,
// e o que as telas do laboratório têm em comum (canvas nítido, cores do tema, laço de animação).
(function () {
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const reduzirMovimento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /** Cores do tema atual, lidas das variáveis CSS (mudam com o modo claro e escuro). */
  function cores() {
    const s = getComputedStyle(document.documentElement);
    const v = (n, p) => (s.getPropertyValue(n) || '').trim() || p;
    return {
      texto: v('--text', '#1f2330'), texto2: v('--text-muted', '#6c707d'), borda: v('--border', '#e5e0d5'),
      bordaForte: v('--border-strong', '#d2cbbd'), fundo: v('--surface', '#fffefb'), fundo2: v('--surface-3', '#f0ede5'),
      acento: v('--accent', '#3b5bdb'), pauta: v('--ruled', '#dbe3f2'), ambar: v('--amber-fg', '#b45309'),
      ok: v('--ok-fg', '#1d6a34'), erro: v('--err-strong', '#b42318'), violeta: v('--violet-fg', '#5b3aa6'),
      escuro: document.documentElement.dataset.tema === 'escuro',
    };
  }

  /**
   * Liga um canvas a um laço de animação. desenhar(ctx, largura, altura, cores) pinta a cena;
   * passo(dt) anda a simulação. O laço para sozinho quando a tela sai da página.
   */
  function simulacao(canvas, { passo, desenhar, aoRedimensionar }) {
    const ctx = canvas.getContext('2d');
    let rodando = false, quadro = null, ultimo = 0, vivo = true, w = 0, h = 0, paleta = cores();
    function ajustar() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (aoRedimensionar) aoRedimensionar(w, h);
      pintar();
    }
    function pintar() { if (vivo) desenhar(ctx, w, h, paleta); }
    function laco(agora) {
      quadro = null;
      if (!vivo) return;
      if (!document.body.contains(canvas)) { parar(); return; }
      const dt = ultimo ? Math.min(0.05, (agora - ultimo) / 1000) : 0;
      ultimo = agora;
      if (rodando && dt > 0) { const continua = passo(dt); if (continua === false) rodando = false; }
      pintar();
      if (rodando) quadro = requestAnimationFrame(laco);
    }
    function tocar() { if (!vivo) return; rodando = true; ultimo = 0; if (quadro == null) quadro = requestAnimationFrame(laco); }
    function pausar() { rodando = false; }
    const aoTema = () => { paleta = cores(); pintar(); };
    const observador = window.ResizeObserver ? new ResizeObserver(ajustar) : null;
    function parar() {
      vivo = false; rodando = false;
      if (quadro != null) cancelAnimationFrame(quadro);
      if (observador) observador.disconnect(); else window.removeEventListener('resize', ajustar);
      window.removeEventListener('eschool:tema', aoTema);
      window.removeEventListener('hashchange', aoTrocarRota);
    }
    // ao trocar de tela, o canvas sai da página: desliga tudo, mesmo com a simulação parada
    function aoTrocarRota() { setTimeout(() => { if (!document.body.contains(canvas)) parar(); }, 0); }
    window.addEventListener('hashchange', aoTrocarRota);
    if (observador) observador.observe(canvas); else window.addEventListener('resize', ajustar);
    window.addEventListener('eschool:tema', aoTema);
    ajustar();
    return { tocar, pausar, pintar, parar, get rodando() { return rodando; }, get largura() { return w; }, get altura() { return h; } };
  }

  /** Número no jeito brasileiro (vírgula decimal). */
  function num(v, casas = 1) {
    if (v == null || !isFinite(v)) return '–';
    return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }

  function chipsTemas(ids) {
    return ids.map(id => {
      const c = window.Eschool.data.contexto(id);
      return c ? `<a class="chip lab-chip-tema" href="#/tema/${encodeURIComponent(id)}">${esc(c.tema.titulo)} <small>${esc(c.materia.nome)}</small></a>` : '';
    }).join('');
  }

  /** Um controle deslizante com o valor ao lado. */
  function deslizante({ id, rotulo, min, max, passo, valor, unidade = '', casas = 1 }) {
    return `<label class="lab-controle" for="${id}"><span class="lab-controle-rotulo">${esc(rotulo)}</span>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${passo}" value="${valor}" />
      <output for="${id}" data-casas="${casas}" data-unidade="${esc(unidade)}">${num(valor, casas)}${unidade ? ' ' + esc(unidade) : ''}</output></label>`;
  }
  /** Liga os deslizantes de um painel: chama aoMudar(id, valor) e atualiza o número ao lado. */
  function ligarDeslizantes(raiz, aoMudar) {
    raiz.querySelectorAll('.lab-controle input[type=range]').forEach(inp => {
      const out = raiz.querySelector(`output[for="${inp.id}"]`);
      const atualizar = () => {
        const v = Number(inp.value);
        if (out) out.textContent = `${num(v, Number(out.dataset.casas))}${out.dataset.unidade ? ' ' + out.dataset.unidade : ''}`;
        aoMudar(inp.id, v);
      };
      inp.addEventListener('input', atualizar);
    });
  }

  function renderInicio(view) {
    const D = window.Eschool.museuDados;
    const F = window.Eschool.labFisica;
    view.innerHTML = `
      <div class="page-header">
        <h1>🔬 Laboratório</h1>
        <p class="page-subtitle">Veja na prática o que as matérias ensinam: objetos que mudaram a história em 3D, funcionando, e bancadas de física e química para mexer e testar.</p>
      </div>
      <div class="lab-portas">
        <a class="lab-porta" href="#/laboratorio/museu">
          <span class="lab-porta-icone" aria-hidden="true">🏺</span>
          <h2>Museu 3D</h2>
          <p>${D.OBJETOS.length} peças em 3D: objetos e máquinas funcionando, obras de arte, documentos e livros que marcaram a história, cada um com a explicação.</p>
          <span class="lab-porta-lista">${D.TIPOS.map(t => `${t.icone} ${esc(t.nome)} (${D.emOrdem(t.id).length})`).join(' · ')}</span>
        </a>
        <a class="lab-porta" href="#/laboratorio/acervo">
          <span class="lab-porta-icone" aria-hidden="true">🗂️</span>
          <h2>Acervo histórico</h2>
          <p>Todas as peças do museu numa linha do tempo, com busca por nome, autor ou assunto e filtros por tipo, época e matéria.</p>
          <span class="lab-porta-lista">Da Pré-história à Idade Contemporânea</span>
        </a>
        <a class="lab-porta" href="#/laboratorio/fisica">
          <span class="lab-porta-icone" aria-hidden="true">⚛️</span>
          <h2>Bancada de física</h2>
          <p>Mude os valores e veja o que acontece: a física ao vivo, com as medidas e a fórmula lado a lado.</p>
          <span class="lab-porta-lista">${F.EXPERIMENTOS.map(e => esc(e.nome)).join(' · ')}</span>
        </a>
        <a class="lab-porta" href="#/laboratorio/quimica">
          <span class="lab-porta-icone" aria-hidden="true">🧪</span>
          <h2>Bancada de química</h2>
          <p>Misture reagentes num béquer e acompanhe bolhas, cor, pH, temperatura e a equação de cada reação.</p>
          <span class="lab-porta-lista">Ácidos e bases · Indicadores · Gases · Precipitados · Metais</span>
        </a>
      </div>
      <div class="page-note lab-nota">
        <p>As bancadas são simulações simplificadas para entender a ideia. Os números seguem as fórmulas das lições, mas o mundo real tem atrito, resistência do ar e reações que este modelo deixa de fora.</p>
      </div>
    `;
  }

  function render(view, partes) {
    const [secao, item] = partes;
    if (!secao) renderInicio(view);
    else if (secao === 'museu') window.Eschool.museu.render(view, item);
    else if (secao === 'acervo') window.Eschool.museu.renderAcervo(view);
    else if (secao === 'fisica') window.Eschool.labFisica.render(view, item);
    else if (secao === 'quimica') window.Eschool.labQuimica.render(view);
    else view.innerHTML = `<div class="page-header"><h1>Página não encontrada</h1><a href="#/laboratorio">← Voltar ao laboratório</a></div>`;
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.lab = { render, simulacao, cores, num, esc, chipsTemas, deslizante, ligarDeslizantes, reduzirMovimento };
})();
