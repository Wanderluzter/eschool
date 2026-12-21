// Regras do Desafio (sem tela): quais temas entram no sorteio, como as perguntas são sorteadas,
// a sequência de dias (streak) do desafio diário e o estado salvo no navegador.
// Funciona no navegador (window.Eschool.desafioCore) e no Node (module.exports) para os testes.
(function (root) {
  // Só perguntas corrigidas na hora: o desafio é rápido e não depende de IA para corrigir.
  const TIPOS = ['multipla_escolha', 'multipla_resposta', 'verdadeiro_falso'];
  const TAMANHO_DIARIO = 10;
  const MAX_HISTORICO = 120;

  const pad = n => String(n).padStart(2, '0');

  /** Dia no fuso do aparelho, no formato AAAA-MM-DD (é o dia que conta para a sequência). */
  function diaLocal(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /** Soma (ou subtrai) dias a um dia AAAA-MM-DD, sem tropeçar no horário de verão. */
  function deslocarDia(dia, n) {
    const [y, m, d] = String(dia).split('-').map(Number);
    return diaLocal(new Date(y, m - 1, d + n, 12).getTime());
  }

  /**
   * Temas que o aluno já estudou: lição marcada como lida, tema já testado ou com alguma
   * tentativa registrada. São os únicos que entram no sorteio.
   */
  function temasEstudados(progresso) {
    const ids = new Set();
    Object.entries((progresso && progresso.temas) || {}).forEach(([id, e]) => {
      if (e && (e.licao_lida || e.ultimo_teste)) ids.add(id);
    });
    ((progresso && progresso.tentativas) || []).forEach(t => { if (t && t.temaId) ids.add(t.temaId); });
    return [...ids];
  }

  function embaralhar(lista, rnd = Math.random) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * Sorteia até n perguntas de vários temas, revezando os temas para que um tema com muitas
   * perguntas não tome o desafio inteiro. bancos: { temaId: [pergunta] }.
   * evitar: ids a deixar para o fim (por exemplo, as perguntas do desafio de ontem).
   */
  function montarSorteio(bancos, n = TAMANHO_DIARIO, { rnd = Math.random, evitar = new Set() } = {}) {
    const vistos = new Set();
    const prefer = [], depois = [];
    Object.entries(bancos || {}).forEach(([temaId, qs]) => {
      const a = [], b = [];
      (qs || []).forEach(q => {
        if (!q || !TIPOS.includes(q.tipo) || vistos.has(q.id)) return;
        vistos.add(q.id);
        const comTema = q.temaId ? q : { ...q, temaId };
        (evitar.has(q.id) ? b : a).push(comTema);
      });
      if (a.length) prefer.push(embaralhar(a, rnd));
      if (b.length) depois.push(embaralhar(b, rnd));
    });
    const out = [];
    for (const filas of [prefer, depois]) {
      while (out.length < n && filas.some(f => f.length)) {
        for (const f of embaralhar(filas.filter(f => f.length), rnd)) {
          if (out.length >= n) break;
          out.push(f.shift());
        }
      }
    }
    return out;
  }

  /** Sequência que vale hoje: continua viva se o último desafio foi hoje ou ontem. */
  function streakAtual(streak, hoje = diaLocal()) {
    if (!streak || !streak.ultimoDia) return 0;
    if (streak.ultimoDia === hoje || streak.ultimoDia === deslocarDia(hoje, -1)) return streak.atual || 0;
    return 0;
  }

  /** Conta um desafio diário concluído no dia dado. */
  function registrarDia(streak, dia) {
    const s = { atual: 0, melhor: 0, ultimoDia: null, ...(streak || {}) };
    if (s.ultimoDia && s.ultimoDia >= dia) return s;
    const atual = s.ultimoDia === deslocarDia(dia, -1) ? (s.atual || 0) + 1 : 1;
    return { atual, melhor: Math.max(s.melhor || 0, atual), ultimoDia: dia };
  }

  /** Os últimos n dias (do mais antigo a hoje), com o desafio feito ou não em cada um. */
  function diasRecentes(historico, hoje = diaLocal(), n = 14) {
    const porDia = new Map((historico || []).map(h => [h.dia, h]));
    return Array.from({ length: n }, (_, i) => {
      const dia = deslocarDia(hoje, i - n + 1);
      const h = porDia.get(dia);
      return { dia, feito: !!h, nota: h ? h.nota : null, hoje: dia === hoje };
    });
  }

  function media(xs) { return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : null; }

  /**
   * Transforma as respostas de um desafio (de vários temas) em uma tentativa por tema,
   * no mesmo formato dos testes, para que entrem no domínio e nas análises do Progresso.
   */
  function agruparEmTentativas(respostas, { modo, agora = Date.now(), materiaDe = () => null } = {}) {
    const porTema = new Map();
    (respostas || []).forEach(r => {
      if (!r || !r.temaId) return;
      if (!porTema.has(r.temaId)) porTema.set(r.temaId, []);
      const { temaId, ...resto } = r;
      porTema.get(r.temaId).push(resto);
    });
    let i = 0;
    return [...porTema.entries()].map(([temaId, rs]) => ({
      id: 't_' + agora.toString(36) + (i++).toString(36) + Math.random().toString(36).slice(2, 6),
      temaId, materiaId: materiaDe(temaId), data: agora, duracao: 0,
      modo, fonte: 'banco', nota: media(rs.map(r => r.score || 0)), respostas: rs,
    }));
  }

  /** Estado salvo do desafio, sempre com todos os campos. */
  function normalizarEstado(raw) {
    const e = raw && typeof raw === 'object' ? raw : {};
    const st = e.streak && typeof e.streak === 'object' ? e.streak : {};
    const d = e.diario && typeof e.diario === 'object' && typeof e.diario.dia === 'string' && Array.isArray(e.diario.questoes) ? e.diario : null;
    const inf = e.infinito && typeof e.infinito === 'object' ? e.infinito : {};
    return {
      versao: 1,
      streak: { atual: Number(st.atual) || 0, melhor: Number(st.melhor) || 0, ultimoDia: typeof st.ultimoDia === 'string' ? st.ultimoDia : null },
      diario: d ? { ...d, respostas: Array.isArray(d.respostas) ? d.respostas : [], concluido: !!d.concluido } : null,
      historico: (Array.isArray(e.historico) ? e.historico : []).filter(h => h && typeof h.dia === 'string').slice(-MAX_HISTORICO),
      infinito: { melhorSequencia: Number(inf.melhorSequencia) || 0, respondidas: Number(inf.respondidas) || 0 },
    };
  }

  /** Junta o estado local com o de um backup: fica a sequência mais recente e os melhores recordes. */
  function mesclarEstado(local, importado) {
    const a = normalizarEstado(local), b = normalizarEstado(importado);
    const sa = a.streak, sb = b.streak;
    let streak = sa;
    if ((sb.ultimoDia || '') > (sa.ultimoDia || '') || (sb.ultimoDia === sa.ultimoDia && sb.atual > sa.atual)) streak = sb;
    streak = { ...streak, melhor: Math.max(sa.melhor, sb.melhor, streak.atual) };
    const hist = new Map();
    [...b.historico, ...a.historico].forEach(h => hist.set(h.dia, h));
    return {
      ...a, streak,
      historico: [...hist.values()].sort((x, y) => (x.dia < y.dia ? -1 : 1)).slice(-MAX_HISTORICO),
      infinito: { melhorSequencia: Math.max(a.infinito.melhorSequencia, b.infinito.melhorSequencia), respondidas: Math.max(a.infinito.respondidas, b.infinito.respondidas) },
    };
  }

  const api = {
    TIPOS, TAMANHO_DIARIO, MAX_HISTORICO,
    diaLocal, deslocarDia, temasEstudados, embaralhar, montarSorteio,
    streakAtual, registrarDia, diasRecentes, agruparEmTentativas, normalizarEstado, mesclarEstado,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.desafioCore = api; }
})(typeof window !== 'undefined' ? window : globalThis);
