// Tela do Desafio: desafio do dia (10 perguntas sorteadas, conta para a sequência de dias)
// e modo infinito (perguntas sob demanda até você parar, sem sequência).
// As perguntas vêm só dos temas que você já estudou; as regras ficam em desafio-core.js.
(function () {
  const E = window.Eschool;
  const C = () => E.desafioCore;
  const esc = s => E.md.esc(s);
  let S = null; // rodada em andamento: { modo: 'diario' | 'infinito', view, atual, ... }

  // ---------- Dados ----------

  function estudados() { return C().temasEstudados(E.store.progresso()).filter(id => E.data.contexto(id)); }

  async function coletarBancos(temaIds) {
    const pares = await Promise.all(temaIds.map(async id => {
      const qs = await E.data.banco(id);
      return [id, qs.filter(q => C().TIPOS.includes(q.tipo)).map(q => ({ ...q, temaId: id }))];
    }));
    return Object.fromEntries(pares);
  }

  /** Pede à IA perguntas novas para os temas com menos perguntas prontas e guarda no banco de cada um. */
  async function gerarComIA(bancos, falta, { maxTemas = 2 } = {}) {
    const alvos = Object.entries(bancos).sort((a, b) => a[1].length - b[1].length).slice(0, maxTemas);
    if (!alvos.length) return { novas: [], erros: [] };
    const porTema = Math.max(4, Math.ceil(falta / alvos.length) + 1);
    const res = await Promise.allSettled(alvos.map(async ([temaId, qs]) => {
      const ctx = E.data.contexto(temaId);
      const licao = await E.data.licao(temaId);
      const brutas = await E.ia.gerarQuestoes({ ...ctx, licao }, { n: porTema, tipos: C().TIPOS, evitar: qs.map(q => q.enunciado) });
      const novas = brutas.map(q => E.quiz.normalizeQuestion(q, { temaId })).filter(q => q && C().TIPOS.includes(q.tipo));
      if (novas.length) E.store.adicionarAoBanco(temaId, novas);
      return novas.map(q => ({ ...q, temaId }));
    }));
    return {
      novas: res.filter(r => r.status === 'fulfilled').flatMap(r => r.value),
      erros: res.filter(r => r.status === 'rejected').map(r => String(r.reason && r.reason.message || r.reason)),
    };
  }

  function nomeTema(id) { const c = E.data.contexto(id); return c ? c.tema.titulo : id; }

  // ---------- Página inicial do Desafio ----------

  async function renderHub(view) {
    const temas = estudados();
    const est = E.store.desafio();
    const hoje = C().diaLocal();
    const streak = C().streakAtual(est.streak, hoje);
    const d = est.diario && est.diario.dia === hoje ? est.diario : null;
    const chave = E.ui.temChave();

    const cabecalho = `
      <div class="page-header"><h1>🔥 Desafio</h1>
        <p class="page-subtitle">Perguntas sorteadas dos temas que você já estudou, para o conhecimento não se perder. O desafio do dia tem ${C().TAMANHO_DIARIO} perguntas e conta para a sua sequência de dias. O modo infinito vai até você parar e não conta para a sequência.</p></div>`;

    if (!temas.length) {
      view.innerHTML = `${cabecalho}
        <div class="licao-vazia"><h2>Nenhum tema estudado ainda</h2>
          <p>O desafio só pergunta sobre o que você já estudou. Abra um tema na <a href="#/enciclopedia">Enciclopédia</a> e marque a lição como lida, ou faça um teste. O tema entra no sorteio na hora.</p></div>`;
      return;
    }

    view.innerHTML = `${cabecalho}<div class="loading">Juntando as perguntas dos seus temas…</div>`;
    const bancos = await coletarBancos(temas);
    if (!view.isConnected || !location.hash.startsWith('#/desafio')) return;
    const total = Object.values(bancos).reduce((n, qs) => n + qs.length, 0);
    const semPerguntas = temas.filter(id => !bancos[id].length);
    const porMateria = new Map();
    temas.forEach(id => {
      const m = E.data.contexto(id).materia;
      if (!porMateria.has(m.id)) porMateria.set(m.id, { m, temas: [] });
      porMateria.get(m.id).temas.push(id);
    });

    let status, botao;
    if (d && d.concluido) {
      status = `Feito hoje: <strong>${E.ui.pct(d.nota)}</strong> (${d.respostas.filter(r => r.score >= E.quiz.LIMIAR_ACERTO).length} de ${d.respostas.length} certas). Volte amanhã para manter a sequência.`;
      botao = `<a class="secondary-btn" href="#/desafio/diario">Ver o resultado de hoje</a>`;
    } else if (d && d.respostas.length) {
      status = `Em andamento: ${d.respostas.length} de ${d.questoes.length} respondidas.`;
      botao = `<a class="primary-btn" href="#/desafio/diario">Continuar o desafio</a>`;
    } else {
      status = streak ? `Faça o de hoje para chegar a ${streak + 1} dia(s) seguidos.` : 'Faça o de hoje para começar uma sequência.';
      botao = `<a class="primary-btn" href="#/desafio/diario">Começar o desafio do dia</a>`;
    }

    view.innerHTML = `${cabecalho}
      <div class="desafio-cards">
        <section class="desafio-card desafio-card-diario">
          <div class="desafio-card-topo"><h2>Desafio do dia</h2>
            <span class="streak-selo ${streak ? '' : 'streak-apagado'}" title="Sequência de dias com o desafio feito">🔥 ${streak} ${streak === 1 ? 'dia' : 'dias'}</span></div>
          <p>${C().TAMANHO_DIARIO} perguntas sorteadas uma vez por dia, revezando entre os seus temas.</p>
          <p class="hint">${status}</p>
          <div class="dias-faixa" aria-label="Últimos 14 dias">
            ${C().diasRecentes(est.historico, hoje, 14).map(x => `<span class="dia-quad ${x.feito ? 'dia-feito' : ''} ${x.hoje ? 'dia-hoje' : ''}" title="${esc(x.dia.split('-').reverse().join('/'))}${x.feito ? ': ' + E.ui.pct(x.nota) : ': não feito'}"></span>`).join('')}
          </div>
          <p class="hint">Melhor sequência: ${est.streak.melhor} ${est.streak.melhor === 1 ? 'dia' : 'dias'}.</p>
          <div class="acoes-linha">${botao}</div>
        </section>
        <section class="desafio-card">
          <div class="desafio-card-topo"><h2>Modo infinito</h2><span class="tag">sem sequência</span></div>
          <p>Uma pergunta atrás da outra, dos mesmos temas, até você decidir parar.${chave ? ' Quando as perguntas prontas acabam, a IA gera mais.' : ''}</p>
          <p class="hint">Recorde de acertos seguidos: ${est.infinito.melhorSequencia}.</p>
          <div class="acoes-linha"><a class="secondary-btn" href="#/desafio/infinito">Jogar o modo infinito</a></div>
        </section>
      </div>

      ${!total && !chave ? E.ui.avisoChave('Os temas que você estudou ainda não têm perguntas objetivas prontas. Com uma chave da OpenRouter, a IA gera as perguntas na hora.') : ''}
      ${total && total < C().TAMANHO_DIARIO && !chave ? E.ui.avisoChave(`Seus temas têm só ${total} pergunta(s) objetiva(s) pronta(s), então o desafio do dia terá ${total}. Com uma chave da OpenRouter, a IA completa as ${C().TAMANHO_DIARIO}.`) : ''}

      <section class="camada">
        <h2>Temas no sorteio</h2>
        <p class="hint">${temas.length} tema(s) estudado(s), com ${total} pergunta(s) objetiva(s) pronta(s). Entram as lições lidas e os temas já testados.</p>
        ${[...porMateria.values()].map(({ m, temas: ts }) => `
          <div class="desafio-materia"><strong>${m.icone} ${esc(m.nome)}</strong>
            <span>${ts.map(id => `<a href="#/tema/${encodeURIComponent(id)}">${esc(nomeTema(id))}</a> <small>(${bancos[id].length})</small>`).join(', ')}</span></div>`).join('')}
        ${semPerguntas.length ? `<p class="hint">${semPerguntas.length} tema(s) ainda sem perguntas objetivas prontas${chave ? ': a IA gera quando faltar.' : '.'}</p>` : ''}
      </section>
    `;
    E.ui.ligarAvisos(view);
  }

  // ---------- Desafio do dia ----------

  async function abrirDiario(view) {
    const hoje = C().diaLocal();
    let est = E.store.desafio();
    if (!est.diario || est.diario.dia !== hoje) {
      const temas = estudados();
      if (!temas.length) { location.hash = '#/desafio'; return; }
      view.innerHTML = `<div class="loading">Sorteando as perguntas de hoje…</div>`;
      let bancos = await coletarBancos(temas);
      const ontem = est.diario && est.diario.dia === C().deslocarDia(hoje, -1) ? new Set(est.diario.questoes.map(q => q.id)) : new Set();
      let qs = C().montarSorteio(bancos, C().TAMANHO_DIARIO, { evitar: ontem });
      let aviso = '';
      if (qs.length < C().TAMANHO_DIARIO && E.ui.temChave()) {
        view.innerHTML = `<div class="loading">Gerando perguntas com IA para completar o desafio… (cerca de 30 segundos)</div>`;
        const r = await gerarComIA(bancos, C().TAMANHO_DIARIO - qs.length);
        if (r.erros.length) aviso = 'A IA não conseguiu gerar todas as perguntas, então o desafio de hoje ficou menor.';
        bancos = await coletarBancos(temas);
        qs = C().montarSorteio(bancos, C().TAMANHO_DIARIO, { evitar: ontem });
      }
      if (!location.hash.startsWith('#/desafio/diario')) return;
      if (!qs.length) {
        view.innerHTML = `<div class="page-header"><h1>🔥 Desafio do dia</h1></div>
          <div class="licao-vazia"><h2>Sem perguntas para sortear</h2>
          <p>Os temas que você estudou ainda não têm perguntas objetivas prontas. ${E.ui.temChave() ? 'A IA também não conseguiu gerar agora; tente de novo daqui a pouco.' : 'Configure sua chave da OpenRouter para a IA gerar as perguntas.'}</p>
          <p><a href="#/desafio">← Voltar ao Desafio</a></p></div>`;
        return;
      }
      est = E.store.desafio(); // relê: outra aba pode ter mexido enquanto sorteava
      if (!est.diario || est.diario.dia !== hoje) {
        est.diario = { dia: hoje, questoes: qs, respostas: [], concluido: false, inicio: Date.now(), aviso };
        E.store.salvarDesafio(est);
      }
    }
    if (est.diario.concluido) return renderResultadoDiario(view, est);
    S = { modo: 'diario', view, atual: null };
    proximaDiario();
  }

  function proximaDiario() {
    const d = E.store.desafio().diario;
    // virou o dia antes de começar: volta para sortear o desafio novo
    if (!d || (d.dia !== C().diaLocal() && !d.respostas.length)) { location.hash = '#/desafio'; return; }
    if (d.respostas.length >= d.questoes.length) return concluirDiario();
    S.atual = { q: d.questoes[d.respostas.length], confianca: null };
    renderPergunta();
  }

  function concluirDiario() {
    const est = E.store.desafio();
    const d = est.diario;
    if (!d.concluido) {
      d.concluido = true;
      d.fim = Date.now();
      d.nota = Math.round((d.respostas.reduce((s, r) => s + (r.score || 0), 0) / d.respostas.length) * 100) / 100;
      est.streak = C().registrarDia(est.streak, d.dia);
      est.historico = [...est.historico.filter(h => h.dia !== d.dia), { dia: d.dia, nota: d.nota, n: d.respostas.length }].slice(-C().MAX_HISTORICO);
      E.store.salvarDesafio(est);
      registrarNoProgresso(d.respostas, 'desafio');
    }
    const view = S.view;
    S = null;
    renderResultadoDiario(view, est);
  }

  function renderResultadoDiario(view, est) {
    const d = est.diario;
    const hoje = C().diaLocal();
    const streak = C().streakAtual(est.streak, hoje);
    const certas = d.respostas.filter(r => r.score >= E.quiz.LIMIAR_ACERTO).length;
    const recorde = streak > 1 && streak >= est.streak.melhor;
    view.innerHTML = `
      <div class="breadcrumb"><a href="#/desafio">Desafio</a> › Desafio do dia</div>
      <div class="resultado-topo">
        <div class="nota-grande" style="color:${E.ui.corNivel(d.nota)}">${E.ui.pct(d.nota)}</div>
        <div><h1>${certas} de ${d.respostas.length} certas</h1>
          <p><span class="streak-selo">🔥 ${streak} ${streak === 1 ? 'dia' : 'dias'}</span> ${recorde ? 'Sua melhor sequência até agora.' : streak === 1 ? 'Sequência começada. Volte amanhã para continuar.' : 'Volte amanhã para continuar a sequência.'}</p></div>
      </div>
      ${d.aviso ? `<p class="aviso">${esc(d.aviso)}</p>` : ''}
      <section class="camada"><h2>As perguntas de hoje</h2>
        ${d.respostas.map(r => `
          <div class="tema-linha desafio-revisao">
            <span>${r.score >= E.quiz.LIMIAR_ACERTO ? '✅' : '❌'} ${esc(r.enunciado.slice(0, 140))}${r.enunciado.length > 140 ? '…' : ''}
              <small>${r.score >= E.quiz.LIMIAR_ACERTO ? '' : `Certo: ${esc(r.gabarito)} · `}<a href="#/tema/${encodeURIComponent(r.temaId)}">${esc(nomeTema(r.temaId))}</a></small></span>
          </div>`).join('')}
      </section>
      <p class="hint">As respostas entram no domínio de cada tema em Progresso. A revisão espaçada dos temas não muda por causa do desafio.</p>
      <div class="acoes-linha">
        <a class="primary-btn" href="#/desafio/infinito">Continuar no modo infinito</a>
        <a class="secondary-btn" href="#/desafio">Voltar ao Desafio</a>
        <a class="secondary-btn" href="#/progresso">Ver meu progresso</a>
      </div>`;
  }

  // ---------- Modo infinito ----------

  async function abrirInfinito(view) {
    const temas = estudados();
    if (!temas.length) { location.hash = '#/desafio'; return; }
    view.innerHTML = `<div class="loading">Embaralhando as perguntas dos seus temas…</div>`;
    const bancos = await coletarBancos(temas);
    if (!location.hash.startsWith('#/desafio/infinito')) return;
    S = { modo: 'infinito', view, temas, bancos, fila: C().montarSorteio(bancos, Infinity), pendentes: [], respondidas: 0, certas: 0, seq: 0, melhorSeq: 0, gerando: null, aviso: '', atual: null };
    await proximaInfinito();
  }

  /** Busca mais perguntas com IA em segundo plano, antes que a fila acabe. */
  function reabastecer() {
    if (S.gerando || !E.ui.temChave()) return S.gerando;
    const rodada = S;
    const ids = C().embaralhar(rodada.temas).slice(0, 1);
    const bancos = Object.fromEntries(ids.map(id => [id, rodada.bancos[id]]));
    rodada.gerando = gerarComIA(bancos, 6, { maxTemas: 1 }).then(r => {
      r.novas.forEach(q => rodada.bancos[q.temaId].push(q));
      rodada.fila.push(...C().embaralhar(r.novas));
      if (!r.novas.length) rodada.falhouIA = true;
    }).catch(() => { rodada.falhouIA = true; }).finally(() => { rodada.gerando = null; });
    return rodada.gerando;
  }

  async function proximaInfinito() {
    const rodada = S;
    if (rodada.fila.length <= 2 && !rodada.falhouIA) reabastecer();
    if (!rodada.fila.length && rodada.gerando) {
      rodada.view.innerHTML = `<div class="loading">Gerando mais perguntas com IA…</div>`;
      await rodada.gerando;
      if (S !== rodada) return;
    }
    if (!rodada.fila.length) {
      // sem IA (ou a IA falhou): as perguntas voltam embaralhadas
      rodada.fila = C().montarSorteio(rodada.bancos, Infinity);
      if (!rodada.fila.length) return finalizarInfinito();
      rodada.aviso = E.ui.temChave()
        ? 'A IA não gerou perguntas novas agora, então as perguntas que você já viu voltaram, embaralhadas.'
        : 'Você já viu todas as perguntas prontas dos seus temas. Elas voltam embaralhadas. Com uma chave da OpenRouter, a IA gera perguntas novas.';
    }
    rodada.atual = { q: rodada.fila.shift(), confianca: null };
    renderPergunta();
  }

  /** Grava no Progresso o que foi respondido no modo infinito e ainda não foi gravado. */
  function salvarInfinito() {
    if (!S || S.modo !== 'infinito') return;
    if (S.pendentes.length) registrarNoProgresso(S.pendentes, 'infinito');
    S.pendentes = [];
    const est = E.store.desafio();
    est.infinito.melhorSequencia = Math.max(est.infinito.melhorSequencia, S.melhorSeq);
    est.infinito.respondidas += S.respondidas - (S.contadas || 0);
    S.contadas = S.respondidas;
    E.store.salvarDesafio(est);
  }

  function finalizarInfinito() {
    salvarInfinito();
    const r = S;
    S = null;
    const est = E.store.desafio();
    const v = r.view;
    v.innerHTML = `
      <div class="breadcrumb"><a href="#/desafio">Desafio</a> › Modo infinito</div>
      <div class="resultado-topo">
        <div class="nota-grande" style="color:${E.ui.corNivel(r.respondidas ? r.certas / r.respondidas : null)}">${r.respondidas ? E.ui.pct(r.certas / r.respondidas) : '–'}</div>
        <div><h1>${r.certas} de ${r.respondidas} certas</h1>
          <p>Melhor sequência de acertos nesta rodada: ${r.melhorSeq}. Seu recorde: ${est.infinito.melhorSequencia}.</p></div>
      </div>
      ${r.respondidas ? '<p class="hint">As respostas entram no domínio de cada tema em Progresso. O modo infinito não conta para a sequência de dias.</p>' : ''}
      <div class="acoes-linha">
        <a class="primary-btn" href="#/desafio/infinito" id="de-novo">Jogar de novo</a>
        <a class="secondary-btn" href="#/desafio">Voltar ao Desafio</a>
        <a class="secondary-btn" href="#/progresso">Ver meu progresso</a>
      </div>`;
    // o link aponta para a mesma rota em que já estamos, então reabre na mão
    v.querySelector('#de-novo').addEventListener('click', e => { e.preventDefault(); abrirInfinito(v); });
  }

  // ---------- Pergunta e correção (as duas modalidades) ----------

  function campoResposta(q) {
    switch (q.tipo) {
      case 'multipla_escolha':
        return `<div class="opcoes">${q.opcoes.map((o, i) => `<label class="opcao"><input type="radio" name="resp" value="${i}"/> <span class="letra">${String.fromCharCode(65 + i)}</span> ${E.md.inline(o)}</label>`).join('')}</div>`;
      case 'multipla_resposta':
        return `<p class="hint">Marque todas as alternativas corretas. Marcar uma errada desconta pontos.</p><div class="opcoes">${q.opcoes.map((o, i) => `<label class="opcao"><input type="checkbox" name="resp" value="${i}"/> <span class="letra">${String.fromCharCode(65 + i)}</span> ${E.md.inline(o)}</label>`).join('')}</div>`;
      case 'verdadeiro_falso':
        return `<div class="opcoes opcoes-vf"><label class="opcao"><input type="radio" name="resp" value="true"/> Verdadeiro</label><label class="opcao"><input type="radio" name="resp" value="false"/> Falso</label></div>`;
      default: return '';
    }
  }

  function lerResposta(v, q) {
    if (q.tipo === 'multipla_escolha') { const r = v.querySelector('input[name=resp]:checked'); return r ? Number(r.value) : null; }
    if (q.tipo === 'multipla_resposta') { const rs = [...v.querySelectorAll('input[name=resp]:checked')].map(r => Number(r.value)); return rs.length ? rs : null; }
    if (q.tipo === 'verdadeiro_falso') { const r = v.querySelector('input[name=resp]:checked'); return r ? r.value === 'true' : null; }
    return null;
  }

  function respostaTexto(q, resposta) {
    if (resposta == null) return '(não respondeu)';
    if (q.tipo === 'multipla_escolha') return q.opcoes[resposta];
    if (q.tipo === 'multipla_resposta') return resposta.map(i => q.opcoes[i]).join(' · ');
    if (q.tipo === 'verdadeiro_falso') return resposta ? 'Verdadeiro' : 'Falso';
    return String(resposta);
  }

  function topo(fase) {
    if (S.modo === 'diario') {
      const d = E.store.desafio().diario;
      const feitas = d.respostas.length;
      const n = fase === 'feedback' ? feitas : feitas + 1;
      const largura = (feitas / d.questoes.length) * 100;
      return `<div class="breadcrumb"><a href="#/desafio">Desafio</a> › Desafio do dia</div>
        <div class="teste-topo"><span>Pergunta <strong>${n}</strong> de ${d.questoes.length}</span>
          <span class="progresso-teste"><span style="width:${largura}%"></span></span></div>`;
    }
    return `<div class="breadcrumb"><a href="#/desafio">Desafio</a> › Modo infinito</div>
      <div class="teste-topo infinito-topo">
        <span><strong>${S.respondidas}</strong> respondidas · <strong>${S.certas}</strong> certas · ${S.seq} acerto(s) seguido(s)</span>
        <button class="link-btn" id="parar">Parar</button></div>
      ${S.aviso ? `<p class="hint">${esc(S.aviso)}</p>` : ''}`;
  }

  function origem(q) {
    const c = E.data.contexto(q.temaId);
    return c ? `<span class="tag" style="border-left:3px solid ${c.materia.cor}">${c.materia.icone} ${esc(c.tema.titulo)}</span>` : '';
  }

  function ligarParar(v) {
    const b = v.querySelector('#parar');
    if (b) b.addEventListener('click', () => finalizarInfinito());
  }

  function renderPergunta() {
    const v = S.view;
    const { q } = S.atual;
    v.innerHTML = `
      ${topo('pergunta')}
      <div class="pergunta-card">
        <div class="pergunta-meta">${origem(q)}<span class="tag">${esc(E.quiz.TIPOS[q.tipo].nome)}</span>${E.ui.dificuldade(q.dificuldade)}</div>
        <div class="enunciado">${E.md.render(q.enunciado)}</div>
        ${campoResposta(q)}
        <div class="confianca">
          <span>Quanta certeza você tem?</span>
          ${E.quiz.CONFIANCA.map(c => `<button class="chip" data-conf="${c.id}">${esc(c.nome)}</button>`).join('')}
        </div>
        <div class="acoes-linha"><button class="primary-btn" id="responder" disabled>Responder</button><button class="link-btn" id="pular">Não sei</button></div>
      </div>`;
    const btn = v.querySelector('#responder');
    const atualizar = () => { btn.disabled = lerResposta(v, q) == null || !S.atual.confianca; };
    v.querySelectorAll('input').forEach(el => el.addEventListener('change', atualizar));
    v.querySelectorAll('[data-conf]').forEach(b => b.addEventListener('click', () => {
      S.atual.confianca = Number(b.dataset.conf);
      v.querySelectorAll('[data-conf]').forEach(x => x.classList.toggle('chip-active', x === b));
      atualizar();
    }));
    btn.addEventListener('click', () => {
      const r = lerResposta(v, q);
      registrarResposta(r, E.quiz.gradeLocal(q, r).score || 0);
    });
    v.querySelector('#pular').addEventListener('click', () => { S.atual.confianca = 1; registrarResposta(null, 0); });
    ligarParar(v);
  }

  function registrarResposta(resposta, score) {
    const { q, confianca } = S.atual;
    const registro = {
      temaId: q.temaId, qid: q.id, tipo: q.tipo, bloom: q.bloom, dificuldade: q.dificuldade, conceitos: q.conceitos,
      score, confianca: confianca || 2, corrigidaPor: 'local',
      enunciado: q.enunciado.slice(0, 240), resposta: respostaTexto(q, resposta).slice(0, 400), gabarito: String(E.quiz.gabaritoTexto(q)).slice(0, 240),
    };
    S.atual.resposta = resposta;
    S.atual.score = score;
    const acerto = score >= E.quiz.LIMIAR_ACERTO;
    if (S.modo === 'diario') {
      const est = E.store.desafio();
      if (est.diario && est.diario.questoes[est.diario.respostas.length] && est.diario.questoes[est.diario.respostas.length].id === q.id) {
        est.diario.respostas.push(registro);
        E.store.salvarDesafio(est);
      }
    } else {
      S.pendentes.push(registro);
      S.respondidas++;
      if (acerto) { S.certas++; S.seq++; S.melhorSeq = Math.max(S.melhorSeq, S.seq); } else S.seq = 0;
      if (S.pendentes.length >= 10) salvarInfinito();
    }
    renderFeedback();
  }

  function renderFeedback() {
    const v = S.view;
    const { q, resposta, score } = S.atual;
    const classe = score >= E.quiz.LIMIAR_ACERTO ? 'ok' : score >= 0.4 ? 'parcial' : 'erro';
    const titulo = { ok: 'Correta', parcial: 'Parcialmente correta', erro: resposta == null ? 'Sem resposta' : 'Incorreta' }[classe];
    let seguir;
    if (S.modo === 'diario') {
      const d = E.store.desafio().diario;
      seguir = d.respostas.length >= d.questoes.length ? 'Ver o resultado' : 'Próxima pergunta';
    } else seguir = 'Próxima pergunta';
    v.innerHTML = `
      ${topo('feedback')}
      <div class="pergunta-card">
        <div class="pergunta-meta">${origem(q)}</div>
        <div class="enunciado">${E.md.render(q.enunciado)}</div>
        <div class="veredito veredito-${classe}">${titulo} · ${E.ui.pct(score)}</div>
        <p><strong>Sua resposta:</strong> ${esc(respostaTexto(q, resposta))}</p>
        <p><strong>Gabarito:</strong> ${esc(E.quiz.gabaritoTexto(q))}</p>
        ${q.explicacao ? `<div class="explicacao"><strong>Explicação:</strong> ${E.md.inline(q.explicacao)}</div>` : ''}
        ${S.atual.confianca === 3 && classe === 'erro' ? `<p class="alerta-equivoco">⚠️ Você tinha certeza e errou. Esse é o tipo de erro mais importante de revisar.</p>` : ''}
        <div class="acoes-linha">
          <button class="primary-btn" id="seguir">${seguir}</button>
          ${S.modo === 'infinito' ? '<button class="secondary-btn" id="parar">Parar e ver o resumo</button>' : ''}
        </div>
      </div>`;
    v.querySelector('#seguir').addEventListener('click', () => (S.modo === 'diario' ? proximaDiario() : proximaInfinito()));
    ligarParar(v);
    v.querySelector('#seguir').focus();
  }

  /** As respostas viram tentativas por tema, no formato dos testes, sem reagendar a revisão. */
  function registrarNoProgresso(respostas, modo) {
    C().agruparEmTentativas(respostas, { modo, materiaDe: id => (E.data.contexto(id) || {}).materia?.id || null })
      .forEach(t => E.store.registrarTentativa(t, { agendar: false }));
  }

  // ---------- Rotas ----------

  async function render(view, sub) {
    if (S && S.modo === 'infinito' && sub !== 'infinito') { salvarInfinito(); S = null; }
    if (sub === 'diario') return abrirDiario(view);
    if (sub === 'infinito') {
      if (S && S.modo === 'infinito') { S.view = view; return S.atual && S.atual.resposta !== undefined ? renderFeedback() : renderPergunta(); }
      return abrirInfinito(view);
    }
    S = null;
    return renderHub(view);
  }

  // Ao sair do modo infinito (outra tela ou fechar a aba), grava o que foi respondido.
  window.addEventListener('hashchange', () => {
    if (S && S.modo === 'infinito' && !location.hash.startsWith('#/desafio/infinito')) { salvarInfinito(); S = null; }
  });
  window.addEventListener('pagehide', () => salvarInfinito());

  const NOMES_MODO = { desafio: 'Desafio do dia', infinito: 'Modo infinito' };

  /** Resumo para a tela inicial: sequência e se o desafio de hoje já foi feito. */
  function resumo() {
    const est = E.store.desafio();
    const hoje = C().diaLocal();
    const d = est.diario && est.diario.dia === hoje ? est.diario : null;
    return { streak: C().streakAtual(est.streak, hoje), feitoHoje: !!(d && d.concluido), nota: d && d.nota, emAndamento: !!(d && !d.concluido && d.respostas.length), temas: estudados().length };
  }

  E.desafio = { render, resumo, NOMES_MODO };
})();
