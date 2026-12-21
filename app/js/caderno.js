// Caderno de anotações: páginas pautadas, salvas neste navegador (localStorage).
// Abre a qualquer momento pelo botão do topo (ou Alt+N) num painel lateral, e em tela cheia em #/caderno.
// Substitui o antigo bloco de notas; o texto dele vira a primeira página na primeira abertura.
(function () {
  const LS = 'eschool.caderno.v1';
  const LS_ANTIGO = 'eschool.notepad.content';
  const C = window.Eschool.cadernoCore;
  const esc = s => window.Eschool.md.esc(s);

  let estado = C.estadoVazio();
  let timerGravar = null;
  const ouvintes = new Set(); // telas que mostram a lista e precisam se redesenhar

  // ---------- ícones (traço fino, herdam a cor do texto) ----------
  const ICO = {
    pin: '<svg class="svg-ico" viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M9 3h6l-1 6 4 4H6l4-4z"/></svg>',
    baixar: '<svg class="svg-ico" viewBox="0 0 24 24"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>',
    lixo: '<svg class="svg-ico" viewBox="0 0 24 24"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>',
    voltar: '<svg class="svg-ico" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
    mais: '<svg class="svg-ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    caderno: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="8" width="38" height="48" rx="5"/><path d="M22 8v48"/><path d="M8 18h10M8 30h10M8 42h10"/><path d="M30 22h14M30 30h14M30 38h9"/></svg>',
  };

  // ---------- armazenamento ----------
  function carregar() {
    const raw = localStorage.getItem(LS);
    let dados = null;
    if (raw !== null) { try { dados = JSON.parse(raw); } catch (e) { dados = {}; } }
    estado = C.migrar(dados, raw === null ? localStorage.getItem(LS_ANTIGO) : '');
    if (raw === null && estado.notas.length) gravarAgora();
  }
  function gravarAgora() {
    clearTimeout(timerGravar); timerGravar = null;
    try { localStorage.setItem(LS, JSON.stringify(estado)); return true; }
    catch (e) { alert('Não consegui salvar o caderno no navegador (o armazenamento local pode estar cheio). Baixe suas páginas em .md para não perder nada.'); return false; }
  }
  function agendarGravacao(aoGravar) {
    clearTimeout(timerGravar);
    timerGravar = setTimeout(() => { if (gravarAgora() && aoGravar) aoGravar(); }, 450);
  }
  let timerAviso = null;
  function avisarMudanca() {
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => ouvintes.forEach(fn => fn()), 220);
  }

  function nota(id) { return estado.notas.find(n => n.id === id) || null; }
  function vazia(n) { return n && !n.titulo.trim() && !n.texto.trim(); }

  /** Páginas criadas e deixadas em branco somem ao sair delas. */
  function descartarSeVazia(id) {
    const n = nota(id);
    if (vazia(n)) { estado.notas = estado.notas.filter(x => x.id !== id); if (estado.aberta === id) estado.aberta = null; gravarAgora(); }
  }

  function novaNota(contexto) {
    if (estado.aberta) descartarSeVazia(estado.aberta);
    const n = C.criarNota({ contexto });
    estado.notas.push(n);
    estado.aberta = n.id;
    gravarAgora();
    return n;
  }

  // ---------- de onde o usuário está escrevendo ----------
  function contextoAtual() {
    const E = window.Eschool;
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    try {
      if ((parts[0] === 'tema' || parts[0] === 'teste') && parts[1]) {
        const c = E.data.contexto(parts[1]);
        if (c) return { rota: '#/tema/' + encodeURIComponent(parts[1]), rotulo: `${c.materia.icone} ${c.materia.nome} › ${c.tema.titulo}` };
      }
      if ((parts[0] === 'enciclopedia' || parts[0] === 'trilhas') && parts[1]) {
        const m = E.data.catalogo.materias.find(x => x.id === parts[1]);
        if (m) return { rota: '#/enciclopedia/' + encodeURIComponent(m.id), rotulo: `${m.icone} ${m.nome}` };
      }
    } catch (e) { /* dados ainda carregando */ }
    return null;
  }

  // ---------- pequenos utilitários de tela ----------
  function baixar(nome, texto) {
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  let toastAtual = null;
  function toast(texto, acao) {
    if (toastAtual) toastAtual.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = `<span>${esc(texto)}</span>${acao ? `<button type="button">${esc(acao.rotulo)}</button>` : ''}`;
    if (acao) t.querySelector('button').addEventListener('click', () => { acao.fn(); fechar(); });
    document.body.appendChild(t);
    toastAtual = t;
    const timer = setTimeout(fechar, 6000);
    function fechar() { clearTimeout(timer); t.classList.add('saindo'); setTimeout(() => t.remove(), 220); if (toastAtual === t) toastAtual = null; }
  }

  function apagar(id, depois) {
    const i = estado.notas.findIndex(n => n.id === id);
    if (i < 0) return;
    const [removida] = estado.notas.splice(i, 1);
    if (estado.aberta === id) estado.aberta = null;
    gravarAgora();
    avisarMudanca();
    if (depois) depois();
    if (vazia(removida)) return;
    toast(`Página "${C.tituloExibido(removida)}" apagada.`, {
      rotulo: 'Desfazer',
      fn: () => { estado.notas.push(removida); estado.aberta = removida.id; gravarAgora(); ouvintes.forEach(fn => fn({ reabrir: removida.id })); },
    });
  }

  // ---------- lista de páginas ----------
  function htmlItem(n, ativa, i) {
    const res = C.resumo(n, 110);
    return `
      <button type="button" class="nota-item ${ativa ? 'ativa' : ''}" data-nota="${esc(n.id)}" style="animation-delay:${Math.min(i, 10) * 22}ms">
        ${n.fixada ? `<span class="nota-item-pin" title="Fixada">${ICO.pin}</span>` : ''}
        <span class="nota-item-titulo">${esc(C.tituloExibido(n))}</span>
        ${res ? `<span class="nota-item-resumo">${esc(res)}</span>` : ''}
        <span class="nota-item-meta"><span>${esc(C.quando(n.editada))}</span>${n.contexto ? `<span>·</span><span class="nota-ctx">${esc(n.contexto.rotulo)}</span>` : ''}</span>
      </button>`;
  }

  function htmlLista(termo, idAtivo) {
    const todas = C.ordenar(estado.notas.filter(n => !vazia(n) || n.id === idAtivo));
    const lista = C.buscar(todas, termo);
    if (!todas.length) return `<div class="caderno-vazio">Nenhuma página ainda.<br/>Comece uma nova e escreva o que quiser.</div>`;
    if (!lista.length) return `<div class="caderno-vazio">Nada encontrado para “${esc(termo)}”.</div>`;
    return lista.map((n, i) => htmlItem(n, n.id === idAtivo, i)).join('');
  }

  // ---------- editor (a folha pautada) ----------
  /** Monta o editor dentro de `host`. Devolve { mostrar(id), focar(), id() }. */
  function criarEditor(host, { compacto = false, onVoltar = null, onMudou = null } = {}) {
    let idAtual = null;
    let modo = 'escrever';
    host.innerHTML = `
      <div class="folha-wrap">
        <div class="folha-barra">
          ${onVoltar ? `<button type="button" class="icon-btn painel-voltar ${compacto ? '' : 'so-celular'}" data-acao="voltar" title="Voltar às páginas">${ICO.voltar}</button>` : ''}
          <div class="folha-modo" role="tablist">
            <button type="button" data-modo="escrever" class="ativo" role="tab">Escrever</button>
            <button type="button" data-modo="ver" role="tab">Ver</button>
          </div>
          <span class="espaco"></span>
          <span class="status-salvo save-status" aria-live="polite"></span>
          <button type="button" class="icon-btn" data-acao="fixar" title="Fixar no topo da lista">${ICO.pin}</button>
          <button type="button" class="icon-btn" data-acao="baixar" title="Baixar esta página (.md)">${ICO.baixar}</button>
          <button type="button" class="icon-btn perigo" data-acao="apagar" title="Apagar página">${ICO.lixo}</button>
        </div>
        <article class="folha">
          <input class="folha-titulo" type="text" maxlength="140" placeholder="Título" aria-label="Título da página" />
          <div class="folha-meta"></div>
          <textarea class="folha-texto" placeholder="Escreva à vontade…" aria-label="Texto da página" spellcheck="true"></textarea>
          <div class="folha-preview" hidden></div>
        </article>
        <div class="folha-rodape">
          <span class="folha-palavras"></span>
          <span class="folha-dica">${compacto ? '' : 'Markdown simples: # título, **destaque**, - lista · '}<kbd>Alt</kbd>+<kbd>N</kbd> abre o caderno de qualquer tela</span>
        </div>
      </div>`;
    const $ = sel => host.querySelector(sel);
    const folha = $('.folha'), titulo = $('.folha-titulo'), texto = $('.folha-texto'), preview = $('.folha-preview');
    const status = $('.status-salvo'), meta = $('.folha-meta'), palavras = $('.folha-palavras');

    function crescer() { texto.style.height = 'auto'; texto.style.height = texto.scrollHeight + 'px'; }
    function atualizarMeta(n) {
      meta.innerHTML = `${n.contexto ? `<a class="folha-ctx" href="${esc(n.contexto.rota)}" title="Ir para onde esta página foi criada">${esc(n.contexto.rotulo)}</a>` : ''}<span>${esc(C.quando(n.editada))}</span>`;
      const p = C.contarPalavras(n.texto);
      palavras.textContent = `${p} palavra${p === 1 ? '' : 's'}`;
      $('[data-acao="fixar"]').classList.toggle('ligado', n.fixada);
      $('[data-acao="fixar"]').title = n.fixada ? 'Desafixar' : 'Fixar no topo da lista';
    }
    function setModo(m) {
      modo = m;
      host.querySelectorAll('[data-modo]').forEach(b => { b.classList.toggle('ativo', b.dataset.modo === m); b.setAttribute('aria-selected', b.dataset.modo === m); });
      const n = nota(idAtual);
      const ver = m === 'ver';
      texto.hidden = ver;
      preview.hidden = !ver;
      titulo.readOnly = ver;
      if (ver) preview.innerHTML = n && n.texto.trim() ? window.Eschool.md.render(n.texto) : '<p class="empty-state">Página em branco.</p>';
      else crescer();
    }
    function mostrar(id, { animar = true } = {}) {
      const n = nota(id);
      if (!n) return;
      idAtual = id;
      titulo.value = n.titulo;
      texto.value = n.texto;
      status.textContent = ''; status.classList.remove('ok');
      atualizarMeta(n);
      setModo(n.texto.trim() || n.titulo.trim() ? modo : 'escrever');
      if (animar) { folha.classList.remove('entra'); void folha.offsetWidth; folha.classList.add('entra'); }
      requestAnimationFrame(crescer);
    }
    function editar() {
      const n = nota(idAtual);
      if (!n) return;
      n.titulo = titulo.value;
      n.texto = texto.value;
      n.editada = Date.now();
      status.textContent = 'salvando…'; status.classList.remove('ok');
      crescer();
      agendarGravacao(() => { status.textContent = 'salvo'; status.classList.add('ok'); atualizarMeta(n); });
      avisarMudanca();
      if (onMudou) onMudou();
    }
    titulo.addEventListener('input', editar);
    texto.addEventListener('input', editar);
    titulo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); texto.focus(); } });
    [titulo, texto].forEach(campo => campo.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (gravarAgora()) { status.textContent = 'salvo'; status.classList.add('ok'); }
      }
    }));
    host.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => setModo(b.dataset.modo)));
    host.querySelector('.folha-barra').addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      const n = nota(idAtual);
      if (b.dataset.acao === 'voltar') { if (onVoltar) onVoltar(); return; }
      if (!n) return;
      if (b.dataset.acao === 'fixar') { n.fixada = !n.fixada; gravarAgora(); atualizarMeta(n); avisarMudanca(); }
      if (b.dataset.acao === 'baixar') baixar(C.nomeArquivo(n), C.paraMarkdown(n));
      if (b.dataset.acao === 'apagar') apagar(n.id, () => { idAtual = null; if (onVoltar) onVoltar(); });
    });
    window.addEventListener('resize', () => { if (host.isConnected && !texto.hidden) crescer(); });

    return {
      mostrar,
      id: () => idAtual,
      focar() { (titulo.value.trim() ? texto : titulo).focus(); },
      focarTexto() { texto.focus(); texto.setSelectionRange(texto.value.length, texto.value.length); },
    };
  }

  // ---------- tela cheia: #/caderno ----------
  function render(view) {
    view.innerHTML = `
      <div class="page-header">
        <h1>Caderno</h1>
        <p class="page-subtitle">Anote o que quiser, quando quiser. As páginas ficam salvas automaticamente neste navegador; dá para baixar cada uma, ou todas, em Markdown.</p>
      </div>
      <div class="caderno-pagina" id="caderno-pagina">
        <aside class="caderno-lateral">
          <div class="caderno-lateral-topo">
            <input type="search" class="caderno-busca" id="caderno-busca" placeholder="Buscar nas páginas" aria-label="Buscar nas páginas" />
            <button type="button" class="primary-btn caderno-nova" id="caderno-nova">${ICO.mais} Nova</button>
          </div>
          <div class="caderno-lista" id="caderno-lista"></div>
          <div class="caderno-rodape-lista"><span id="caderno-contagem"></span><button type="button" class="link-btn" id="caderno-baixar-tudo">Baixar tudo (.md)</button></div>
        </aside>
        <section id="caderno-folha"></section>
      </div>`;
    const pagina = view.querySelector('#caderno-pagina');
    const busca = view.querySelector('#caderno-busca');
    const lista = view.querySelector('#caderno-lista');
    const hostFolha = view.querySelector('#caderno-folha');
    let editor = null;

    function desenharLista() {
      lista.innerHTML = htmlLista(busca.value, estado.aberta);
      const n = estado.notas.filter(x => !vazia(x)).length;
      view.querySelector('#caderno-contagem').textContent = `${n} página${n === 1 ? '' : 's'}`;
    }
    function desenharFolha() {
      if (estado.aberta && nota(estado.aberta)) {
        pagina.classList.add('com-nota');
        if (!editor) editor = criarEditor(hostFolha, { onVoltar: () => { descartarSeVazia(estado.aberta); estado.aberta = null; gravarAgora(); editor = null; desenharFolha(); desenharLista(); } });
        if (editor.id() !== estado.aberta) editor.mostrar(estado.aberta);
      } else {
        pagina.classList.remove('com-nota');
        editor = null;
        hostFolha.innerHTML = `
          <div class="folha-vazia">
            ${ICO.caderno}
            <h2>Uma página em branco espera por você</h2>
            <p>Escolha uma página ao lado ou comece uma nova.</p>
            <button type="button" class="primary-btn" id="caderno-nova-2">${ICO.mais} Nova página</button>
          </div>`;
        hostFolha.querySelector('#caderno-nova-2').addEventListener('click', criar);
      }
    }
    function abrir(id) {
      if (id === estado.aberta) return;
      if (estado.aberta) descartarSeVazia(estado.aberta);
      estado.aberta = id;
      gravarAgora();
      desenharFolha();
      desenharLista();
    }
    function criar() {
      novaNota(null);
      desenharFolha();
      desenharLista();
      editor.focar();
    }

    lista.addEventListener('click', e => { const b = e.target.closest('[data-nota]'); if (b) abrir(b.dataset.nota); });
    busca.addEventListener('input', desenharLista);
    view.querySelector('#caderno-nova').addEventListener('click', criar);
    view.querySelector('#caderno-baixar-tudo').addEventListener('click', () => {
      const notas = estado.notas.filter(n => !vazia(n));
      if (!notas.length) { toast('O caderno ainda está vazio.'); return; }
      baixar(`caderno-eschool-${new Date().toISOString().slice(0, 10)}.md`, C.todasParaMarkdown(notas));
    });

    const ouvir = (info) => {
      if (!pagina.isConnected) { ouvintes.delete(ouvir); return; }
      if (info && info.reabrir) { editor = null; desenharFolha(); }
      else if (!estado.aberta || !nota(estado.aberta)) desenharFolha();
      desenharLista();
    };
    ouvintes.add(ouvir);
    desenharLista();
    desenharFolha();
    setTimeout(() => lista.classList.add('quieta'), 600); // só a primeira lista entra animada
    paginaAtiva = { focar: () => { if (editor) editor.focarTexto(); else criar(); }, criar };
  }
  let paginaAtiva = null;
  function naPaginaDoCaderno() { return /^#\/caderno/.test(location.hash) && document.getElementById('caderno-pagina'); }

  // ---------- painel lateral (abre de qualquer tela) ----------
  let painelEditor = null;
  function corpoPainel() { return document.getElementById('painel-caderno-corpo'); }

  function painelLista() {
    painelEditor = null;
    const ctx = contextoAtual();
    const corpo = corpoPainel();
    corpo.innerHTML = `
      <div class="caderno-lateral-topo">
        <input type="search" class="caderno-busca" id="painel-busca" placeholder="Buscar nas páginas" aria-label="Buscar nas páginas" />
        <button type="button" class="primary-btn caderno-nova" data-nova>${ICO.mais} Nova</button>
      </div>
      ${ctx ? `<button type="button" class="secondary-btn painel-sobre" data-nova-ctx>${ICO.mais} Nova página sobre ${esc(ctx.rotulo)}</button>` : ''}
      <div class="caderno-lista" id="painel-lista">${htmlLista('', null)}</div>`;
    setTimeout(() => { const l = corpo.querySelector('#painel-lista'); if (l) l.classList.add('quieta'); }, 600);
    const busca = corpo.querySelector('#painel-busca');
    busca.addEventListener('input', () => { corpo.querySelector('#painel-lista').innerHTML = htmlLista(busca.value, null); });
    corpo.querySelector('[data-nova]').addEventListener('click', () => { novaNota(null); painelNota(); });
    const btnCtx = corpo.querySelector('[data-nova-ctx]');
    if (btnCtx) btnCtx.addEventListener('click', () => { novaNota(ctx); painelNota(); });
    corpo.querySelector('#painel-lista').addEventListener('click', e => {
      const b = e.target.closest('[data-nota]');
      if (!b) return;
      estado.aberta = b.dataset.nota; gravarAgora(); painelNota();
    });
  }

  function painelNota() {
    const corpo = corpoPainel();
    painelEditor = criarEditor(corpo, {
      compacto: true,
      onVoltar: () => { descartarSeVazia(estado.aberta); estado.aberta = null; gravarAgora(); painelLista(); },
    });
    painelEditor.mostrar(estado.aberta);
    painelEditor.focar();
  }

  function painelAberto() { return !document.getElementById('notepad-panel').classList.contains('hidden'); }

  /** Abre o caderno. Na página do caderno, só põe o cursor na folha. */
  function open({ contexto } = {}) {
    if (naPaginaDoCaderno() && paginaAtiva) { paginaAtiva.focar(); return; }
    if (contexto) {
      if (estado.aberta) descartarSeVazia(estado.aberta);
      const existente = C.ordenar(estado.notas).find(n => n.contexto && n.contexto.rota === contexto.rota);
      if (existente) { estado.aberta = existente.id; gravarAgora(); } else novaNota(contexto);
    }
    document.getElementById('notepad-panel').classList.remove('hidden');
    document.getElementById('overlay').classList.remove('hidden');
    if (estado.aberta && nota(estado.aberta)) painelNota(); else painelLista();
  }

  function close() {
    if (!painelAberto()) return;
    if (timerGravar) gravarAgora();
    if (estado.aberta) descartarSeVazia(estado.aberta);
    document.getElementById('notepad-panel').classList.add('hidden');
    window.Eschool.chat && window.Eschool.chat.maybeHideOverlay();
    avisarMudanca();
  }

  function toggle() { painelAberto() ? close() : open(); }

  /** Compatível com o antigo bloco de notas: acrescenta um texto à página "Anotações rápidas". */
  function appendNote(texto) {
    const r = C.anexar(estado, texto);
    estado = r.estado;
    gravarAgora();
    avisarMudanca();
    if (painelAberto() && painelEditor && painelEditor.id() === r.nota.id) painelEditor.mostrar(r.nota.id, { animar: false });
  }

  /** Para o backup em Progresso: devolve as páginas e junta as de um backup importado. */
  function exportarBackup() { if (timerGravar) gravarAgora(); return estado.notas.filter(n => !vazia(n)); }
  function importarBackup(notas) {
    if (!Array.isArray(notas)) return;
    estado.notas = C.mesclar(estado.notas, notas);
    gravarAgora();
    avisarMudanca();
  }

  function init() {
    carregar();
    document.getElementById('btn-open-notepad').addEventListener('click', () => {
      if (naPaginaDoCaderno()) { paginaAtiva && paginaAtiva.focar(); return; }
      toggle();
    });
    document.getElementById('notepad-close-btn').addEventListener('click', close);
    document.getElementById('notepad-expand-btn').addEventListener('click', close);
    // Alt+N abre ou fecha o caderno de qualquer tela
    document.addEventListener('keydown', e => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyN') {
        e.preventDefault();
        if (naPaginaDoCaderno()) { paginaAtiva && paginaAtiva.focar(); return; }
        toggle();
      }
    });
    window.addEventListener('hashchange', () => { if (/^#\/caderno/.test(location.hash)) close(); });
    // outra aba mexeu no caderno: recarrega se esta aba não estiver no meio de uma edição
    window.addEventListener('storage', e => {
      if (e.key !== LS || timerGravar) return;
      carregar();
      ouvintes.forEach(fn => fn());
      if (painelAberto() && !painelEditor) painelLista();
    });
    ouvintes.add(info => {
      if (!painelAberto()) return;
      if (info && info.reabrir) painelNota();
      else if (!painelEditor) painelLista();
    });
    window.addEventListener('beforeunload', () => { if (timerGravar) gravarAgora(); });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.caderno = { open, close, toggle, render, appendNote, contextoAtual, exportarBackup, importarBackup };
  window.Eschool.notepad = { open, close, appendNote, init }; // nome antigo, usado pelo chat

  document.addEventListener('DOMContentLoaded', init);
})();
