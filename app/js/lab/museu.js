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

  function render(view, objetoId) {
    const D = window.Eschool.museuDados;
    const ordem = D.emOrdem();
    const obj = D.porId(objetoId) || ordem[0];
    const i = ordem.indexOf(obj);
    const ant = ordem[i - 1], prox = ordem[i + 1];

    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/laboratorio">← Voltar ao laboratório</a>
        <h1>🏺 Museu 3D</h1>
        <p class="page-subtitle">Ferramentas e objetos que mudaram a história, da pedra lascada à pilha elétrica. Arraste para girar, use a roda do mouse ou dois dedos para aproximar, e veja cada um funcionando.</p>
      </div>
      <nav class="museu-eras" aria-label="Objetos por época">
        ${D.porEra().map(e => `
          <div class="museu-era">
            <span class="museu-era-nome">${esc(e.nome)}</span>
            <div class="museu-era-itens">
              ${e.objetos.map(o => `<a class="chip${o.id === obj.id ? ' chip-active' : ''}" href="#/laboratorio/museu/${o.id}"${o.id === obj.id ? ' aria-current="page"' : ''}>${esc(o.nome)}</a>`).join('')}
            </div>
          </div>`).join('')}
      </nav>
      <div class="museu">
        <div class="museu-palco">
          <canvas class="museu-canvas" tabindex="0" aria-label="Modelo 3D: ${esc(obj.nome)}. Arraste para girar. Com o foco aqui, as setas giram, mais e menos aproximam e a barra de espaço liga ou pausa a animação."></canvas>
          <div class="museu-etiquetas" aria-hidden="true"></div>
          <p class="museu-aviso hidden" role="status"></p>
          <div class="museu-controles">
            <button type="button" class="secondary-btn museu-tocar" aria-pressed="false">▶ Animar</button>
            <label class="museu-fase"><span>${esc(obj.movimento)}</span><input type="range" min="0" max="1000" value="0" aria-label="Etapa do movimento" /></label>
            <label class="tiny-toggle"><input type="checkbox" class="museu-nomes" checked /><span>Nomes das peças</span></label>
            <button type="button" class="icon-btn museu-centrar" title="Voltar à vista inicial" aria-label="Voltar à vista inicial">⟲</button>
          </div>
        </div>
        <article class="museu-ficha">
          <p class="museu-meta">${esc(D.nomeEra(obj.era))} · ${esc(obj.quando)} · ${esc(obj.lugar)}</p>
          <h2>${esc(obj.nome)}</h2>
          <p>${esc(obj.resumo)}</p>
          <h3>Como funciona</h3>
          <ol class="museu-passos">${obj.comoFunciona.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
          <h3>O princípio por trás</h3>
          <p>${esc(obj.principio)}</p>
          <p class="museu-curiosidade"><strong>Curiosidade:</strong> ${esc(obj.curiosidade)}</p>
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
      <p class="lab-creditos">Modelos feitos pelo Eschool em código, com a biblioteca <a href="https://threejs.org" target="_blank" rel="noopener">Three.js</a> (licença MIT). São representações simplificadas para mostrar o funcionamento, não réplicas de peças de museu.</p>
    `;

    view.querySelector('.museu-tutor').addEventListener('click', () => window.Eschool.chat.openChat({
      agentId: 'orquestrador',
      context: `O usuário está no Museu 3D do Eschool, vendo "${obj.nome}" (${D.nomeEra(obj.era)}, ${obj.quando}). Resumo: ${obj.resumo} Princípio: ${obj.principio}`,
    }));

    if (palcoAtual) { palcoAtual.destruir(); palcoAtual = null; }
    montarPalco(view, obj).then(p => { palcoAtual = p; }).catch(() => {});
  }

  async function montarPalco(view, obj) {
    const palco = view.querySelector('.museu-palco');
    const canvas = palco.querySelector('canvas');
    const aviso = palco.querySelector('.museu-aviso');
    const btnTocar = palco.querySelector('.museu-tocar');
    const faixa = palco.querySelector('.museu-fase input');
    const chkNomes = palco.querySelector('.museu-nomes');
    const camadaEtiquetas = palco.querySelector('.museu-etiquetas');
    const avisar = txt => { aviso.textContent = txt; aviso.classList.remove('hidden'); palco.classList.add('sem-3d'); };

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

    const modelo = window.Eschool.museuModelos.MODELOS[obj.modelo](T);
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
    const inicial = { teta: 0.55, fi: modelo.camera.altura || 1.12, raio: modelo.camera.raio };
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

    let fase = 0, tocando = false, quadro = null, ultimo = 0, vivo = true;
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
        faixa.value = String(Math.round(fase * 1000));
        ultimo = agora;
      }
      desenhar();
      if (tocando) quadro = requestAnimationFrame(passo);
    }
    function pedirQuadro() { if (vivo && quadro == null) quadro = requestAnimationFrame(passo); }
    function definirTocando(sim) {
      tocando = sim; ultimo = 0;
      btnTocar.textContent = sim ? '⏸ Pausar' : '▶ Animar';
      btnTocar.setAttribute('aria-pressed', String(sim));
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
      else if (k === ' ') definirTocando(!tocando);
      else return;
      e.preventDefault();
      pedirQuadro();
    });

    btnTocar.addEventListener('click', () => definirTocando(!tocando));
    faixa.addEventListener('input', () => { fase = Number(faixa.value) / 1000; if (tocando) definirTocando(false); pedirQuadro(); });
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
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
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
  window.Eschool.museu = { render };
})();
