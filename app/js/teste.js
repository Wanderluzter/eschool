// Tela de teste: configuração, aplicação adaptativa das perguntas, correção e resultado em camadas.
(function () {
  const E = window.Eschool;
  const esc = s => E.md.esc(s);
  let S = null; // estado do teste em andamento

  function novoEstado(temaId) {
    const ctx = E.data.contexto(temaId);
    const dominio = (E.analise.consolidar(E.store.progresso().tentativas).temas[temaId] || {}).dominio;
    return { temaId, ctx, fase: 'config', modo: 'completo', fonte: E.ui.temChave() ? 'ia' : 'banco', pool: [], feitas: [], respostas: [], alvo: E.quiz.dificuldadeInicial(dominio), atual: null, total: 0, inicio: Date.now() };
  }

  async function render(view, temaId) {
    if (!S || S.temaId !== temaId || S.fase === 'resultado') S = novoEstado(temaId);
    if (!S.ctx) { view.innerHTML = `<div class="page-header"><h1>Tema não encontrado</h1><a href="#/enciclopedia">← Enciclopédia</a></div>`; return; }
    S.view = view;
    if (S.fase === 'config') return renderConfig();
    if (S.fase === 'pergunta') return renderPergunta();
    if (S.fase === 'feedback') return renderFeedback();
    return renderConfig();
  }

  function cabecalho() {
    const { tema, materia } = S.ctx;
    return `<div class="breadcrumb"><a href="#/enciclopedia/${materia.id}">${esc(materia.nome)}</a> › <a href="#/tema/${encodeURIComponent(tema.id)}">${esc(tema.titulo)}</a> › Teste</div>`;
  }

  // ---------- Configuração ----------
  async function renderConfig() {
    const v = S.view;
    const banco = await E.data.banco(S.temaId);
    const chave = E.ui.temChave();
    const contagem = modo => banco.filter(q => E.quiz.MODOS[modo].tipos.includes(q.tipo)).length;
    v.innerHTML = `
      ${cabecalho()}
      <div class="page-header"><h1>📝 Testar: ${esc(S.ctx.tema.titulo)}</h1>
        <p class="page-subtitle">As perguntas se ajustam ao seu desempenho: acertou, a próxima fica mais difícil; errou, ela volta um degrau.</p></div>
      <h3>Formato</h3>
      <div class="modos-grid">
        ${Object.entries(E.quiz.MODOS).map(([id, m]) => `
          <button class="modo-card ${S.modo === id ? 'modo-ativo' : ''}" data-modo="${id}">
            <strong>${esc(m.nome)}</strong><span>${esc(m.desc)}</span>
          </button>`).join('')}
      </div>
      <h3>Perguntas</h3>
      <div class="fonte-opcoes">
        <label class="${chave ? '' : 'desabilitado'}"><input type="radio" name="fonte" value="ia" ${S.fonte === 'ia' ? 'checked' : ''} ${chave ? '' : 'disabled'}/> Novas, geradas por IA a partir da lição</label>
        <label><input type="radio" name="fonte" value="banco" ${S.fonte === 'banco' ? 'checked' : ''}/> Do banco do tema (${contagem(S.modo)} disponíveis neste formato)</label>
      </div>
      ${chave ? '' : E.ui.avisoChave('Sem chave da OpenRouter, o teste usa só o banco do tema, e as respostas abertas são corrigidas por autoavaliação.')}
      <p class="hint">Antes de responder cada pergunta, diga o quanto você tem certeza. Isso revela o que você realmente domina, o que acertou no chute e onde há uma ideia errada bem firme.</p>
      <div class="acoes-linha"><button class="primary-btn" id="comecar">Começar teste</button></div>
      <p id="config-erro" class="erro"></p>
    `;
    E.ui.ligarAvisos(v);
    v.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => { S.modo = b.dataset.modo; renderConfig(); }));
    v.querySelectorAll('input[name=fonte]').forEach(r => r.addEventListener('change', () => { S.fonte = r.value; }));
    v.querySelector('#comecar').addEventListener('click', () => iniciar(banco));
  }

  async function iniciar(banco) {
    const v = S.view;
    const cfg = E.quiz.MODOS[S.modo];
    const btn = v.querySelector('#comecar');
    const erro = v.querySelector('#config-erro');
    btn.disabled = true;
    let pool = banco.filter(q => cfg.tipos.includes(q.tipo));
    if (S.fonte === 'ia') {
      btn.textContent = 'Gerando perguntas… (cerca de 30 segundos)';
      try {
        const licao = await E.data.licao(S.temaId);
        const brutas = await E.ia.gerarQuestoes({ ...S.ctx, licao }, {
          n: cfg.pool, tipos: cfg.tipos, minDissertativas: cfg.minDissertativas ? Math.min(cfg.pool, cfg.minDissertativas + 1) : 0,
          evitar: banco.map(q => q.enunciado),
        });
        const novas = brutas.map(q => E.quiz.normalizeQuestion(q, { temaId: S.temaId })).filter(q => q && cfg.tipos.includes(q.tipo));
        if (novas.length) E.store.adicionarAoBanco(S.temaId, novas);
        const ids = new Set(novas.map(q => q.id));
        // As novas vêm primeiro; o banco completa se a IA tiver gerado menos que o necessário.
        pool = novas.length >= cfg.total ? novas : [...novas, ...pool.filter(q => !ids.has(q.id))];
        if (!novas.length) erro.textContent = 'A IA não gerou perguntas válidas; usando o banco do tema.';
      } catch (err) {
        erro.textContent = 'Não consegui gerar perguntas com a IA (' + err.message.slice(0, 160) + '). Usando o banco do tema.';
      }
    }
    if (!pool.length) {
      btn.disabled = false; btn.textContent = 'Começar teste';
      erro.textContent = E.ui.temChave()
        ? 'Não há perguntas disponíveis neste formato. Tente outro formato ou gere perguntas com IA.'
        : 'Este tema ainda não tem banco de perguntas neste formato. Configure sua chave da OpenRouter para gerar perguntas.';
      return;
    }
    Object.assign(S, { pool, feitas: [], respostas: [], total: Math.min(cfg.total, pool.length), inicio: Date.now() });
    proxima();
  }

  function proxima() {
    if (S.feitas.length >= S.total) return finalizar();
    const q = E.quiz.proximaPergunta(S.pool, S.feitas, { alvo: S.alvo, modo: S.modo });
    if (!q) return finalizar();
    S.atual = { q, resposta: null, confianca: null, resultado: null };
    S.fase = 'pergunta';
    renderPergunta();
  }

  // ---------- Pergunta ----------
  function campoResposta(q) {
    switch (q.tipo) {
      case 'multipla_escolha':
        return `<div class="opcoes">${q.opcoes.map((o, i) => `<label class="opcao"><input type="radio" name="resp" value="${i}"/> <span class="letra">${String.fromCharCode(65 + i)}</span> ${E.md.inline(o)}</label>`).join('')}</div>`;
      case 'multipla_resposta':
        return `<p class="hint">Marque todas as alternativas corretas. Marcar uma errada desconta pontos.</p><div class="opcoes">${q.opcoes.map((o, i) => `<label class="opcao"><input type="checkbox" name="resp" value="${i}"/> <span class="letra">${String.fromCharCode(65 + i)}</span> ${E.md.inline(o)}</label>`).join('')}</div>`;
      case 'verdadeiro_falso':
        return `<div class="opcoes opcoes-vf"><label class="opcao"><input type="radio" name="resp" value="true"/> Verdadeiro</label><label class="opcao"><input type="radio" name="resp" value="false"/> Falso</label></div>`;
      case 'resposta_curta':
        return `<input type="text" id="resp-texto" class="resp-curta" placeholder="Sua resposta" autocomplete="off"/>`;
      case 'dissertativa':
        return `<textarea id="resp-texto" class="resp-longa" rows="8" placeholder="Escreva sua resposta com suas palavras. Explique o raciocínio."></textarea>
          <details class="criterios-dica"><summary>Ver critérios de correção</summary><ul>${q.rubrica.map(r => `<li>${esc(r.criterio)}</li>`).join('')}</ul></details>`;
      default: return '';
    }
  }

  function lerResposta(v, q) {
    if (q.tipo === 'multipla_escolha') { const r = v.querySelector('input[name=resp]:checked'); return r ? Number(r.value) : null; }
    if (q.tipo === 'multipla_resposta') { const rs = [...v.querySelectorAll('input[name=resp]:checked')].map(r => Number(r.value)); return rs.length ? rs : null; }
    if (q.tipo === 'verdadeiro_falso') { const r = v.querySelector('input[name=resp]:checked'); return r ? r.value === 'true' : null; }
    const t = v.querySelector('#resp-texto').value.trim();
    return t || null;
  }

  function renderPergunta() {
    const v = S.view;
    const { q } = S.atual;
    const n = S.feitas.length + 1;
    const bloom = E.quiz.BLOOM.find(b => b.id === q.bloom);
    v.innerHTML = `
      ${cabecalho()}
      <div class="teste-topo">
        <span>Pergunta <strong>${n}</strong> de ${S.total}</span>
        <span class="progresso-teste"><span style="width:${((n - 1) / S.total) * 100}%"></span></span>
        <button class="link-btn" id="encerrar">Encerrar teste</button>
      </div>
      <div class="pergunta-card">
        <div class="pergunta-meta">
          <span class="tag">${esc(E.quiz.TIPOS[q.tipo].nome)}</span>
          <span class="tag tag-bloom" title="${esc(bloom.desc)}">${esc(bloom.nome)}</span>
          ${E.ui.dificuldade(q.dificuldade)}
        </div>
        <div class="enunciado">${E.md.render(q.enunciado)}</div>
        ${campoResposta(q)}
        <div class="confianca">
          <span>Quanta certeza você tem?</span>
          ${E.quiz.CONFIANCA.map(c => `<button class="chip ${S.atual.confianca === c.id ? 'chip-active' : ''}" data-conf="${c.id}">${esc(c.nome)}</button>`).join('')}
        </div>
        <div class="acoes-linha"><button class="primary-btn" id="responder" disabled>Responder</button><button class="link-btn" id="pular">Não sei</button></div>
        <p id="pergunta-status" class="hint"></p>
      </div>
    `;
    const btn = v.querySelector('#responder');
    const atualizar = () => { btn.disabled = lerResposta(v, q) == null || !S.atual.confianca; };
    v.querySelectorAll('input, textarea').forEach(el => el.addEventListener('input', atualizar));
    v.querySelectorAll('input').forEach(el => el.addEventListener('change', atualizar));
    v.querySelectorAll('[data-conf]').forEach(b => b.addEventListener('click', () => {
      S.atual.confianca = Number(b.dataset.conf);
      v.querySelectorAll('[data-conf]').forEach(x => x.classList.toggle('chip-active', x === b));
      atualizar();
    }));
    btn.addEventListener('click', () => responder(lerResposta(v, q)));
    v.querySelector('#pular').addEventListener('click', () => { S.atual.confianca = 1; registrar(null, { score: 0, por: 'local' }); });
    v.querySelector('#encerrar').addEventListener('click', () => {
      if (!S.respostas.length) { location.hash = `#/tema/${encodeURIComponent(S.temaId)}`; S = null; return; }
      if (confirm('Encerrar agora e ver o resultado das perguntas já respondidas?')) finalizar();
    });
    const txt = v.querySelector('#resp-texto');
    if (txt) txt.focus();
  }

  async function responder(resposta) {
    const v = S.view;
    const { q } = S.atual;
    const local = E.quiz.gradeLocal(q, resposta);
    if (local.status === 'corrigida') return registrar(resposta, { score: local.score, por: 'local' });
    const status = v.querySelector('#pergunta-status');
    v.querySelector('#responder').disabled = true;
    if (E.ui.temChave()) {
      status.textContent = 'Corrigindo com IA…';
      try {
        const r = q.tipo === 'dissertativa'
          ? await E.ia.corrigirDissertativa(q, resposta, S.ctx)
          : await E.ia.corrigirCurta(q, resposta, S.ctx);
        return registrar(resposta, { ...r, por: 'ia' });
      } catch (err) {
        status.textContent = 'A correção por IA falhou (' + err.message.slice(0, 120) + '). Faça a autoavaliação abaixo.';
      }
    }
    renderAutoavaliacao(resposta);
  }

  function renderAutoavaliacao(resposta) {
    const v = S.view;
    const { q } = S.atual;
    const card = v.querySelector('.pergunta-card');
    const bloco = document.createElement('div');
    bloco.className = 'autoavaliacao';
    if (q.tipo === 'dissertativa') {
      bloco.innerHTML = `
        <h3>Autoavaliação</h3>
        <p><strong>Resposta modelo:</strong></p><div class="gabarito">${E.md.render(q.resposta_esperada)}</div>
        <p>Compare com a sua e dê uma nota de 0 a 4 para cada critério:</p>
        ${q.rubrica.map((r, i) => `
          <div class="rubrica-linha"><span>${esc(r.criterio)}</span>
            <select data-crit="${i}">${[0, 1, 2, 3, 4].map(n => `<option value="${n}">${n} · ${['ausente', 'insuficiente', 'parcial', 'bom', 'completo'][n]}</option>`).join('')}</select>
          </div>`).join('')}
        <button class="primary-btn" id="auto-ok">Confirmar avaliação</button>`;
      card.appendChild(bloco);
      bloco.querySelector('#auto-ok').addEventListener('click', () => {
        const notas = [...bloco.querySelectorAll('[data-crit]')].map(s => Number(s.value));
        registrar(resposta, {
          score: E.quiz.scoreRubrica(q.rubrica, notas), por: 'autoavaliacao',
          criterios: q.rubrica.map((r, i) => ({ ...r, nota: notas[i], comentario: '' })),
        });
      });
    } else {
      bloco.innerHTML = `
        <h3>Confira</h3><p>Gabarito: <strong>${esc(q.resposta_esperada)}</strong></p><p>Sua resposta está certa?</p>
        <div class="acoes-linha"><button class="secondary-btn" data-auto="1">Certa</button><button class="secondary-btn" data-auto="0.5">Parcial</button><button class="secondary-btn" data-auto="0">Errada</button></div>`;
      card.appendChild(bloco);
      bloco.querySelectorAll('[data-auto]').forEach(b => b.addEventListener('click', () => registrar(resposta, { score: Number(b.dataset.auto), por: 'autoavaliacao' })));
    }
    bloco.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function respostaTexto(q, resposta) {
    if (resposta == null) return '(não respondeu)';
    if (q.tipo === 'multipla_escolha') return q.opcoes[resposta];
    if (q.tipo === 'multipla_resposta') return resposta.map(i => q.opcoes[i]).join(' · ');
    if (q.tipo === 'verdadeiro_falso') return resposta ? 'Verdadeiro' : 'Falso';
    return String(resposta);
  }

  function registrar(resposta, resultado) {
    const { q, confianca } = S.atual;
    S.atual.resposta = resposta;
    S.atual.resultado = resultado;
    S.feitas.push(q);
    S.respostas.push({
      qid: q.id, tipo: q.tipo, bloom: q.bloom, dificuldade: q.dificuldade, conceitos: q.conceitos,
      score: resultado.score, confianca: confianca || 2, corrigidaPor: resultado.por,
      enunciado: q.enunciado.slice(0, 240), resposta: respostaTexto(q, resposta).slice(0, 400), gabarito: String(E.quiz.gabaritoTexto(q)).slice(0, 240),
    });
    S.alvo = E.quiz.ajustarAlvo(S.alvo, resultado.score);
    S.fase = 'feedback';
    renderFeedback();
  }

  // ---------- Feedback de cada pergunta ----------
  function renderFeedback() {
    const v = S.view;
    const { q, resposta, resultado } = S.atual;
    const s = resultado.score;
    const classe = s >= E.quiz.LIMIAR_ACERTO ? 'ok' : s >= 0.4 ? 'parcial' : 'erro';
    const titulo = { ok: 'Correta', parcial: 'Parcialmente correta', erro: resposta == null ? 'Sem resposta' : 'Incorreta' }[classe];
    const ultima = S.feitas.length >= S.total;
    v.innerHTML = `
      ${cabecalho()}
      <div class="teste-topo"><span>Pergunta <strong>${S.feitas.length}</strong> de ${S.total}</span>
        <span class="progresso-teste"><span style="width:${(S.feitas.length / S.total) * 100}%"></span></span></div>
      <div class="pergunta-card">
        <div class="enunciado">${E.md.render(q.enunciado)}</div>
        <div class="veredito veredito-${classe}">${titulo} · ${E.ui.pct(s)}${resultado.por === 'ia' ? ' <small>(corrigida por IA)</small>' : resultado.por === 'autoavaliacao' ? ' <small>(autoavaliação)</small>' : ''}</div>
        <p><strong>Sua resposta:</strong> ${esc(respostaTexto(q, resposta))}</p>
        ${q.tipo !== 'dissertativa' ? `<p><strong>Gabarito:</strong> ${esc(E.quiz.gabaritoTexto(q))}</p>` : `<details ${classe !== 'ok' ? 'open' : ''}><summary>Resposta modelo</summary><div class="gabarito">${E.md.render(q.resposta_esperada)}</div></details>`}
        ${resultado.criterios ? `<table class="rubrica-tabela"><thead><tr><th>Critério</th><th>Nota</th><th>Comentário</th></tr></thead><tbody>
          ${resultado.criterios.map(c => `<tr><td>${esc(c.criterio)}</td><td>${c.nota}/4</td><td>${esc(c.comentario)}</td></tr>`).join('')}</tbody></table>` : ''}
        ${resultado.feedback ? `<p class="feedback-ia">${esc(resultado.feedback)}</p>` : ''}
        ${(resultado.equivocos || []).length ? `<p><strong>Equívocos na sua resposta:</strong> ${resultado.equivocos.map(esc).join('; ')}</p>` : ''}
        ${(resultado.lacunas || []).length ? `<p><strong>O que faltou:</strong> ${resultado.lacunas.map(esc).join('; ')}</p>` : ''}
        ${q.explicacao ? `<div class="explicacao"><strong>Explicação:</strong> ${E.md.inline(q.explicacao)}</div>` : ''}
        ${S.atual.confianca === 3 && classe === 'erro' ? `<p class="alerta-equivoco">⚠️ Você tinha certeza e errou. Esse é o tipo de erro mais importante de revisar.</p>` : ''}
        <div class="acoes-linha"><button class="primary-btn" id="seguir">${ultima ? 'Ver resultado' : 'Próxima pergunta'}</button></div>
      </div>`;
    v.querySelector('#seguir').addEventListener('click', proxima);
  }

  // ---------- Resultado em camadas ----------
  function finalizar() {
    const respostas = S.respostas;
    if (!respostas.length) { location.hash = `#/tema/${encodeURIComponent(S.temaId)}`; return; }
    const an = E.analise.analisarTentativa(respostas);
    const tentativa = {
      id: 't_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      temaId: S.temaId, materiaId: S.ctx.materia.id, data: Date.now(), duracao: Date.now() - S.inicio,
      modo: S.modo, fonte: S.fonte, nota: an.nota, respostas,
    };
    const prog = E.store.registrarTentativa(tentativa);
    S.fase = 'resultado';
    renderResultado(an, tentativa, prog);
  }

  function renderResultado(an, tentativa, prog) {
    const v = S.view;
    const est = prog.temas[S.temaId];
    const historico = prog.tentativas.filter(t => t.temaId === S.temaId);
    const c = an.calibracao.contagem;
    v.innerHTML = `
      ${cabecalho()}
      <div class="resultado-topo">
        <div class="nota-grande" style="color:${E.ui.corNivel(an.nota)}">${E.ui.pct(an.nota)}</div>
        <div><h1>${esc(an.nivel.nome)}</h1><p>${tentativa.respostas.length} pergunta(s) · ${esc(E.quiz.MODOS[tentativa.modo].nome)} · ${Math.max(1, Math.round(tentativa.duracao / 60000))} min</p></div>
      </div>

      <section class="camada"><h2>O que fazer agora</h2><ul class="recs">${an.recomendacoes.map(r => `<li>${esc(r)}</li>`).join('')}</ul></section>

      <div class="camadas-grid">
        <section class="camada"><h2><span class="camada-n">1</span> Nota por tipo de pergunta</h2>
          ${an.tipos.map(t => E.ui.barra(t.score, { rotulo: t.nome, detalhe: `${t.n} pergunta(s)` })).join('')}</section>

        <section class="camada"><h2><span class="camada-n">2</span> Domínio por conceito</h2>
          ${an.conceitos.length ? an.conceitos.map(k => E.ui.barra(k.score, { rotulo: k.rotulo, detalhe: `${k.n}x` })).join('') : '<p class="hint">As perguntas deste teste não indicaram conceitos.</p>'}</section>

        <section class="camada"><h2><span class="camada-n">3</span> Nível de raciocínio</h2>
          <p class="hint">Da memória à criação (taxonomia de Bloom). ${an.teto ? `Seu teto neste teste: <strong>${esc(an.teto.nome)}</strong>.` : 'Nenhum nível atingiu 70% ainda.'}</p>
          ${an.bloom.map(b => E.ui.barra(b.n ? b.score : null, { rotulo: b.nome, detalhe: b.n ? `${b.n}x` : 'não medido' })).join('')}</section>

        <section class="camada"><h2><span class="camada-n">4</span> Confiança x acerto</h2>
          <div class="quadrantes">
            <div class="quad quad-dominio"><strong>${c.dominio}</strong><span>Domínio</span><small>acertou com segurança</small></div>
            <div class="quad quad-fragil"><strong>${c.fragil}</strong><span>Acerto frágil</span><small>acertou no chute</small></div>
            <div class="quad quad-lacuna"><strong>${c.lacuna}</strong><span>Lacuna</span><small>errou e sabia que não sabia</small></div>
            <div class="quad quad-equivoco"><strong>${c.equivoco}</strong><span>Erro convicto</span><small>errou tendo certeza</small></div>
          </div>
          <p>${esc(an.calibracao.leitura)}</p>
          ${an.calibracao.equivocos.length ? `<details open><summary>Erros convictos para revisar</summary><ul>${an.calibracao.equivocos.map(r => `<li>${esc(r.enunciado)}<br/><small>Você: ${esc(r.resposta)} · Certo: ${esc(r.gabarito)}</small></li>`).join('')}</ul></details>` : ''}
        </section>

        <section class="camada"><h2><span class="camada-n">5</span> Evolução e revisão</h2>
          <p>Próxima revisão deste tema: <strong>${E.ui.data(est.proxima_revisao)}</strong> <small>(caixa ${est.caixa} de ${E.analise.INTERVALOS_DIAS.length}: quanto mais você acerta, mais espaçadas ficam as revisões)</small></p>
          <div class="historico">${historico.slice(-10).map(t => `<div class="hist-barra" title="${E.ui.data(t.data)}: ${E.ui.pct(t.nota)}"><span style="height:${Math.max(4, (t.nota || 0) * 100)}%;background:${E.ui.corNivel(t.nota)}"></span></div>`).join('')}</div>
          <p class="hint">${historico.length} teste(s) neste tema.</p>
        </section>
      </div>

      <div class="acoes-linha">
        <button class="primary-btn" id="refazer">Fazer outro teste</button>
        <a class="secondary-btn" href="#/tema/${encodeURIComponent(S.temaId)}">Voltar à lição</a>
        <button class="secondary-btn" id="tutor-resultado">💬 Revisar os erros com o tutor</button>
        <a class="secondary-btn" href="#/progresso">Ver meu progresso</a>
      </div>`;
    const temaId = S.temaId;
    v.querySelector('#refazer').addEventListener('click', () => { S = novoEstado(temaId); S.view = v; renderConfig(); });
    v.querySelector('#tutor-resultado').addEventListener('click', () => {
      const erros = tentativa.respostas.filter(r => r.score < E.quiz.LIMIAR_ACERTO).slice(0, 6)
        .map(r => `- "${r.enunciado}" | resposta do aluno: "${r.resposta}" | gabarito: "${r.gabarito}"${r.confianca === 3 ? ' (tinha certeza)' : ''}`).join('\n');
      E.chat.openChat({
        agentId: E.ui.agenteDaMateria(S.ctx.materia),
        context: `O usuário acabou de fazer um teste sobre "${S.ctx.tema.titulo}" e tirou ${E.ui.pct(an.nota)}. Conceitos mais fracos: ${an.conceitos.filter(k => k.score < 0.6).map(k => k.rotulo).join(', ') || 'nenhum'}. Questões erradas:\n${erros || 'nenhuma'}\nAjude-o a entender os erros, começando pelos que ele tinha certeza.`,
      });
    });
  }

  E.teste = { render };
})();
