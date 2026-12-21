// Enciclopédia: matérias -> áreas -> temas, e a página de cada tema com sua lição completa.
(function () {
  const E = window.Eschool;
  const esc = s => E.md.esc(s);

  function consolidado() { return E.analise.consolidar(E.store.progresso().tentativas); }

  function renderMaterias(view, { busca = '' } = {}) {
    const cons = consolidado();
    const materias = E.data.catalogo.materias;
    const q = E.quiz.normalizeText(busca);
    const achados = q ? E.data.todosTemas().filter(c =>
      E.quiz.normalizeText(c.tema.titulo + ' ' + c.tema.conceitos.join(' ') + ' ' + c.area.nome + ' ' + c.materia.nome).includes(q)) : [];

    view.innerHTML = `
      <div class="page-header">
        <h1>📚 Enciclopédia</h1>
        <p class="page-subtitle">${materias.length} matérias e ${E.data.todosTemas().length} temas, do básico ao avançado. Cada tema tem lição e teste de conhecimento.</p>
      </div>
      <input id="enc-busca" class="busca" type="search" placeholder="Buscar tema ou conceito (ex.: fotossíntese, Bhaskara, Iluminismo)…" value="${esc(busca)}" />
      ${q ? `
        <div class="resultado-busca">
          ${achados.length ? achados.slice(0, 40).map(c => `
            <a class="tema-linha" href="#/tema/${encodeURIComponent(c.tema.id)}">
              <span>${c.materia.icone} <strong>${esc(c.tema.titulo)}</strong> <small>${esc(c.materia.nome)} › ${esc(c.area.nome)}</small></span>
              <span class="tema-linha-meta">${esc(c.tema.nivel)}</span>
            </a>`).join('') : '<p class="empty-state">Nenhum tema encontrado. Você ainda pode estudar qualquer assunto pelo chat com o tutor.</p>'}
        </div>` : `
        <div class="materias-grid">
          ${materias.map(m => {
            const temas = m.areas.reduce((n, a) => n + a.temas.length, 0);
            const pm = cons.materias[m.id];
            return `
              <a class="materia-card" href="#/enciclopedia/${m.id}" style="border-top-color:${m.cor}">
                <div class="materia-icone">${m.icone}</div>
                <h2>${esc(m.nome)}</h2>
                <p>${m.areas.length} áreas · ${temas} temas</p>
                ${pm ? `<p class="materia-prog">${pm.temas} tema(s) testado(s) · domínio ${E.ui.pct(pm.dominio)}</p>` : ''}
              </a>`;
          }).join('')}
        </div>`}
    `;
    const input = view.querySelector('#enc-busca');
    input.addEventListener('input', () => {
      const pos = input.selectionStart;
      renderMaterias(view, { busca: input.value });
      const novo = view.querySelector('#enc-busca');
      novo.focus(); novo.setSelectionRange(pos, pos);
    });
  }

  function renderMateria(view, materiaId) {
    const m = E.data.materia(materiaId);
    if (!m) { view.innerHTML = `<div class="page-header"><h1>Matéria não encontrada</h1><a href="#/enciclopedia">← Enciclopédia</a></div>`; return; }
    const cons = consolidado();
    const estados = E.store.progresso().temas;
    const gerados = id => !!E.store.licaoGerada(id);
    const texto = (E.data.textosMaterias || {})[m.id];
    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/enciclopedia">← Enciclopédia</a>
        <h1 style="color:${m.cor}">${m.icone} ${esc(m.nome)}</h1>
        <div class="acoes-linha">
          <button class="secondary-btn" id="mat-tutor">💬 Estudar ${esc(m.nome)} com o tutor</button>
          <a class="secondary-btn" href="#/trilhas/${encodeURIComponent(m.id)}">🗺️ Linha do tempo da matéria</a>
        </div>
      </div>
      ${textoMateria(m)}
      ${m.areas.map(a => `
        <section class="area-bloco">
          <h2>${esc(a.nome)}</h2>
          ${texto && texto.areas && texto.areas[a.id] ? `<p class="area-intro">${esc(texto.areas[a.id])}</p>` : ''}
          <div class="temas-lista">
            ${a.temas.map((t, i) => {
              const st = cons.temas[t.id];
              const est = estados[t.id] || {};
              const revisar = est.proxima_revisao && est.proxima_revisao <= Date.now();
              return `
                <a class="tema-linha" href="#/tema/${encodeURIComponent(t.id)}">
                  <span><span class="tema-num">${i + 1}</span> <strong>${esc(t.titulo)}</strong>
                    ${t.licao ? '<span class="tag tag-licao" title="Lição completa escrita">lição</span>' : gerados(t.id) ? '<span class="tag tag-ia" title="Lição gerada por IA e salva">lição IA</span>' : ''}
                    ${revisar ? '<span class="tag tag-revisar">revisar</span>' : ''}
                  </span>
                  <span class="tema-linha-meta">${esc(t.nivel)} ${st ? E.ui.seloDominio(st.dominio) : ''}</span>
                </a>`;
            }).join('')}
          </div>
        </section>`).join('')}
    `;
    view.querySelector('#mat-tutor').addEventListener('click', () => E.chat.openChat({
      agentId: E.ui.agenteDaMateria(m),
      context: `O usuário quer estudar ${m.nome}. Áreas disponíveis na enciclopédia: ${m.areas.map(a => a.nome).join(', ')}.`,
    }));
  }

  /** O que a matéria já tem no Eschool e o que ainda falta. */
  function cobertura(m) {
    const temas = m.areas.flatMap(a => a.temas);
    const escritas = temas.filter(t => t.licao).length;
    const ia = temas.filter(t => !t.licao && E.store.licaoGerada(t.id)).length;
    const atividades = temas.filter(t => ((E.data.atividades || {})[t.id] || []).length).length;
    const verbetes = (E.data.glossario || []).filter(g => g.area === m.nome).length;
    const lig = ((E.data.conexoes && E.data.conexoes.ligacoes) || []);
    const pontes = lig.filter(l => (l.de.split('.')[0] === m.id) !== (l.para.split('.')[0] === m.id)).length;
    const agente = !!E.AGENTS[m.id];
    const item = (ok, txt) => `<span class="${ok ? '' : 'falta'}">${ok ? '✓' : '○'} ${esc(txt)}</span>`;
    return `<div class="cobertura">
      ${item(agente, agente ? `agente de ${m.nome}` : 'sem agente próprio')}
      ${item(escritas === temas.length, `${escritas} de ${temas.length} lições escritas`)}
      ${ia ? item(true, `${ia} lição(ões) gerada(s) por IA neste navegador`) : ''}
      ${item(atividades > 0, `${atividades} tema(s) com atividade pronta`)}
      ${item(verbetes > 0, `${verbetes} verbete(s) no glossário`)}
      ${item(pontes > 0, `${pontes} ligações com outras matérias`)}
    </div>`;
  }

  function textoMateria(m) {
    const t = (E.data.textosMaterias || {})[m.id];
    if (!t) return `<section class="materia-texto">${cobertura(m)}</section>`;
    return `
      <section class="materia-texto" style="border-top:4px solid ${m.cor}">
        <p><strong>${esc(t.resumo)}</strong></p>
        <p>${esc(t.apresentacao)}</p>
        <details>
          <summary>Por que estudar e como estudar ${esc(m.nome)}</summary>
          <h2>Por que estudar</h2><p>${esc(t.por_que)}</p>
          <h2>Como estudar</h2><p>${esc(t.como_estudar)}</p>
          ${(t.referencias || []).length ? `<h2>Obras de referência</h2><ul>${t.referencias.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
        </details>
        <h2>O que já tem nesta matéria</h2>
        ${cobertura(m)}
      </section>`;
  }

  function renderLicao(licao) {
    const secoes = licao.secoes || [];
    const glossario = E.data.glossario || [];
    const noGlossario = termo => glossario.find(g => E.quiz.normalizeText(g.termo) === E.quiz.normalizeText(termo));
    return `
      ${licao.fonte === 'ia' ? `<div class="aviso aviso-ia">🤖 Lição gerada por IA (${esc(licao.modelo || 'modelo')}, ${E.ui.data(licao.gerado_em)}). Confira datas, números e citações importantes em uma fonte de referência.</div>` : ''}
      <p class="licao-resumo">${E.md.inline(licao.resumo || '')}</p>
      ${secoes.length > 2 ? `<nav class="licao-indice"><strong>Nesta lição</strong><ol>${secoes.map((s, i) => `<li><a href="javascript:void(0)" data-secao="${i}">${esc(s.titulo)}</a></li>`).join('')}</ol></nav>` : ''}
      ${secoes.map((s, i) => `<section class="licao-secao" id="secao-${i}"><h2>${esc(s.titulo)}</h2>${E.md.render(s.conteudo)}</section>`).join('')}
      ${(licao.conceitos || []).length ? `
        <section class="licao-secao"><h2>Conceitos-chave</h2>
          <dl class="conceitos">${licao.conceitos.map(c => {
            const g = noGlossario(c.termo);
            return `<dt>${g ? `<a href="#/glossario/${encodeURIComponent(g.id)}">${esc(c.termo)}</a>` : esc(c.termo)}</dt><dd>${E.md.inline(c.definicao)}</dd>`;
          }).join('')}</dl>
        </section>` : ''}
      ${(licao.erros_comuns || []).length ? `<section class="licao-secao"><h2>Erros comuns</h2><ul>${licao.erros_comuns.map(e => `<li>${E.md.inline(e)}</li>`).join('')}</ul></section>` : ''}
      ${(licao.conexoes || []).length ? `<section class="licao-secao"><h2>Conexões</h2><p>${licao.conexoes.map(esc).join(' · ')}</p></section>` : ''}
      ${(licao.para_aprofundar || []).length ? `<section class="licao-secao"><h2>Para aprofundar</h2><ul>${licao.para_aprofundar.map(r => `<li>${esc(r)}</li>`).join('')}</ul></section>` : ''}
    `;
  }

  async function renderTema(view, temaId) {
    const ctx = E.data.contexto(temaId);
    if (!ctx) { view.innerHTML = `<div class="page-header"><h1>Tema não encontrado</h1><a href="#/enciclopedia">← Enciclopédia</a></div>`; return; }
    const { tema, materia, area, ordem } = ctx;
    const hashInicial = location.hash;
    view.innerHTML = `<div class="loading">Carregando lição…</div>`;
    const licao = await E.data.licao(temaId);
    const cons = consolidado().temas[temaId];
    const est = E.store.estadoTema(temaId);
    const banco = await E.data.banco(temaId);
    if (location.hash !== hashInicial) return; // o usuário já navegou para outra tela
    const pre = tema.pre_requisitos.map(id => E.data.contexto(id)).filter(Boolean);
    const proximo = area.temas[ordem + 1];

    view.innerHTML = `
      <article class="tema-pagina">
        <div class="breadcrumb"><a href="#/enciclopedia">Enciclopédia</a> › <a href="#/enciclopedia/${materia.id}">${esc(materia.nome)}</a> › ${esc(area.nome)}</div>
        <header class="tema-cabecalho" style="border-left-color:${materia.cor}">
          <h1>${esc(tema.titulo)}</h1>
          <p class="tema-meta">Nível ${esc(tema.nivel)} ${cons ? E.ui.seloDominio(cons.dominio) : E.ui.seloDominio(null)}
            ${est.proxima_revisao ? ` · próxima revisão: <strong>${E.ui.data(est.proxima_revisao)}</strong>` : ''}</p>
          ${pre.length ? `<p class="tema-pre">Antes deste tema: ${pre.map(p => `<a href="#/tema/${encodeURIComponent(p.tema.id)}">${esc(p.tema.titulo)}</a>`).join(', ')}</p>` : ''}
          <div class="acoes-linha">
            <a class="primary-btn" href="#/teste/${encodeURIComponent(temaId)}">📝 Testar meu conhecimento</a>
            <button class="secondary-btn" id="tema-tutor">💬 Tirar dúvidas com o tutor</button>
            <button class="secondary-btn" id="tema-anotar">✍️ Anotar sobre este tema</button>
          </div>
          <p class="tema-banco">${banco.length} pergunta(s) no banco deste tema${E.ui.temChave() ? ' · a IA pode gerar perguntas novas a cada teste' : ''}.</p>
        </header>
        <div id="licao-corpo">
          ${licao ? renderLicao(licao) : `
            <div class="licao-vazia">
              <h2>Este tema ainda não tem lição escrita</h2>
              <p>Conceitos que a lição deve cobrir: ${tema.conceitos.map(esc).join(', ')}.</p>
              ${E.ui.temChave()
                ? `<button class="primary-btn" id="gerar-licao">✨ Gerar lição completa com IA</button><p class="hint">Leva cerca de 30 a 60 segundos. A lição fica salva neste navegador.</p>`
                : E.ui.avisoChave('Para gerar a lição com IA, configure sua chave da OpenRouter.')}
            </div>`}
        </div>
        <footer class="tema-rodape">
          ${licao ? `<button class="secondary-btn" id="marcar-lida">${est.licao_lida ? '✓ Lida em ' + E.ui.data(est.licao_lida) : 'Marcar lição como lida'}</button>` : ''}
          ${licao && licao.fonte === 'ia' ? `<button class="secondary-btn" id="regerar-licao">↻ Gerar de novo</button>` : ''}
          ${proximo ? `<a class="secondary-btn" href="#/tema/${encodeURIComponent(proximo.id)}">Próximo tema: ${esc(proximo.titulo)} →</a>` : ''}
        </footer>
      </article>
    `;
    E.ui.ligarAvisos(view);
    view.querySelectorAll('[data-secao]').forEach(a => a.addEventListener('click', () => {
      const alvo = view.querySelector('#secao-' + a.dataset.secao);
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth' });
    }));
    view.querySelector('#tema-tutor').addEventListener('click', () => E.chat.openChat({
      agentId: E.ui.agenteDaMateria(materia),
      context: `O usuário está estudando o tema "${tema.titulo}" (${materia.nome} › ${area.nome}, nível ${tema.nivel}). Conceitos-chave: ${tema.conceitos.join(', ')}.${cons ? ` Domínio atual medido nos testes: ${E.ui.pct(cons.dominio)}.` : ''}`,
    }));
    view.querySelector('#tema-anotar').addEventListener('click', () => E.caderno.open({ contexto: E.caderno.contextoAtual() }));
    const lida = view.querySelector('#marcar-lida');
    if (lida) lida.addEventListener('click', () => { E.store.marcarLicaoLida(temaId); renderTema(view, temaId); });

    async function gerar(botao) {
      botao.disabled = true;
      botao.textContent = 'Gerando lição… (pode levar até 1 minuto)';
      try {
        const nova = await E.ia.gerarLicao(ctx);
        E.store.salvarLicaoGerada(temaId, nova);
        renderTema(view, temaId);
      } catch (err) {
        botao.disabled = false;
        botao.textContent = 'Tentar de novo';
        const erro = document.createElement('p');
        erro.className = 'erro';
        erro.textContent = 'Não consegui gerar a lição: ' + (String(err.message).includes('NO_API_KEY') ? 'configure sua chave da OpenRouter.' : err.message);
        botao.after(erro);
      }
    }
    const btnGerar = view.querySelector('#gerar-licao');
    if (btnGerar) btnGerar.addEventListener('click', () => gerar(btnGerar));
    const btnRegerar = view.querySelector('#regerar-licao');
    if (btnRegerar) btnRegerar.addEventListener('click', () => {
      if (!E.ui.temChave()) { E.settings.open(); return; }
      if (confirm('Gerar uma nova versão desta lição? A versão atual será substituída.')) gerar(btnRegerar);
    });
  }

  E.enciclopedia = { renderMaterias, renderMateria, renderTema };
})();
