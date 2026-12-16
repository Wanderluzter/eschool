// Camadas de análise de conhecimento.
// Camada 1: nota do teste. Camada 2: domínio por conceito. Camada 3: nível cognitivo (Bloom).
// Camada 4: confiança x acerto (calibração: domínio, acerto frágil, lacuna, erro convicto).
// Camada 5: evolução ao longo do tempo e revisão espaçada por tema.
(function (root) {
  const quiz = (typeof module !== 'undefined' && module.exports) ? require('./quiz/engine.js') : root.Eschool.quiz;
  const DIA = 24 * 60 * 60 * 1000;
  const INTERVALOS_DIAS = [1, 3, 7, 16, 35, 90];
  const PROB_CONFIANCA = { 1: 0.25, 2: 0.6, 3: 0.9 };

  function media(xs) { return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; }
  function mediaPonderada(pares) {
    let s = 0, w = 0;
    pares.forEach(([v, p]) => { s += v * p; w += p; });
    return w ? s / w : null;
  }
  function r2(x) { return x == null ? null : Math.round(x * 100) / 100; }
  function acertou(score) { return score >= quiz.LIMIAR_ACERTO; }

  function nivelDominio(score) {
    if (score == null) return { id: 'novo', nome: 'Não testado' };
    if (score < 0.4) return { id: 'construir', nome: 'A construir' };
    if (score < 0.7) return { id: 'progresso', nome: 'Em progresso' };
    if (score < 0.9) return { id: 'bom', nome: 'Bom' };
    return { id: 'dominado', nome: 'Dominado' };
  }

  function agrupar(respostas, chaves, peso) {
    const grupos = new Map();
    respostas.forEach(r => {
      chaves(r).forEach(k => {
        const key = quiz.normalizeText(k);
        if (!key) return;
        if (!grupos.has(key)) grupos.set(key, { rotulo: k, pares: [] });
        grupos.get(key).pares.push([r.score, peso ? peso(r) : 1]);
      });
    });
    return [...grupos.values()].map(g => ({ rotulo: g.rotulo, score: r2(mediaPonderada(g.pares)), n: g.pares.length }));
  }

  function calibracao(respostas) {
    const q = { dominio: [], fragil: [], lacuna: [], equivoco: [] };
    const brier = [];
    respostas.forEach(r => {
      const conf = r.confianca || 2;
      const ok = acertou(r.score);
      if (ok && conf >= 2) q.dominio.push(r);
      else if (ok) q.fragil.push(r);
      else if (conf === 3 && r.score < 0.5) q.equivoco.push(r); // parcial com certeza é lacuna, não ideia errada
      else q.lacuna.push(r);
      brier.push(Math.pow(PROB_CONFIANCA[conf] - (ok ? 1 : 0), 2));
    });
    const confMedia = media(respostas.map(r => PROB_CONFIANCA[r.confianca || 2]));
    const acertoMedio = media(respostas.map(r => (acertou(r.score) ? 1 : 0)));
    const vies = confMedia == null ? null : confMedia - acertoMedio;
    let leitura = 'Sem dados ainda.';
    if (vies != null) {
      if (vies > 0.15) leitura = 'Você tende a se sentir mais seguro do que os resultados mostram. Vale revisar o que parece "óbvio".';
      else if (vies < -0.15) leitura = 'Você sabe mais do que acha: acerta mesmo quando está inseguro.';
      else leitura = 'Sua confiança está bem calibrada com o que você realmente sabe.';
    }
    return {
      contagem: { dominio: q.dominio.length, fragil: q.fragil.length, lacuna: q.lacuna.length, equivoco: q.equivoco.length },
      equivocos: q.equivoco, fragil: q.fragil,
      indice: brier.length ? r2(1 - media(brier)) : null,
      vies: r2(vies),
      leitura,
    };
  }

  function porBloom(respostas, peso) {
    return quiz.BLOOM.map(b => {
      const rs = respostas.filter(r => r.bloom === b.id);
      return { id: b.id, nome: b.nome, desc: b.desc, n: rs.length, score: r2(mediaPonderada(rs.map(r => [r.score, peso ? peso(r) : 1]))) };
    });
  }

  function tetoCognitivo(bloom) {
    let teto = null;
    bloom.forEach(b => { if (b.n && b.score >= quiz.LIMIAR_ACERTO) teto = b; });
    return teto;
  }

  function recomendacoes({ conceitos, bloom, calib }) {
    const recs = [];
    if (calib.contagem.equivoco) {
      recs.push(`Você errou ${calib.contagem.equivoco} pergunta(s) tendo certeza da resposta. Esses são os pontos mais importantes para rever, porque uma ideia errada está firme na memória.`);
    }
    const fracos = conceitos.filter(c => c.score < 0.6).slice(0, 4);
    if (fracos.length) recs.push(`Reforce os conceitos: ${fracos.map(c => c.rotulo).join(', ')}.`);
    const comDados = bloom.filter(b => b.n);
    const baixo = comDados.find(b => b.score < 0.6);
    const alto = [...comDados].reverse().find(b => b.score >= quiz.LIMIAR_ACERTO);
    if (baixo && alto && quiz.BLOOM_IDS.indexOf(baixo.id) < quiz.BLOOM_IDS.indexOf(alto.id)) {
      recs.push(`Você vai bem em "${alto.nome}", mas "${baixo.nome}" ainda está fraco: falta base para sustentar o raciocínio mais complexo.`);
    } else if (baixo) {
      recs.push(`O próximo degrau é "${baixo.nome}" (${baixo.desc}). Pratique perguntas desse tipo.`);
    }
    if (calib.contagem.fragil) recs.push(`${calib.contagem.fragil} acerto(s) vieram de chute: refaça esses itens em alguns dias para confirmar.`);
    if (!recs.length) recs.push('Ótimo resultado. Tente o próximo tema da trilha ou um teste dissertativo para subir de nível.');
    return recs;
  }

  /** Análise de uma tentativa (um teste). */
  function analisarTentativa(respostas) {
    const nota = r2(media(respostas.map(r => r.score)));
    const conceitos = agrupar(respostas, r => r.conceitos || []).sort((a, b) => a.score - b.score);
    const bloom = porBloom(respostas);
    const tipos = Object.keys(quiz.TIPOS).map(t => {
      const rs = respostas.filter(r => r.tipo === t);
      return { id: t, nome: quiz.TIPOS[t].nome, n: rs.length, score: r2(media(rs.map(r => r.score))) };
    }).filter(t => t.n);
    const calib = calibracao(respostas);
    return {
      nota, nivel: nivelDominio(nota), conceitos, bloom, teto: tetoCognitivo(bloom), tipos, calibracao: calib,
      recomendacoes: recomendacoes({ conceitos, bloom, calib }),
    };
  }

  /**
   * Visão consolidada de todas as tentativas, com peso maior para o que é recente
   * (meia-vida de 30 dias): conhecimento que não é usado se perde.
   */
  function consolidar(tentativas, { agora = Date.now(), meiaVidaDias = 30 } = {}) {
    const todas = [];
    tentativas.forEach(t => (t.respostas || []).forEach(r => todas.push({ ...r, temaId: t.temaId, materiaId: t.materiaId, data: t.data })));
    const peso = r => Math.pow(0.5, Math.max(0, agora - r.data) / DIA / meiaVidaDias) * (0.6 + 0.1 * (r.dificuldade || 3));

    const temas = {};
    tentativas.forEach(t => {
      const e = temas[t.temaId] || (temas[t.temaId] = { temaId: t.temaId, materiaId: t.materiaId, testes: 0, historico: [] });
      e.testes++;
      e.historico.push({ data: t.data, nota: t.nota, modo: t.modo });
    });
    Object.values(temas).forEach(e => {
      const rs = todas.filter(r => r.temaId === e.temaId);
      e.dominio = r2(mediaPonderada(rs.map(r => [r.score, peso(r)])));
      e.nivel = nivelDominio(e.dominio);
      e.historico.sort((a, b) => a.data - b.data);
    });

    const materias = {};
    Object.values(temas).forEach(e => {
      const m = materias[e.materiaId] || (materias[e.materiaId] = { materiaId: e.materiaId, temas: 0, soma: 0 });
      m.temas++; m.soma += e.dominio || 0;
    });
    Object.values(materias).forEach(m => { m.dominio = r2(m.soma / m.temas); delete m.soma; });

    const conceitos = agrupar(todas, r => r.conceitos || [], peso).sort((a, b) => a.score - b.score);
    const bloom = porBloom(todas, peso);
    return {
      totalTestes: tentativas.length, totalRespostas: todas.length,
      notaMedia: r2(media(tentativas.map(t => t.nota).filter(n => n != null))),
      temas, materias, conceitos, bloom, teto: tetoCognitivo(bloom), calibracao: calibracao(todas),
    };
  }

  /** Revisão espaçada (sistema de caixas de Leitner) por tema. */
  function agendarRevisao(estado, nota, agora = Date.now()) {
    let caixa = (estado && estado.caixa) || 0;
    if (nota >= 0.8) caixa = Math.min(INTERVALOS_DIAS.length, caixa + 1);
    else if (nota < 0.5) caixa = 1;
    else caixa = Math.max(1, caixa);
    return { ...(estado || {}), caixa, ultima_nota: nota, ultimo_teste: agora, proxima_revisao: agora + INTERVALOS_DIAS[caixa - 1] * DIA };
  }

  function revisoesPendentes(estados, agora = Date.now()) {
    return Object.entries(estados || {})
      .filter(([, e]) => e.proxima_revisao && e.proxima_revisao <= agora)
      .map(([temaId, e]) => ({ temaId, ...e, atrasoDias: Math.floor((agora - e.proxima_revisao) / DIA) }))
      .sort((a, b) => a.proxima_revisao - b.proxima_revisao);
  }

  const api = { analisarTentativa, consolidar, agendarRevisao, revisoesPendentes, nivelDominio, INTERVALOS_DIAS, DIA };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.analise = api; }
})(typeof window !== 'undefined' ? window : globalThis);
