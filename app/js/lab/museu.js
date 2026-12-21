// Museu 3D (#/laboratorio/museu/<objeto>): um objeto histórico por vez num palco 3D, com a ficha
// (o que é, como funciona, princípio, temas ligados), animação do mecanismo e nomes das peças.
// O Three.js só é baixado quando esta tela abre (import dinâmico de vendor/three).
(function () {
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  let promessaThree = null;
  let palcoAtual = null;

  function carregarThree() {
    if (!promessaThree) {
      promessaThree = import(new URL('vendor/three/three.module.min.js', document.baseURI).href)
        .catch(err => { promessaThree = null; throw err; });
    }
    return promessaThree;
  }
  const reduzirMovimento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function temWebGL() {
    try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
  }
  const corCSS = (nome, padrao) => (getComputedStyle(document.documentElement).getPropertyValue(nome) || '').trim() || padrao;

  function chipTema(id) {
    const c = window.Eschool.data.contexto(id);
    return c ? `<a class="chip lab-chip-tema" href="#/tema/${encodeURIComponent(id)}">${esc(c.tema.titulo)} <small>${esc(c.materia.nome)}</small></a>` : '';
  }

  /** Abas do museu: um tipo de peça por vez, mais o acervo com tudo. */
  function abas(D, ativo) {
    return `<nav class="lab-abas museu-tipos" aria-label="Salas do museu">
      ${D.TIPOS.map(t => { const primeiro = D.emOrdem(t.id)[0]; return `<a class="chip${t.id === ativo ? ' chip-active' : ''}" href="#/laboratorio/museu/${primeiro.id}"${t.id === ativo ? ' aria-current="page"' : ''}>${t.icone} ${esc(t.nome)} <small>${D.emOrdem(t.id).length}</small></a>`; }).join('')}
      <a class="chip${ativo === 'acervo' ? ' chip-active' : ''}" href="#/laboratorio/acervo"${ativo === 'acervo' ? ' aria-current="page"' : ''}>🗂️ Acervo completo</a>
    </nav>`;
  }

  function linkExterno(url, texto) { return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(texto)}</a>`; }

  function render(view, objetoId) {
    const D = window.Eschool.museuDados;
    const obj = D.porId(objetoId) || D.emOrdem('objeto')[0];
    const tipo = D.tipo(obj.tipo);
    const ordem = D.emOrdem(obj.tipo);
    const i = ordem.indexOf(obj);
    const ant = ordem[i - 1], prox = ordem[i + 1];
    const anima = !!obj.movimento;
    const img = D.imagem(obj.imagem);

    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/laboratorio">← Voltar ao laboratório</a>
        <h1>🏺 Museu 3D</h1>
        <p class="page-subtitle">Objetos, obras de arte, documentos e livros que marcaram a história, em 3D. Arraste para girar, use a roda do mouse ou dois dedos para aproximar.</p>
      </div>
      ${abas(D, obj.tipo)}
      <nav class="museu-eras" aria-label="${esc(tipo.nome)} por época">
        ${D.porEra(obj.tipo).map(e => `
          <div class="museu-era">
            <span class="museu-era-nome">${esc(e.nome)}</span>
            <div class="museu-era-itens">
              ${e.objetos.map(o => `<a class="chip${o.id === obj.id ? ' chip-active' : ''}" href="#/laboratorio/museu/${o.id}"${o.id === obj.id ? ' aria-current="page"' : ''}>${esc(o.nome)}</a>`).join('')}
            </div>
          </div>`).join('')}
      </nav>
      <div class="museu">
        <div class="museu-palco">
          <canvas class="museu-canvas" tabindex="0" aria-label="Modelo 3D: ${esc(obj.nome)}. Arraste para girar. Com o foco aqui, as setas giram e mais e menos aproximam${anima ? '; a barra de espaço liga ou pausa a animação' : ''}."></canvas>
          <div class="museu-etiquetas" aria-hidden="true"></div>
          <p class="museu-aviso hidden" role="status"></p>
          <div class="museu-controles">
            ${anima ? `<button type="button" class="secondary-btn museu-tocar" aria-pressed="false">▶ Animar</button>
            <label class="museu-fase"><span>${esc(obj.movimento)}</span><input type="range" min="0" max="1000" value="0" aria-label="Etapa do movimento" /></label>` : '<span class="museu-fase"></span>'}
            <label class="tiny-toggle"><input type="checkbox" class="museu-nomes" checked /><span>${obj.tipo === 'objeto' || obj.tipo === 'livro' ? 'Nomes das peças' : 'Pontos para observar'}</span></label>
            <button type="button" class="icon-btn museu-centrar" title="Voltar à vista inicial" aria-label="Voltar à vista inicial">⟲</button>
          </div>
        </div>
        <article class="museu-ficha">
          <p class="museu-meta">${esc(tipo.icone)} ${esc(D.nomeEra(obj.era))} · ${esc(obj.quando)} · ${esc(obj.lugar)}</p>
          <h2>${esc(obj.nome)}</h2>
          ${obj.autor ? `<p class="museu-autor">${esc(obj.autor)}</p>` : ''}
          ${obj.tecnica || obj.acervo ? `<dl class="museu-dados">
            ${obj.tecnica ? `<div><dt>${obj.tipo === 'livro' ? 'Forma' : 'Técnica e tamanho'}</dt><dd>${esc(obj.tecnica)}</dd></div>` : ''}
            ${obj.acervo ? `<div><dt>Onde está</dt><dd>${esc(obj.acervo)}</dd></div>` : ''}
          </dl>` : ''}
          <p>${esc(obj.resumo)}</p>
          <h3>${esc(tipo.passos)}</h3>
          <ol class="museu-passos">${obj.comoFunciona.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
          <h3>${esc(tipo.principio)}</h3>
          <p>${esc(obj.principio)}</p>
          <p class="museu-curiosidade"><strong>Curiosidade:</strong> ${esc(obj.curiosidade)}</p>
          ${obj.ler && obj.ler.length ? `<h3>Para ler o texto</h3><ul class="museu-ler">${obj.ler.map(l => `<li>${linkExterno(l.url, l.rotulo)}</li>`).join('')}</ul>` : ''}
          <h3>Para estudar</h3>
          <div class="lab-temas">${obj.temas.map(chipTema).join('')}</div>
          <div class="museu-acoes">
            <button type="button" class="secondary-btn museu-tutor">💬 Perguntar ao tutor</button>
          </div>
          <div class="museu-navegar">
            ${ant ? `<a href="#/laboratorio/museu/${ant.id}">← ${esc(ant.nome)}</a>` : '<span></span>'}
            ${prox ? `<a href="#/laboratorio/museu/${prox.id}">${esc(prox.nome)} →</a>` : '<span></span>'}
          </div>
        </article>
      </div>
      <p class="lab-creditos">${img
        ? `Imagem: ${esc(obj.imagem.arquivo)}, do ${linkExterno(img.pagina, 'Wikimedia Commons')} (${esc(obj.imagem.licenca)}). A imagem é carregada de lá quando a página abre. `
        : obj.tipo === 'documento' ? 'O documento é desenhado pelo Eschool, com o trecho do texto original (de domínio público). '
        : obj.tipo === 'livro' ? 'O livro é desenhado pelo Eschool; o texto da obra é de domínio público. ' : ''}Modelos 3D feitos pelo Eschool em código, com a biblioteca ${linkExterno('https://threejs.org', 'Three.js')} (licença MIT). São representações simplificadas, não réplicas.</p>
    `;

    view.querySelector('.museu-tutor').addEventListener('click', () => window.Eschool.chat.openChat({
      agentId: 'orquestrador',
      context: `O usuário está no Museu 3D do Eschool, vendo "${obj.nome}"${obj.autor ? `, de ${obj.autor}` : ''} (${D.nomeEra(obj.era)}, ${obj.quando}). Resumo: ${obj.resumo} ${tipo.principio}: ${obj.principio}`,
    }));

    if (palcoAtual) { palcoAtual.destruir(); palcoAtual = null; }
    montarPalco(view, obj).then(p => { palcoAtual = p; }).catch(() => {});
  }

  /** Acervo (#/laboratorio/acervo): todas as peças do museu numa linha do tempo, com busca e filtros. */
  function renderAcervo(view) {
    const D = window.Eschool.museuDados;
    const dados = window.Eschool.data;
    const materiaDe = id => { const c = dados.contexto(id); return c ? c.materia : null; };
    const materias = [];
    D.OBJETOS.forEach(o => o.temas.forEach(t => { const m = materiaDe(t); if (m && !materias.some(x => x.id === m.id)) materias.push(m); }));
    materias.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/laboratorio">← Voltar ao laboratório</a>
        <h1>🗂️ Acervo histórico</h1>
        <p class="page-subtitle">Todas as peças do Museu 3D numa linha do tempo: objetos e máquinas, obras de arte, documentos e livros. Busque por nome, autor ou assunto e filtre por tipo, época ou matéria.</p>
      </div>
      ${abas(D, 'acervo')}
      <div class="acervo-filtros">
        <input type="search" class="acervo-busca" placeholder="Buscar: Leonardo, leis, Brasil, gravidade…" aria-label="Buscar no acervo" />
        <div class="acervo-chips" role="group" aria-label="Tipo">
          <button type="button" class="chip chip-active" data-tipo="">Tudo</button>
          ${D.TIPOS.map(t => `<button type="button" class="chip" data-tipo="${t.id}">${t.icone} ${esc(t.nome)}</button>`).join('')}
        </div>
        <label class="acervo-select"><span>Época</span><select class="acervo-era"><option value="">Todas</option>${D.ERAS.map(e => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</select></label>
        <label class="acervo-select"><span>Matéria</span><select class="acervo-materia"><option value="">Todas</option>${materias.map(m => `<option value="${m.id}">${esc(m.nome)}</option>`).join('')}</select></label>
      </div>
      <p class="acervo-contagem" role="status"></p>
      <div class="acervo-linha"></div>
    `;
    const estado = { busca: '', tipo: '', era: '', materia: '' };
    const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const textoDe = o => sem([o.nome, o.autor, o.quando, o.lugar, o.acervo, o.resumo, o.tecnica, ...o.temas.map(t => { const c = dados.contexto(t); return c ? c.tema.titulo + ' ' + c.materia.nome : ''; })].join(' '));
    const linha = view.querySelector('.acervo-linha');
    const contagem = view.querySelector('.acervo-contagem');
    function desenhar() {
      const termos = sem(estado.busca).split(/\s+/).filter(Boolean);
      const itens = D.emOrdem().filter(o =>
        (!estado.tipo || o.tipo === estado.tipo) && (!estado.era || o.era === estado.era) &&
        (!estado.materia || o.temas.some(t => { const m = materiaDe(t); return m && m.id === estado.materia; })) &&
        termos.every(t => textoDe(o).includes(t)));
      contagem.textContent = itens.length === D.OBJETOS.length ? `${itens.length} peças no acervo` : `${itens.length} de ${D.OBJETOS.length} peças`;
      if (!itens.length) { linha.innerHTML = '<p class="empty-state">Nenhuma peça com esses filtros.</p>'; return; }
      linha.innerHTML = D.ERAS.map(e => {
        const daEra = itens.filter(o => o.era === e.id);
        if (!daEra.length) return '';
        return `<section class="acervo-era"><h2>${esc(e.nome)}</h2><div class="acervo-itens">${daEra.map(o => {
          const t = D.tipo(o.tipo);
          return `<a class="acervo-item" href="#/laboratorio/museu/${o.id}">
            <span class="acervo-icone" aria-hidden="true">${t.icone}</span>
            <span class="acervo-texto"><strong>${esc(o.nome)}</strong><small>${o.autor ? esc(o.autor) + ' · ' : ''}${esc(o.quando)}</small><span>${esc(o.resumo.split('. ')[0])}.</span></span>
          </a>`;
        }).join('')}</div></section>`;
      }).join('');
    }
    view.querySelector('.acervo-busca').addEventListener('input', e => { estado.busca = e.target.value; desenhar(); });
    view.querySelectorAll('.acervo-chips .chip').forEach(b => b.addEventListener('click', () => {
      estado.tipo = b.dataset.tipo;
      view.querySelectorAll('.acervo-chips .chip').forEach(x => x.classList.toggle('chip-active', x === b));
      desenhar();
    }));
    view.querySelector('.acervo-era').addEventListener('change', e => { estado.era = e.target.value; desenhar(); });
    view.querySelector('.acervo-materia').addEventListener('change', e => { estado.materia = e.target.value; desenhar(); });
    desenhar();
  }

  async function montarPalco(view, obj) {
    const palco = view.querySelector('.museu-palco');
    const canvas = palco.querySelector('canvas');
    const aviso = palco.querySelector('.museu-aviso');
    const btnTocar = palco.querySelector('.museu-tocar');
    const faixa = palco.querySelector('.museu-fase input');
    const chkNomes = palco.querySelector('.museu-nomes');
    const camadaEtiquetas = palco.querySelector('.museu-etiquetas');
    const D = window.Eschool.museuDados;
    const img = D.imagem(obj.imagem);
    const avisar = txt => {
      aviso.textContent = txt; aviso.classList.remove('hidden'); palco.classList.add('sem-3d');
      // sem 3D, a obra ou o documento ainda aparece como imagem
      if (img) {
        const el = document.createElement('img');
        el.className = 'museu-imagem'; el.alt = `${obj.nome}${obj.autor ? ', de ' + obj.autor : ''}`;
        let i = 0;
        el.addEventListener('error', () => { i++; if (i < img.urls.length) el.src = img.urls[i]; else el.remove(); });
        el.src = img.urls[0];
        canvas.replaceWith(el);
      }
    };

    if (!temWebGL()) { avisar('Este navegador não mostra gráficos 3D (WebGL). A explicação ao lado continua valendo.'); return null; }
    aviso.textContent = 'Carregando o modelo 3D…'; aviso.classList.remove('hidden');
    let T;
    try { T = await carregarThree(); } catch (e) { avisar('Não consegui carregar o 3D agora. Confira a conexão e recarregue a página.'); return null; }
    if (!document.body.contains(canvas)) return null;
    aviso.classList.add('hidden');

    let renderer;
    try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { avisar('Não consegui ligar os gráficos 3D neste aparelho.'); return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const cena = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1, 0.05, 100);
    const hemi = new T.HemisphereLight(0xffffff, 0x8a7f6a, 1.5);
    const sol = new T.DirectionalLight(0xffffff, 1.7); sol.position.set(3, 5, 4);
    const contra = new T.DirectionalLight(0xffffff, 0.55); contra.position.set(-4, 2, -3);
    cena.add(hemi, sol, contra);

    let vivo = true;
    let pedirQuadro = () => {};
    const ctxModelo = {
      urls: img ? img.urls : null,
      textura(w, h, desenhar) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        desenhar(c.getContext('2d'), w, h);
        const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
        return t;
      },
      imagem(urls, aoCarregar, aoFalhar) {
        const carregador = new T.TextureLoader();
        carregador.setCrossOrigin('anonymous');
        let i = 0;
        const tentar = () => {
          if (i >= urls.length) { if (vivo && aoFalhar) aoFalhar(); return; }
          carregador.load(urls[i++], tex => {
            if (!vivo) { tex.dispose(); return; }
            tex.colorSpace = T.SRGBColorSpace;
            tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            aoCarregar(tex, tex.image.width, tex.image.height);
          }, undefined, tentar);
        };
        tentar();
      },
      mudou() { pedirQuadro(); },
    };
    const modelo = window.Eschool.museuModelos.MODELOS[obj.modelo](T, obj, ctxModelo);
    cena.add(modelo.grupo);
    modelo.animar(0);
    const caixa = new T.Box3().setFromObject(modelo.grupo);
    const mesa = new T.Mesh(new T.CircleGeometry(3.4, 72).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xf0ede5, roughness: 1 }));
    mesa.position.y = caixa.min.y - 0.012;
    cena.add(mesa);

    function aplicarTema() {
      const escuro = document.documentElement.dataset.tema === 'escuro';
      mesa.material.color.set(corCSS('--surface-3', escuro ? '#282c37' : '#f0ede5'));
      hemi.intensity = escuro ? 1.1 : 1.5;
      hemi.groundColor.set(escuro ? 0x3a3f4c : 0x8a7f6a);
      pedirQuadro();
    }

    // câmera em órbita: ângulo em volta (teta), ângulo a partir do alto (fi) e distância (raio)
    const inicial = { teta: modelo.camera.teta != null ? modelo.camera.teta : 0.55, fi: modelo.camera.altura || 1.12, raio: modelo.camera.raio };
    const orbita = { ...inicial };
    const alvo = new T.Vector3(...modelo.camera.alvo);
    function posicionarCamera() {
      orbita.fi = Math.max(0.2, Math.min(1.5, orbita.fi));
      orbita.raio = Math.max(inicial.raio * 0.45, Math.min(inicial.raio * 2.2, orbita.raio));
      const s = Math.sin(orbita.fi);
      camera.position.set(alvo.x + orbita.raio * s * Math.sin(orbita.teta), alvo.y + orbita.raio * Math.cos(orbita.fi), alvo.z + orbita.raio * s * Math.cos(orbita.teta));
      camera.lookAt(alvo);
    }

    const etiquetas = modelo.pecas.map(p => {
      const el = document.createElement('span');
      el.className = 'museu-etiqueta';
      el.textContent = p.nome;
      camadaEtiquetas.appendChild(el);
      return { el, objeto: p.objeto };
    });
    const tmp = new T.Vector3();
    function atualizarEtiquetas() {
      const mostrar = chkNomes.checked;
      camadaEtiquetas.classList.toggle('hidden', !mostrar);
      if (!mostrar) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      etiquetas.forEach(({ el, objeto }) => {
        objeto.getWorldPosition(tmp).project(camera);
        const fora = tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05;
        el.style.visibility = fora ? 'hidden' : 'visible';
        el.style.transform = `translate(${((tmp.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmp.y) / 2 * h).toFixed(1)}px)`;
      });
    }

    let fase = 0, tocando = false, quadro = null, ultimo = 0;
    function desenhar() {
      modelo.animar(fase);
      posicionarCamera();
      renderer.render(cena, camera);
      atualizarEtiquetas();
    }
    function passo(agora) {
      quadro = null;
      if (!vivo) return;
      if (!document.body.contains(canvas)) { destruir(); return; }
      if (tocando) {
        const dt = ultimo ? Math.min(0.05, (agora - ultimo) / 1000) : 0;
        fase = (fase + dt / modelo.periodo) % 1;
        if (faixa) faixa.value = String(Math.round(fase * 1000));
        ultimo = agora;
      }
      desenhar();
      if (tocando) quadro = requestAnimationFrame(passo);
    }
    pedirQuadro = () => { if (vivo && quadro == null) quadro = requestAnimationFrame(passo); };
    function definirTocando(sim) {
      tocando = sim && !!btnTocar; ultimo = 0;
      if (btnTocar) {
        btnTocar.textContent = tocando ? '⏸ Pausar' : '▶ Animar';
        btnTocar.setAttribute('aria-pressed', String(tocando));
      }
      pedirQuadro();
    }

    function ajustarTamanho() {
      const w = palco.clientWidth, h = canvas.clientHeight || Math.round(w * 0.68);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      pedirQuadro();
    }
    const observador = window.ResizeObserver ? new ResizeObserver(ajustarTamanho) : null;
    if (observador) observador.observe(palco); else window.addEventListener('resize', ajustarTamanho);

    // arrastar (um dedo ou mouse) gira; dois dedos aproximam
    const toques = new Map();
    let distAnterior = 0;
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.classList.add('arrastando');
    });
    canvas.addEventListener('pointermove', e => {
      const ant = toques.get(e.pointerId);
      if (!ant) return;
      if (toques.size === 1) {
        orbita.teta -= (e.clientX - ant.x) * 0.008;
        orbita.fi -= (e.clientY - ant.y) * 0.006;
      }
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (toques.size === 2) {
        const [a, b] = [...toques.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (distAnterior) orbita.raio *= distAnterior / d;
        distAnterior = d;
      }
      pedirQuadro();
    });
    const soltar = e => { toques.delete(e.pointerId); distAnterior = 0; if (!toques.size) canvas.classList.remove('arrastando'); };
    canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', soltar);
    canvas.addEventListener('wheel', e => { e.preventDefault(); orbita.raio *= 1 + Math.max(-0.3, Math.min(0.3, e.deltaY * 0.0012)); pedirQuadro(); }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'ArrowLeft') orbita.teta += 0.12;
      else if (k === 'ArrowRight') orbita.teta -= 0.12;
      else if (k === 'ArrowUp') orbita.fi -= 0.08;
      else if (k === 'ArrowDown') orbita.fi += 0.08;
      else if (k === '+' || k === '=') orbita.raio *= 0.9;
      else if (k === '-' || k === '_') orbita.raio *= 1.1;
      else if (k === ' ' && btnTocar) definirTocando(!tocando);
      else return;
      e.preventDefault();
      pedirQuadro();
    });

    if (btnTocar) btnTocar.addEventListener('click', () => definirTocando(!tocando));
    if (faixa) faixa.addEventListener('input', () => { fase = Number(faixa.value) / 1000; if (tocando) definirTocando(false); pedirQuadro(); });
    chkNomes.addEventListener('change', pedirQuadro);
    palco.querySelector('.museu-centrar').addEventListener('click', () => { Object.assign(orbita, inicial); pedirQuadro(); });

    function aoTrocarRota() { setTimeout(() => { if (!document.body.contains(canvas)) destruir(); }, 0); }
    window.addEventListener('eschool:tema', aplicarTema);
    window.addEventListener('hashchange', aoTrocarRota);

    function destruir() {
      if (!vivo) return;
      vivo = false;
      if (quadro != null) cancelAnimationFrame(quadro);
      if (observador) observador.disconnect(); else window.removeEventListener('resize', ajustarTamanho);
      window.removeEventListener('eschool:tema', aplicarTema);
      window.removeEventListener('hashchange', aoTrocarRota);
      cena.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      });
      renderer.dispose();
      if (renderer.forceContextLoss) renderer.forceContextLoss();
      if (palcoAtual && palcoAtual.destruir === destruir) palcoAtual = null;
    }

    aplicarTema();
    ajustarTamanho();
    // com "reduzir movimento" ligado no aparelho, a animação começa parada e anda pela barra
    definirTocando(!reduzirMovimento());
    return { destruir };
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.museu = { render, renderAcervo };
})();
