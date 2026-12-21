// Trilhas como linhas do tempo de estudo.
// - #/trilhas            linha do tempo geral: uma linha por matéria, do nível Fundamentos ao
//                        Especialista, com as ligações entre matérias (um conhecimento influencia o outro).
// - #/trilhas/<materia>  linha do tempo da matéria: uma linha por área, com os temas na ordem de estudo,
//                        as ligações entre áreas e as pontes que chegam de outras matérias e saem para elas.
// - #/trilhas/<materia>/<tema>  a mesma linha da matéria, com o tema já aberto.
// Os temas vêm de data/catalogo.json e as ligações de data/conexoes.json.
(function () {
  const E = window.Eschool;
  const esc = s => E.md.esc(s);
  const SVGNS = 'http://www.w3.org/2000/svg';
  // nomes antigos das rotas (#/trilhas/Matemática) continuam funcionando
  const ROTAS_ANTIGAS = { 'Matemática': 'matematica', 'História': 'historia', 'Filosofia': 'filosofia' };
  const TIPOS = {
    base: { nome: 'é base para', nomeEntra: 'é base', traco: '' },
    aplicacao: { nome: 'é aplicado em', nomeEntra: 'é aplicado aqui', traco: '7 4' },
    contexto: { nome: 'dá contexto a', nomeEntra: 'dá contexto', traco: '2 4' },
  };

  let limparAtual = null; // desliga observadores da tela anterior

  // ---------- grafo ----------

  function grafo() {
    const D = E.data;
    if (D._grafoTrilhas) return D._grafoTrilhas;
    const ligacoes = ((D.conexoes && D.conexoes.ligacoes) || []).filter(l => D.indice[l.de] && D.indice[l.para]);
    const entra = {}, sai = {}, pre = {}, pos = {};
    ligacoes.forEach(l => {
      (sai[l.de] = sai[l.de] || []).push(l);
      (entra[l.para] = entra[l.para] || []).push(l);
    });
    D.todosTemas().forEach(({ tema }) => {
      (tema.pre_requisitos || []).forEach(p => {
        if (!D.indice[p]) return;
        (pre[tema.id] = pre[tema.id] || []).push(p);
        (pos[p] = pos[p] || []).push(tema.id);
      });
    });
    D._grafoTrilhas = { ligacoes, entra, sai, pre, pos };
    return D._grafoTrilhas;
  }

  const materiaDe = id => id.split('.')[0];

  /**
   * O que influencia um tema (antes) e o que ele influencia (depois), seguindo pré-requisitos e ligações.
   * passos limita a distância (Infinity = cadeia inteira).
   */
  function cadeia(temaId, passos = Infinity) {
    const g = grafo();
    function andar(inicio, vizinhos) {
      const vistos = new Set();
      let fronteira = [inicio];
      for (let d = 0; d < passos && fronteira.length; d++) {
        const proxima = [];
        fronteira.forEach(atual => vizinhos(atual).forEach(v => {
          if (!vistos.has(v) && v !== inicio) { vistos.add(v); proxima.push(v); }
        }));
        fronteira = proxima;
      }
      return vistos;
    }
    const antes = andar(temaId, id => [...(g.pre[id] || []), ...(g.entra[id] || []).map(l => l.de)]);
    const depois = andar(temaId, id => [...(g.pos[id] || []), ...(g.sai[id] || []).map(l => l.para)]);
    return { antes, depois };
  }

  function dominioDe() {
    const cons = E.analise.consolidar(E.store.progresso().tentativas);
    return id => (cons.temas[id] ? cons.temas[id].dominio : null);
  }

  // ---------- desenho das ligações (SVG por cima da grade) ----------

  function garantirMarcadores(svg, cores) {
    const defs = document.createElementNS(SVGNS, 'defs');
    cores.forEach(cor => {
      const m = document.createElementNS(SVGNS, 'marker');
      m.setAttribute('id', 'seta-' + cor.replace('#', ''));
      m.setAttribute('viewBox', '0 0 10 10');
      m.setAttribute('refX', '9'); m.setAttribute('refY', '5');
      m.setAttribute('markerWidth', '7'); m.setAttribute('markerHeight', '7');
      m.setAttribute('orient', 'auto-start-reverse');
      const p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
      p.setAttribute('fill', cor);
      m.appendChild(p);
      defs.appendChild(m);
    });
    svg.appendChild(defs);
  }

  function centro(el, base) {
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2, w: r.width, h: r.height };
  }

  function caminho(a, b, trilha) {
    if (trilha && Math.abs(a.y - b.y) < 12) {
      // próximo tema da mesma linha: reta de borda a borda
      const dir = b.x >= a.x ? 1 : -1;
      return `M ${a.x + dir * a.w / 2} ${a.y} L ${b.x - dir * b.w / 2} ${b.y}`;
    }
    if (Math.abs(a.y - b.y) < 12) {
      // mesma linha: arco por cima
      const mx = (a.x + b.x) / 2;
      const alto = Math.min(60, 18 + Math.abs(b.x - a.x) / 6);
      return `M ${a.x} ${a.y - a.h / 2} Q ${mx} ${a.y - a.h / 2 - alto} ${b.x} ${b.y - b.h / 2}`;
    }
    const desce = b.y > a.y;
    const y1 = a.y + (desce ? a.h / 2 : -a.h / 2);
    const y2 = b.y + (desce ? -b.h / 2 : b.h / 2);
    const my = (y1 + y2) / 2;
    return `M ${a.x} ${y1} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${y2}`;
  }

  /**
   * Redesenha o SVG de uma tela. arestas: [{de, para, cor, traco, classe, largura, trilha}]
   * Os nós são procurados por [data-no="<id>"] dentro do canvas.
   */
  function desenhar(canvas, svg, arestas) {
    const base = canvas.getBoundingClientRect();
    svg.setAttribute('width', canvas.scrollWidth);
    svg.setAttribute('height', canvas.scrollHeight);
    svg.innerHTML = '';
    garantirMarcadores(svg, [...new Set(arestas.map(a => a.cor))]);
    const nos = {};
    canvas.querySelectorAll('[data-no]').forEach(n => { nos[n.dataset.no] = n; });
    arestas.forEach(a => {
      const na = nos[a.de], nb = nos[a.para];
      if (!na || !nb || !na.offsetParent || !nb.offsetParent) return;
      const p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', caminho(centro(na, base), centro(nb, base), a.trilha));
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', a.cor);
      p.setAttribute('stroke-width', a.largura || 1.6);
      if (a.traco) p.setAttribute('stroke-dasharray', a.traco);
      if (a.seta !== false) p.setAttribute('marker-end', `url(#seta-${a.cor.replace('#', '')})`);
      p.setAttribute('class', 'tl-aresta ' + (a.classe || ''));
      svg.appendChild(p);
    });
  }

  /** Liga o redesenho a mudanças de tamanho e devolve a função que desliga. */
  function observar(canvas, redesenhar) {
    let pedido = null;
    let ro = null;
    const parar = () => { if (ro) ro.disconnect(); window.removeEventListener('resize', agendar); };
    function agendar() {
      if (pedido) return;
      pedido = requestAnimationFrame(() => {
        pedido = null;
        if (!canvas.isConnected) { parar(); return; } // o usuário saiu da tela
        redesenhar();
      });
    }
    ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(agendar) : null;
    if (ro) ro.observe(canvas);
    window.addEventListener('resize', agendar);
    agendar();
    return parar;
  }

  function prepararTela() {
    if (limparAtual) { limparAtual(); limparAtual = null; }
  }

  // ---------- painel de detalhe de um tema ----------

  function linhaLigacao(l, lado) {
    const outro = E.data.contexto(lado === 'entra' ? l.de : l.para);
    if (!outro) return '';
    const t = outro.tema, m = outro.materia;
    const tipo = TIPOS[l.tipo] || { nome: l.tipo, nomeEntra: l.tipo };
    return `<li><a href="#/trilhas/${m.id}/${encodeURIComponent(t.id)}" style="color:${m.cor}">${m.icone} ${esc(t.titulo)}</a>
      <small class="tl-tipo">${esc(lado === 'entra' ? tipo.nomeEntra : tipo.nome)}</small>
      <span class="tl-porque">${esc(l.porque)}</span></li>`;
  }

  function painelTema(temaId) {
    const ctx = E.data.contexto(temaId);
    if (!ctx) return '';
    const { tema, materia, area } = ctx;
    const g = grafo();
    const entra = g.entra[temaId] || [];
    const sai = g.sai[temaId] || [];
    const pre = (g.pre[temaId] || []).map(id => E.data.contexto(id)).filter(Boolean);
    const pos = (g.pos[temaId] || []).map(id => E.data.contexto(id)).filter(Boolean);
    const { antes, depois } = cadeia(temaId);
    const legado = Object.values(E.data.trilhas || {}).flatMap(t => t.temas || []).find(t => t.id === temaId);
    const atividades = (E.data.atividades || {})[temaId] || [];
    const dom = dominioDe()(temaId);
    return `
      <div class="tl-detalhe-topo" style="border-left-color:${materia.cor}">
        <p class="tl-detalhe-meta">${materia.icone} ${esc(materia.nome)} › ${esc(area.nome)} · ${esc(tema.nivel)} ${E.ui.seloDominio(dom)}</p>
        <h2>${esc(tema.titulo)}</h2>
        <p class="tl-detalhe-conceitos">${(tema.conceitos || []).map(esc).join(' · ')}</p>
        ${legado && legado.objetivos_aprendizagem ? `<ul class="tl-objetivos">${legado.objetivos_aprendizagem.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
        <p class="tl-cadeia">Na rede do conhecimento, <strong>${antes.size}</strong> tema(s) levam até aqui e <strong>${depois.size}</strong> tema(s) dependem disto, em ${new Set([...antes, ...depois].map(materiaDe)).size} matéria(s).</p>
      </div>
      <div class="tl-detalhe-colunas">
        <div>
          <h3>Vem antes</h3>
          ${pre.length ? `<ul>${pre.map(p => `<li><a href="#/trilhas/${p.materia.id}/${encodeURIComponent(p.tema.id)}">${esc(p.tema.titulo)}</a> <small class="tl-tipo">pré-requisito na trilha</small></li>`).join('')}</ul>` : ''}
          ${entra.length ? `<ul>${entra.map(l => linhaLigacao(l, 'entra')).join('')}</ul>` : ''}
          ${!pre.length && !entra.length ? '<p class="hint">Ponto de partida: nada vem antes.</p>' : ''}
        </div>
        <div>
          <h3>Leva a</h3>
          ${pos.length ? `<ul>${pos.map(p => `<li><a href="#/trilhas/${p.materia.id}/${encodeURIComponent(p.tema.id)}">${esc(p.tema.titulo)}</a> <small class="tl-tipo">próximo na trilha</small></li>`).join('')}</ul>` : ''}
          ${sai.length ? `<ul>${sai.map(l => linhaLigacao(l, 'sai')).join('')}</ul>` : ''}
          ${!pos.length && !sai.length ? '<p class="hint">Fim desta linha por enquanto.</p>' : ''}
        </div>
      </div>
      ${atividades.length ? `
        <h3>Atividade prática</h3>
        ${atividades.slice(0, 1).map(a => `
          <div class="atividade-card">
            <span class="atividade-tipo">${esc(a.tipo)} · ${esc(a.nivel)}</span>
            <p>${esc(a.enunciado)}</p>
            <details><summary>Ver resposta / explicação</summary>${a.resposta ? `<p><strong>Resposta:</strong> ${esc(a.resposta)}</p>` : ''}<p>${esc(a.explicacao)}</p></details>
          </div>`).join('')}` : ''}
      <div class="acoes-linha">
        <a class="primary-btn" href="#/tema/${encodeURIComponent(temaId)}">📖 Abrir a lição</a>
        <a class="secondary-btn" href="#/teste/${encodeURIComponent(temaId)}">📝 Testar</a>
        <button class="secondary-btn" data-agente-tema="${esc(temaId)}">💬 Estudar com o agente de ${esc(materia.nome)}</button>
        <a class="secondary-btn" href="#/trilhas/${materia.id}/${encodeURIComponent(temaId)}">↔ Ver na linha da matéria</a>
      </div>`;
  }

  function ligarPainel(painel) {
    painel.querySelectorAll('[data-agente-tema]').forEach(b => b.addEventListener('click', () => {
      const ctx = E.data.contexto(b.dataset.agenteTema);
      const g = grafo();
      const pontes = [...(g.entra[ctx.tema.id] || []), ...(g.sai[ctx.tema.id] || [])]
        .map(l => `${E.data.contexto(l.de).tema.titulo} → ${E.data.contexto(l.para).tema.titulo}`).slice(0, 6);
      E.chat.openChat({
        agentId: E.ui.agenteDaMateria(ctx.materia),
        context: `O usuário quer estudar o tema "${ctx.tema.titulo}" (${ctx.materia.nome} › ${ctx.area.nome}, nível ${ctx.tema.nivel}). Conceitos-chave: ${ctx.tema.conceitos.join(', ')}.${pontes.length ? ` Ligações com outros temas: ${pontes.join('; ')}.` : ''}`,
      });
    }));
  }

  // ---------- linha do tempo geral ----------

  function renderGeral(view, { selecionado = null, comNomes = false, filtro = null, tipos = null, passosFoco = 2 } = {}) {
    prepararTela();
    const D = E.data;
    const niveis = D.catalogo.niveis;
    const materias = D.catalogo.materias;
    const g = grafo();
    const dom = dominioDe();
    const tiposAtivos = tipos || new Set(Object.keys(TIPOS));
    const entreMaterias = g.ligacoes.filter(l => materiaDe(l.de) !== materiaDe(l.para));

    view.innerHTML = `
      <div class="page-header">
        <h1>🗺️ Linha do tempo do conhecimento</h1>
        <p class="page-subtitle">Cada linha é uma matéria, do nível Fundamentos ao Especialista. As setas mostram onde um conhecimento é base, é aplicado ou dá contexto a outro, em outra matéria (${entreMaterias.length} ligações). Clique num tema para ver tudo o que leva até ele e tudo o que ele abre; clique no nome de uma matéria para destacar as pontes dela.</p>
      </div>
      <div class="tl-controles">
        <label class="tiny-toggle"><input type="checkbox" id="tl-nomes" ${comNomes ? 'checked' : ''}/> <span>Mostrar nomes dos temas</span></label>
        ${Object.entries(TIPOS).map(([k, t]) => `<label class="tiny-toggle tl-legenda"><input type="checkbox" data-tipo="${k}" ${tiposAtivos.has(k) ? 'checked' : ''}/> <svg width="34" height="8"><line x1="0" y1="4" x2="34" y2="4" stroke="#475569" stroke-width="2" ${t.traco ? `stroke-dasharray="${t.traco}"` : ''}/></svg> <span>${esc(t.nome)}</span></label>`).join('')}
        ${selecionado || filtro ? '<button class="link-btn" id="tl-limpar">Limpar seleção</button>' : ''}
      </div>
      ${selecionado ? `<p class="tl-legenda-foco"><span class="tl-bola tl-bola-antes"></span> leva até o tema <span class="tl-bola tl-bola-sel"></span> tema escolhido <span class="tl-bola tl-bola-depois"></span> depende dele ·
        <label>alcance <select id="tl-passos">${[[1, 'ligação direta'], [2, 'até 2 passos'], [3, 'até 3 passos'], [99, 'cadeia inteira']].map(([v, t]) => `<option value="${v}" ${v === passosFoco ? 'selected' : ''}>${t}</option>`).join('')}</select></label></p>` : ''}
      <div class="tl-scroll">
        <div class="tl-canvas ${comNomes ? 'tl-com-nomes' : ''}" id="tl-canvas">
          <div class="tl-grade" style="grid-template-columns: 190px repeat(${niveis.length}, minmax(${comNomes ? 200 : 120}px, 1fr))">
            <div class="tl-cab"></div>
            ${niveis.map((n, i) => `<div class="tl-cab">${i + 1}. ${esc(n)}</div>`).join('')}
            ${materias.map(m => `
              <a class="tl-rotulo ${filtro === m.id ? 'tl-rotulo-ativo' : ''}" href="#/trilhas/${m.id}" data-materia="${m.id}" style="--cor:${m.cor}" title="Destacar as pontes de ${esc(m.nome)} (clique de novo para abrir a linha da matéria)">
                <span>${m.icone}</span> ${esc(m.nome)}
              </a>
              ${niveis.map(n => `
                <div class="tl-celula" style="--cor:${m.cor}">
                  ${m.areas.flatMap(a => a.temas).filter(t => t.nivel === n).map(t => {
                    const d = dom(t.id);
                    return `<button class="tl-no ${comNomes ? 'tl-no-nome' : ''} ${d != null ? 'tl-no-estudado' : ''}" data-no="${esc(t.id)}" style="--cor:${m.cor}${d != null ? ';--dom:' + E.ui.corNivel(d) : ''}" title="${esc(t.titulo)} · ${esc(m.nome)} · ${esc(n)}">${comNomes ? esc(t.titulo) : ''}</button>`;
                  }).join('')}
                </div>`).join('')}
            `).join('')}
          </div>
          <svg class="tl-svg" id="tl-svg"></svg>
        </div>
      </div>
      <div id="tl-detalhe" class="tl-detalhe ${selecionado ? '' : 'hidden'}"></div>
      <div class="page-note"><p>Os temas ficam na coluna do seu nível e na ordem da trilha da matéria. Temas que você já testou ganham um anel com a cor do seu domínio. A linha de cada matéria, com as áreas separadas, abre com um segundo clique no nome dela.</p></div>
    `;

    const canvas = view.querySelector('#tl-canvas');
    const svg = view.querySelector('#tl-svg');
    let destaque = null;
    if (selecionado && D.indice[selecionado]) {
      const c = cadeia(selecionado, passosFoco);
      destaque = new Set([selecionado, ...c.antes, ...c.depois]);
      canvas.classList.add('tl-focado');
      canvas.querySelectorAll('[data-no]').forEach(n => {
        n.classList.toggle('tl-no-foco', destaque.has(n.dataset.no));
        n.classList.toggle('tl-no-antes', c.antes.has(n.dataset.no));
        n.classList.toggle('tl-no-depois', c.depois.has(n.dataset.no));
        n.classList.toggle('tl-no-sel', n.dataset.no === selecionado);
      });
    } else if (filtro) {
      canvas.classList.add('tl-focado');
      canvas.querySelectorAll('[data-no]').forEach(n => {
        const id = n.dataset.no;
        const toca = materiaDe(id) === filtro
          || (g.sai[id] || []).some(l => materiaDe(l.para) === filtro)
          || (g.entra[id] || []).some(l => materiaDe(l.de) === filtro);
        n.classList.toggle('tl-no-foco', toca);
      });
    }

    function arestas() {
      return entreMaterias
        .filter(l => tiposAtivos.has(l.tipo))
        .map(l => {
          let classe = '';
          if (destaque) classe = destaque.has(l.de) && destaque.has(l.para) ? 'tl-aresta-foco' : 'tl-aresta-apagada';
          else if (filtro) classe = materiaDe(l.de) === filtro || materiaDe(l.para) === filtro ? 'tl-aresta-foco' : 'tl-aresta-apagada';
          return { de: l.de, para: l.para, cor: D.indice[l.de].materia.cor, traco: TIPOS[l.tipo].traco, classe };
        })
        // as destacadas por cima
        .sort((a, b) => (a.classe === 'tl-aresta-foco') - (b.classe === 'tl-aresta-foco'));
    }
    limparAtual = observar(canvas, () => desenhar(canvas, svg, arestas()));

    const estado = () => ({ selecionado, comNomes, filtro, tipos: tiposAtivos, passosFoco });
    const passos = view.querySelector('#tl-passos');
    if (passos) passos.addEventListener('change', () => renderGeral(view, { ...estado(), passosFoco: Number(passos.value) }));
    canvas.querySelectorAll('[data-no]').forEach(n => n.addEventListener('click', () => {
      renderGeral(view, { ...estado(), selecionado: n.dataset.no === selecionado ? null : n.dataset.no, filtro: null });
    }));
    canvas.querySelectorAll('[data-materia]').forEach(a => a.addEventListener('click', e => {
      // primeiro clique destaca a matéria; o segundo (ou Ctrl/Cmd) abre a linha da matéria
      if (e.metaKey || e.ctrlKey || filtro === a.dataset.materia) return;
      e.preventDefault();
      renderGeral(view, { ...estado(), filtro: a.dataset.materia, selecionado: null });
    }));
    view.querySelector('#tl-nomes').addEventListener('change', e => renderGeral(view, { ...estado(), comNomes: e.target.checked }));
    view.querySelectorAll('[data-tipo]').forEach(cb => cb.addEventListener('change', () => {
      const novo = new Set(tiposAtivos);
      if (cb.checked) novo.add(cb.dataset.tipo); else novo.delete(cb.dataset.tipo);
      renderGeral(view, { ...estado(), tipos: novo });
    }));
    const limpar = view.querySelector('#tl-limpar');
    if (limpar) limpar.addEventListener('click', () => renderGeral(view, { ...estado(), selecionado: null, filtro: null }));

    if (selecionado && D.indice[selecionado]) {
      const painel = view.querySelector('#tl-detalhe');
      painel.innerHTML = painelTema(selecionado);
      ligarPainel(painel);
      painel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // ---------- linha do tempo de uma matéria ----------

  function renderMateria(view, materiaId, temaSelecionado = null) {
    prepararTela();
    const D = E.data;
    const m = D.materia(materiaId);
    if (!m) {
      view.innerHTML = `<div class="page-header"><h1>Trilha não encontrada</h1><a href="#/trilhas">← Linha do tempo geral</a></div>`;
      return;
    }
    const niveis = D.catalogo.niveis;
    const g = grafo();
    const dom = dominioDe();
    const temasDaMateria = new Set(m.areas.flatMap(a => a.temas.map(t => t.id)));
    const internas = g.ligacoes.filter(l => temasDaMateria.has(l.de) && temasDaMateria.has(l.para));
    const chegam = g.ligacoes.filter(l => !temasDaMateria.has(l.de) && temasDaMateria.has(l.para));
    const saem = g.ligacoes.filter(l => temasDaMateria.has(l.de) && !temasDaMateria.has(l.para));
    const texto = (D.textosMaterias || {})[m.id];

    // ordem de estudo dentro da área: por nível, mantendo a ordem da trilha
    const ordem = a => a.temas.map((t, i) => ({ t, i }))
      .sort((x, y) => niveis.indexOf(x.t.nivel) - niveis.indexOf(y.t.nivel) || x.i - y.i).map(x => x.t);

    const chip = outroId => {
      const c = D.indice[outroId];
      return c ? `<span class="tl-chip" style="--cor:${c.materia.cor}" title="${esc(c.tema.titulo)} (${esc(c.materia.nome)})">${c.materia.icone}</span>` : '';
    };

    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/trilhas">← Linha do tempo geral</a>
        <h1 style="color:${m.cor}">${m.icone} ${esc(m.nome)}: linha do tempo de estudo</h1>
        ${texto ? `<p class="page-subtitle">${esc(texto.resumo)}</p>` : ''}
        <p class="tl-numeros">${m.areas.length} áreas · ${temasDaMateria.size} temas · ${internas.length} ligações entre áreas · ${chegam.length} chegam de outras matérias · ${saem.length} saem para outras matérias</p>
        <div class="tl-materias-nav">
          ${D.catalogo.materias.map(o => `<a href="#/trilhas/${o.id}" class="${o.id === m.id ? 'ativo' : ''}" style="--cor:${o.cor}" title="${esc(o.nome)}">${o.icone}</a>`).join('')}
          <a class="secondary-btn" href="#/enciclopedia/${m.id}">📚 Abrir ${esc(m.nome)} na enciclopédia</a>
        </div>
      </div>
      <div class="tl-scroll">
        <div class="tl-canvas tl-materia" id="tl-canvas">
          <div class="tl-grade" style="grid-template-columns: 170px repeat(${niveis.length}, minmax(190px, 1fr))">
            <div class="tl-cab"></div>
            ${niveis.map((n, i) => `<div class="tl-cab">${i + 1}. ${esc(n)}</div>`).join('')}
            ${m.areas.map(a => {
              const seq = ordem(a);
              return `
                <div class="tl-rotulo tl-rotulo-area" style="--cor:${m.cor}">${esc(a.nome)}<small>${a.temas.length} temas</small></div>
                ${niveis.map(n => `
                  <div class="tl-celula" style="--cor:${m.cor}">
                    ${seq.filter(t => t.nivel === n).map(t => {
                      const d = dom(t.id);
                      const ent = (g.entra[t.id] || []).filter(l => !temasDaMateria.has(l.de));
                      const sai = (g.sai[t.id] || []).filter(l => !temasDaMateria.has(l.para));
                      return `
                        <button class="tl-pilula ${t.id === temaSelecionado ? 'tl-no-sel' : ''}" data-no="${esc(t.id)}" style="--cor:${m.cor}${d != null ? ';--dom:' + E.ui.corNivel(d) : ''}">
                          <span class="tl-pilula-num">${seq.indexOf(t) + 1}</span>
                          <span class="tl-pilula-titulo">${esc(t.titulo)}</span>
                          ${d != null ? `<span class="tl-pilula-dom" title="Seu domínio">${E.ui.pct(d)}</span>` : ''}
                          ${t.licao ? '<span class="tag tag-licao">lição</span>' : ''}
                          ${ent.length || sai.length ? `<span class="tl-pilula-pontes">${ent.length ? `<span title="Chega de outras matérias">↘ ${ent.map(l => chip(l.de)).join('')}</span>` : ''}${sai.length ? `<span title="Leva a outras matérias">↗ ${sai.map(l => chip(l.para)).join('')}</span>` : ''}</span>` : ''}
                        </button>`;
                    }).join('')}
                  </div>`).join('')}
              `;
            }).join('')}
          </div>
          <svg class="tl-svg" id="tl-svg"></svg>
        </div>
      </div>
      <div class="tl-legenda-linha">
        <span><svg width="34" height="8"><line x1="0" y1="4" x2="34" y2="4" stroke="${m.cor}" stroke-width="3"/></svg> ordem da trilha na área</span>
        ${Object.values(TIPOS).map(t => `<span><svg width="34" height="8"><line x1="0" y1="4" x2="34" y2="4" stroke="#475569" stroke-width="2" ${t.traco ? `stroke-dasharray="${t.traco}"` : ''}/></svg> ${esc(t.nome)} (entre áreas)</span>`).join('')}
        <span>↘ chega de outra matéria · ↗ leva a outra matéria</span>
      </div>
      <div id="tl-detalhe" class="tl-detalhe ${temaSelecionado ? '' : 'hidden'}"></div>
    `;

    const canvas = view.querySelector('#tl-canvas');
    const svg = view.querySelector('#tl-svg');
    function arestas() {
      const lista = [];
      m.areas.forEach(a => {
        const seq = ordem(a);
        for (let i = 1; i < seq.length; i++) {
          lista.push({ de: seq[i - 1].id, para: seq[i].id, cor: m.cor, largura: 3, classe: 'tl-aresta-trilha', trilha: true });
        }
      });
      internas.forEach(l => lista.push({ de: l.de, para: l.para, cor: '#475569', traco: TIPOS[l.tipo].traco, classe: 'tl-aresta-interna' }));
      if (temaSelecionado) {
        lista.forEach(a => { if (a.de === temaSelecionado || a.para === temaSelecionado) a.classe += ' tl-aresta-foco'; });
      }
      return lista;
    }
    limparAtual = observar(canvas, () => desenhar(canvas, svg, arestas()));

    canvas.querySelectorAll('[data-no]').forEach(n => n.addEventListener('click', () => {
      const id = n.dataset.no;
      const desmarcar = id === temaSelecionado;
      history.replaceState(null, '', `#/trilhas/${m.id}${desmarcar ? '' : '/' + encodeURIComponent(id)}`);
      renderMateria(view, m.id, desmarcar ? null : id);
    }));

    if (temaSelecionado && D.indice[temaSelecionado]) {
      const painel = view.querySelector('#tl-detalhe');
      painel.innerHTML = painelTema(temaSelecionado)
        + '<p class="hint"><a href="javascript:void(0)" id="tl-ver-geral">Ver este tema na linha do tempo geral, com toda a cadeia de influências →</a></p>';
      ligarPainel(painel);
      painel.querySelector('#tl-ver-geral').addEventListener('click', () => {
        history.pushState(null, '', '#/trilhas');
        renderGeral(view, { selecionado: temaSelecionado });
      });
    }
  }

  function renderList(view) { renderGeral(view); }

  function renderArea(view, chave, temaId) {
    renderMateria(view, ROTAS_ANTIGAS[chave] || chave, temaId || null);
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.trilhasView = { renderList, renderGeral, renderArea, renderMateria, cadeia, grafo };
})();
