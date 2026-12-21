// Motor de testes: tipos de pergunta, validação, correção objetiva e seleção adaptativa.
// Funciona no navegador (window.Eschool.quiz) e no Node (module.exports) para testes.
(function (root) {
  const TIPOS = {
    multipla_escolha: { nome: 'Múltipla escolha', objetiva: true },
    multipla_resposta: { nome: 'Várias corretas', objetiva: true },
    verdadeiro_falso: { nome: 'Verdadeiro ou falso', objetiva: true },
    resposta_curta: { nome: 'Resposta curta', objetiva: false },
    dissertativa: { nome: 'Dissertativa', objetiva: false },
  };

  // Taxonomia de Bloom revisada: do raciocínio mais simples ao mais complexo.
  const BLOOM = [
    { id: 'lembrar', nome: 'Lembrar', desc: 'recuperar fatos, termos e definições' },
    { id: 'compreender', nome: 'Compreender', desc: 'explicar com suas palavras, interpretar' },
    { id: 'aplicar', nome: 'Aplicar', desc: 'usar o conceito para resolver um problema' },
    { id: 'analisar', nome: 'Analisar', desc: 'decompor, comparar, achar relações' },
    { id: 'avaliar', nome: 'Avaliar', desc: 'julgar com critérios e argumentar' },
    { id: 'criar', nome: 'Criar', desc: 'produzir algo novo a partir do que sabe' },
  ];
  const BLOOM_IDS = BLOOM.map(b => b.id);

  const CONFIANCA = [
    { id: 1, nome: 'Chutei' },
    { id: 2, nome: 'Acho que sei' },
    { id: 3, nome: 'Tenho certeza' },
  ];

  const LIMIAR_ACERTO = 0.7;

  function normalizeText(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[.,;:!?"'()\[\]{}]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  function shuffledIndexes(n, rnd) {
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx;
  }

  function toBool(v) {
    if (typeof v === 'boolean') return v;
    const t = normalizeText(v);
    if (['verdadeiro', 'v', 'true', 'sim', 'certo', 'correto'].includes(t)) return true;
    if (['falso', 'f', 'false', 'nao', 'errado', 'incorreto'].includes(t)) return false;
    return null;
  }

  /**
   * Valida e normaliza uma pergunta (vinda da IA, de um banco ou de um JSON legado).
   * Retorna null se a pergunta não tiver o mínimo necessário para ser aplicada e corrigida.
   * opts.embaralhar: embaralha as alternativas (a IA tende a pôr a certa sempre na mesma posição).
   */
  function normalizeQuestion(raw, { temaId = null, embaralhar = true, rnd = Math.random } = {}) {
    if (!raw || typeof raw !== 'object') return null;
    const tipo = String(raw.tipo || '').trim();
    if (!TIPOS[tipo]) return null;
    const enunciado = String(raw.enunciado || '').trim();
    if (!enunciado) return null;

    const q = {
      tipo,
      enunciado,
      explicacao: String(raw.explicacao || '').trim(),
      conceitos: Array.isArray(raw.conceitos) ? raw.conceitos.map(c => String(c).trim()).filter(Boolean).slice(0, 5) : [],
      bloom: BLOOM_IDS.includes(normalizeText(raw.bloom)) ? normalizeText(raw.bloom) : 'compreender',
      dificuldade: Math.min(5, Math.max(1, Math.round(Number(raw.dificuldade) || 3))),
      temaId: raw.temaId || temaId,
    };

    if (tipo === 'multipla_escolha' || tipo === 'multipla_resposta') {
      const opcoes = Array.isArray(raw.opcoes) ? raw.opcoes.map(o => String(o).trim()).filter(Boolean) : [];
      if (opcoes.length < 2 || opcoes.length > 8) return null;
      let corretas;
      if (tipo === 'multipla_escolha') {
        let c = raw.correta;
        if (typeof c === 'string' && !/^\d+$/.test(c)) c = opcoes.indexOf(c.trim());
        c = Number(c);
        if (!Number.isInteger(c) || c < 0 || c >= opcoes.length) return null;
        corretas = [c];
      } else {
        corretas = (Array.isArray(raw.corretas) ? raw.corretas : []).map(Number)
          .filter(c => Number.isInteger(c) && c >= 0 && c < opcoes.length);
        corretas = [...new Set(corretas)];
        if (!corretas.length) return null;
      }
      if (embaralhar) {
        const ordem = shuffledIndexes(opcoes.length, rnd);
        q.opcoes = ordem.map(i => opcoes[i]);
        const novas = corretas.map(c => ordem.indexOf(c)).sort((a, b) => a - b);
        if (tipo === 'multipla_escolha') q.correta = novas[0]; else q.corretas = novas;
      } else {
        q.opcoes = opcoes;
        if (tipo === 'multipla_escolha') q.correta = corretas[0]; else q.corretas = corretas.sort((a, b) => a - b);
      }
    } else if (tipo === 'verdadeiro_falso') {
      const r = toBool(raw.resposta !== undefined ? raw.resposta : raw.correta);
      if (r === null) return null;
      q.resposta = r;
    } else if (tipo === 'resposta_curta') {
      const esperada = String(raw.resposta_esperada || raw.resposta || (Array.isArray(raw.aceitas) && raw.aceitas[0]) || '').trim();
      if (!esperada) return null;
      q.resposta_esperada = esperada;
      const aceitas = Array.isArray(raw.aceitas) ? raw.aceitas.map(String) : [];
      q.aceitas = [...new Set([esperada, ...aceitas].map(s => s.trim()).filter(Boolean))];
    } else if (tipo === 'dissertativa') {
      const esperada = String(raw.resposta_esperada || raw.resposta || '').trim();
      if (!esperada) return null;
      q.resposta_esperada = esperada;
      let rubrica = Array.isArray(raw.rubrica) ? raw.rubrica : [];
      rubrica = rubrica.map(r => (typeof r === 'string' ? { criterio: r, peso: 1 } : r))
        .filter(r => r && String(r.criterio || '').trim())
        .map(r => ({ criterio: String(r.criterio).trim(), peso: Math.max(1, Math.min(5, Number(r.peso) || 1)) }))
        .slice(0, 6);
      if (!rubrica.length) rubrica = [{ criterio: 'Responde ao que foi pedido com correção conceitual', peso: 2 }, { criterio: 'Argumenta e exemplifica com clareza', peso: 1 }];
      q.rubrica = rubrica;
    }
    q.id = raw.id || ('q_' + hash(tipo + '|' + normalizeText(enunciado)));
    return q;
  }

  /** Converte uma atividade do antigo app/data/atividades.json para o novo formato. */
  function fromLegacy(a, temaId) {
    if (!a) return null;
    const nivelDif = { 'Fundamentos': 1, 'Básico': 2, 'Intermediário': 3, 'Avançado': 4, 'Especialista/Aplicado': 5 }[a.nivel] || 3;
    if (a.tipo === 'multipla_escolha' && Array.isArray(a.opcoes)) {
      // No formato antigo, "resposta" é o texto da alternativa certa. Procura o texto primeiro,
      // para que uma resposta como "7" seja a alternativa "7", e não o índice 7.
      const texto = String(a.resposta == null ? '' : a.resposta).trim();
      let correta = a.opcoes.findIndex(o => String(o).trim() === texto);
      if (correta < 0) correta = a.resposta;
      return normalizeQuestion({ tipo: 'multipla_escolha', enunciado: a.enunciado, opcoes: a.opcoes, correta, explicacao: a.explicacao, dificuldade: nivelDif, bloom: 'compreender' }, { temaId });
    }
    if (a.resposta) {
      return normalizeQuestion({ tipo: 'resposta_curta', enunciado: a.enunciado, resposta_esperada: a.resposta, explicacao: a.explicacao, dificuldade: nivelDif, bloom: a.tipo === 'problema' ? 'aplicar' : 'compreender' }, { temaId });
    }
    return normalizeQuestion({ tipo: 'dissertativa', enunciado: a.enunciado, resposta_esperada: a.explicacao, explicacao: a.explicacao, dificuldade: nivelDif, bloom: 'analisar' }, { temaId });
  }

  function isObjetiva(q) { return !!(TIPOS[q.tipo] && TIPOS[q.tipo].objetiva); }

  /**
   * Corrige localmente. Retorna {score (0..1), status:'corrigida'} ou {status:'pendente'} quando
   * a resposta precisa de IA ou autoavaliação (dissertativa, ou resposta curta que não bateu com o gabarito).
   */
  function gradeLocal(q, resposta) {
    switch (q.tipo) {
      case 'multipla_escolha':
        return { status: 'corrigida', score: Number(resposta) === q.correta ? 1 : 0 };
      case 'multipla_resposta': {
        const marcadas = new Set((resposta || []).map(Number));
        const certas = new Set(q.corretas);
        let tp = 0, fp = 0;
        marcadas.forEach(m => (certas.has(m) ? tp++ : fp++));
        const score = Math.max(0, (tp - fp) / certas.size);
        return { status: 'corrigida', score: Math.round(score * 100) / 100 };
      }
      case 'verdadeiro_falso':
        return { status: 'corrigida', score: resposta === q.resposta ? 1 : 0 };
      case 'resposta_curta': {
        const r = normalizeText(resposta);
        if (!r) return { status: 'corrigida', score: 0 };
        const compacta = s => normalizeText(s).replace(/\s/g, '');
        if (q.aceitas.some(a => normalizeText(a) === r || compacta(a) === compacta(resposta))) {
          return { status: 'corrigida', score: 1 };
        }
        return { status: 'pendente' };
      }
      case 'dissertativa':
        return normalizeText(resposta).length ? { status: 'pendente' } : { status: 'corrigida', score: 0 };
      default:
        return { status: 'corrigida', score: 0 };
    }
  }

  /** Nota (0..1) de uma rubrica: notas por critério de 0 a 4, ponderadas pelo peso. */
  function scoreRubrica(rubrica, notas) {
    let soma = 0, pesos = 0;
    rubrica.forEach((r, i) => {
      const n = Math.max(0, Math.min(4, Number(notas[i]) || 0));
      soma += (n / 4) * r.peso;
      pesos += r.peso;
    });
    return pesos ? Math.round((soma / pesos) * 100) / 100 : 0;
  }

  function gabaritoTexto(q) {
    switch (q.tipo) {
      case 'multipla_escolha': return q.opcoes[q.correta];
      case 'multipla_resposta': return q.corretas.map(i => q.opcoes[i]).join(' · ');
      case 'verdadeiro_falso': return q.resposta ? 'Verdadeiro' : 'Falso';
      default: return q.resposta_esperada;
    }
  }

  // ---------- Montagem e seleção adaptativa ----------

  const MODOS = {
    rapido: { nome: 'Teste rápido', desc: '5 perguntas objetivas, correção imediata.', total: 5, tipos: ['multipla_escolha', 'multipla_resposta', 'verdadeiro_falso'], minDissertativas: 0, pool: 9 },
    completo: { nome: 'Teste completo', desc: '8 perguntas de todos os tipos, incluindo resposta curta e dissertativa.', total: 8, tipos: Object.keys(TIPOS), minDissertativas: 2, pool: 13 },
    dissertativo: { nome: 'Dissertativo', desc: '3 perguntas abertas, corrigidas por critérios.', total: 3, tipos: ['dissertativa'], minDissertativas: 3, pool: 4 },
  };

  /** Dificuldade inicial a partir do domínio prévio do tema (0..1) ou 2 se nunca testado. */
  function dificuldadeInicial(dominio) {
    if (dominio == null) return 2;
    return Math.min(5, Math.max(1, Math.round(1 + dominio * 3)));
  }

  function ajustarAlvo(alvo, score) {
    if (score >= LIMIAR_ACERTO) return Math.min(5, alvo + 1);
    if (score < 0.4) return Math.max(1, alvo - 1);
    return alvo;
  }

  /**
   * Escolhe a próxima pergunta do pool: a mais próxima da dificuldade-alvo, preferindo níveis
   * de Bloom e conceitos ainda não cobertos, e garantindo a cota de dissertativas do modo.
   */
  function proximaPergunta(pool, feitas, { alvo, modo, rnd = Math.random }) {
    const cfg = MODOS[modo] || MODOS.completo;
    const feitasIds = new Set(feitas.map(f => f.id));
    let candidatas = pool.filter(q => !feitasIds.has(q.id) && cfg.tipos.includes(q.tipo));
    if (!candidatas.length) return null;

    const restantes = cfg.total - feitas.length;
    const dissFeitas = feitas.filter(f => f.tipo === 'dissertativa').length;
    const dissFaltam = Math.max(0, cfg.minDissertativas - dissFeitas);
    const temDiss = candidatas.some(q => q.tipo === 'dissertativa');
    if (dissFaltam > 0 && dissFaltam >= restantes && temDiss) {
      candidatas = candidatas.filter(q => q.tipo === 'dissertativa');
    } else if (dissFaltam === 0 && cfg.minDissertativas > 0 && candidatas.some(q => q.tipo !== 'dissertativa')) {
      candidatas = candidatas.filter(q => q.tipo !== 'dissertativa');
    }

    const bloomsFeitos = new Set(feitas.map(f => f.bloom));
    const conceitosFeitos = new Set(feitas.flatMap(f => f.conceitos || []).map(normalizeText));
    const tiposFeitos = new Set(feitas.map(f => f.tipo));
    let melhor = null, melhorCusto = Infinity;
    for (const q of candidatas) {
      let custo = Math.abs(q.dificuldade - alvo);
      if (bloomsFeitos.has(q.bloom)) custo += 0.5;
      if ((q.conceitos || []).length && q.conceitos.every(c => conceitosFeitos.has(normalizeText(c)))) custo += 0.3;
      if (tiposFeitos.has(q.tipo)) custo += 0.2;
      custo += rnd() * 0.25;
      if (custo < melhorCusto) { melhor = q; melhorCusto = custo; }
    }
    return melhor;
  }

  const api = {
    TIPOS, BLOOM, BLOOM_IDS, CONFIANCA, MODOS, LIMIAR_ACERTO,
    normalizeText, normalizeQuestion, fromLegacy, isObjetiva, gradeLocal, scoreRubrica, gabaritoTexto,
    dificuldadeInicial, ajustarAlvo, proximaPergunta, hash,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.quiz = api; }
})(typeof window !== 'undefined' ? window : globalThis);
