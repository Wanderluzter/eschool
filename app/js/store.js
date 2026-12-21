// Persistência local do progresso, das lições geradas por IA e do banco de perguntas geradas.
// Tudo fica no localStorage deste navegador; exportar/importar gera um backup em JSON.
(function () {
  const K = {
    progresso: 'eschool.progresso.v1',
    licoes: 'eschool.licoes.geradas.v1',
    banco: 'eschool.banco.gerado.v1',
    desafio: 'eschool.desafio.v1',
  };
  const MAX_TENTATIVAS = 500;
  const MAX_BANCO_POR_TEMA = 80;

  function ler(chave, padrao) {
    try { const raw = localStorage.getItem(chave); return raw ? JSON.parse(raw) : padrao; }
    catch (e) { return padrao; }
  }
  function gravar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); return true; }
    catch (e) {
      alert('Não consegui salvar no navegador (o armazenamento local pode estar cheio). Exporte um backup em Progresso.');
      return false;
    }
  }

  function progresso() {
    const p = ler(K.progresso, null) || {};
    return { versao: 1, tentativas: p.tentativas || [], temas: p.temas || {} };
  }
  function salvarProgresso(p) { gravar(K.progresso, p); }

  /**
   * Registra uma tentativa. opts.agendar = false não mexe na revisão espaçada do tema: é o caso
   * do Desafio, que tira só uma ou duas perguntas de cada tema, pouco para reagendar a revisão.
   */
  function registrarTentativa(tentativa, { agendar = true } = {}) {
    const p = progresso();
    p.tentativas.push(tentativa);
    if (p.tentativas.length > MAX_TENTATIVAS) p.tentativas = p.tentativas.slice(-MAX_TENTATIVAS);
    if (agendar) p.temas[tentativa.temaId] = window.Eschool.analise.agendarRevisao(p.temas[tentativa.temaId], tentativa.nota, tentativa.data);
    salvarProgresso(p);
    return p;
  }

  function estadoTema(temaId) { return progresso().temas[temaId] || {}; }

  function marcarLicaoLida(temaId) {
    const p = progresso();
    p.temas[temaId] = { ...(p.temas[temaId] || {}), licao_lida: Date.now() };
    salvarProgresso(p);
  }

  function licoesGeradas() { return ler(K.licoes, {}); }
  function licaoGerada(temaId) { return licoesGeradas()[temaId] || null; }
  function salvarLicaoGerada(temaId, licao) {
    const all = licoesGeradas();
    all[temaId] = licao;
    return gravar(K.licoes, all);
  }
  function apagarLicaoGerada(temaId) {
    const all = licoesGeradas();
    delete all[temaId];
    gravar(K.licoes, all);
  }

  function bancoGerado(temaId) { return (ler(K.banco, {})[temaId]) || []; }
  function adicionarAoBanco(temaId, questoes) {
    const all = ler(K.banco, {});
    const atual = all[temaId] || [];
    const ids = new Set(atual.map(q => q.id));
    questoes.forEach(q => { if (!ids.has(q.id)) { atual.push(q); ids.add(q.id); } });
    all[temaId] = atual.slice(-MAX_BANCO_POR_TEMA);
    gravar(K.banco, all);
  }

  // Desafio: sequência de dias, desafio de hoje e recordes do modo infinito.
  function desafio() { return window.Eschool.desafioCore.normalizarEstado(ler(K.desafio, null)); }
  function salvarDesafio(estado) { return gravar(K.desafio, estado); }

  function exportar() {
    return {
      app: 'eschool', formato: 1, exportado_em: new Date().toISOString(),
      progresso: progresso(), licoes: licoesGeradas(), banco: ler(K.banco, {}),
      caderno: window.Eschool.caderno ? window.Eschool.caderno.exportarBackup() : [],
      desafio: desafio(),
    };
  }

  /** Importa um backup. Mescla tentativas (sem duplicar), lições, banco e páginas do caderno. */
  function importar(dados) {
    if (!dados || dados.app !== 'eschool') throw new Error('Arquivo não parece um backup do Eschool.');
    // backup feito antes de uma mudança de ids (por exemplo, Lógica e Programação dentro de TI e Computação)
    if (window.Eschool.migracao) dados = window.Eschool.migracao.trocar(dados);
    const p = progresso();
    const ids = new Set(p.tentativas.map(t => t.id));
    (dados.progresso?.tentativas || []).forEach(t => { if (!ids.has(t.id)) p.tentativas.push(t); });
    p.tentativas.sort((a, b) => a.data - b.data);
    Object.entries(dados.progresso?.temas || {}).forEach(([id, e]) => {
      const atual = p.temas[id];
      if (!atual || (e.ultimo_teste || 0) > (atual.ultimo_teste || 0)) p.temas[id] = { ...atual, ...e };
    });
    salvarProgresso(p);
    gravar(K.licoes, { ...licoesGeradas(), ...(dados.licoes || {}) });
    const banco = ler(K.banco, {});
    Object.entries(dados.banco || {}).forEach(([temaId, qs]) => {
      const atual = banco[temaId] || [];
      const vistos = new Set(atual.map(q => q.id));
      qs.forEach(q => { if (!vistos.has(q.id)) atual.push(q); });
      banco[temaId] = atual.slice(-MAX_BANCO_POR_TEMA);
    });
    gravar(K.banco, banco);
    if (Array.isArray(dados.caderno) && window.Eschool.caderno) window.Eschool.caderno.importarBackup(dados.caderno);
    if (dados.desafio) salvarDesafio(window.Eschool.desafioCore.mesclarEstado(desafio(), dados.desafio));
  }

  function apagarProgresso() { localStorage.removeItem(K.progresso); }

  window.Eschool = window.Eschool || {};
  window.Eschool.store = {
    progresso, registrarTentativa, estadoTema, marcarLicaoLida,
    licaoGerada, salvarLicaoGerada, apagarLicaoGerada, bancoGerado, adicionarAoBanco,
    desafio, salvarDesafio, exportar, importar, apagarProgresso,
  };
})();
