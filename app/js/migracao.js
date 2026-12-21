// Migração dos dados salvos no navegador quando temas ou matérias mudam de id.
// Lógica e Programação virou parte de TI e Computação (dezembro de 2026): os temas ganharam ids
// novos e o progresso, as lições geradas, o banco de perguntas, o desafio, o caderno e o chat
// guardados com os ids antigos passam para os novos. A troca é idempotente: rodar de novo não muda nada.
// Funciona no navegador (window.Eschool.migracao) e no Node (module.exports) para os testes.
(function (root) {
  // id antigo do tema -> id novo
  const TEMAS = {
    'programacao.logica.logica_proposicional': 'ti.logica.logica_proposicional',
    'programacao.logica.pensamento_computacional': 'ti.logica.pensamento_computacional',
    'programacao.programacao.variaveis_tipos_e_operadores': 'ti.programacao.variaveis_tipos_e_operadores',
    'programacao.programacao.estruturas_de_controle': 'ti.programacao.estruturas_de_controle',
    'programacao.programacao.funcoes_e_modularizacao': 'ti.programacao.funcoes_e_modularizacao',
    'programacao.programacao.estruturas_de_dados': 'ti.programacao.estruturas_de_dados',
    'programacao.programacao.algoritmos_de_busca_e_ordenacao': 'ti.programacao.algoritmos_de_busca_e_ordenacao',
    'programacao.programacao.programacao_orientada_a_objetos': 'ti.programacao.programacao_orientada_a_objetos',
    'programacao.computacao.bancos_de_dados_e_sql': 'ti.dados_e_inteligencia_artificial.bancos_de_dados_e_sql',
    'programacao.computacao.redes_e_internet': 'ti.redes_e_infraestrutura.redes_e_internet',
    'programacao.computacao.inteligencia_artificial_e_aprendizado_de_maquina': 'ti.dados_e_inteligencia_artificial.inteligencia_artificial_e_aprendizado_de_maquina',
  };
  // id antigo da matéria (e do agente dela) -> id novo
  const MATERIAS = { programacao: 'ti' };
  // rótulo antigo que o caderno guarda junto com o link de uma página
  const ROTULOS = [['💻 Lógica e Programação', '🖥️ TI e Computação']];
  // campos que guardam o id de uma matéria ou de um agente
  const CAMPOS_MATERIA = new Set(['materia', 'materiaId', 'materias', 'agentId', 'agente']);

  const temaNovo = id => (Object.prototype.hasOwnProperty.call(TEMAS, id) ? TEMAS[id] : null);
  const materiaNova = id => (Object.prototype.hasOwnProperty.call(MATERIAS, id) ? MATERIAS[id] : null);

  /** Link antigo do app (#/tema/<id>, #/teste/<id>, #/trilhas/<matéria>/<id>, #/enciclopedia/<matéria>) -> link novo, ou null. */
  function rotaNova(hash) {
    if (typeof hash !== 'string' || !/^#\/?/.test(hash)) return null;
    const partes = hash.replace(/^#\/?/, '').split('/');
    let mudou = false;
    const novas = partes.map((p, i) => {
      let d;
      try { d = decodeURIComponent(p); } catch (e) { return p; }
      const t = temaNovo(d);
      if (t) { mudou = true; return encodeURIComponent(t); }
      if (i === 1 && (partes[0] === 'enciclopedia' || partes[0] === 'trilhas')) {
        const m = materiaNova(d);
        if (m) { mudou = true; return encodeURIComponent(m); }
      }
      return p;
    });
    if (!mudou) return null;
    // na linha da matéria, um tema que mudou de matéria leva junto a matéria do link
    if (novas[0] === 'trilhas' && novas[2]) novas[1] = encodeURIComponent(decodeURIComponent(novas[2]).split('.')[0]);
    return '#/' + novas.join('/');
  }

  function trocarTexto(s, campo) {
    const t = temaNovo(s);
    if (t) return t;
    if (CAMPOS_MATERIA.has(campo)) { const m = materiaNova(s); if (m) return m; }
    if (s.startsWith('#/')) return rotaNova(s) || s;
    for (const [velho, novo] of ROTULOS) if (s.startsWith(velho)) return novo + s.slice(velho.length);
    return s;
  }

  /** Troca os ids antigos em qualquer dado salvo (objetos, listas, chaves de objeto). Devolve uma cópia. */
  function trocar(v, campo) {
    if (typeof v === 'string') return trocarTexto(v, campo);
    if (Array.isArray(v)) return v.map(x => trocar(x, campo));
    if (v && typeof v === 'object') {
      const out = {};
      Object.keys(v).forEach(k => {
        const chave = temaNovo(k) || k;
        const valor = trocar(v[k], k);
        // se o id novo já existir (um backup importado depois da migração, por exemplo), fica o que já estava
        if (chave !== k && Object.prototype.hasOwnProperty.call(v, chave)) return;
        out[chave] = valor;
      });
      return out;
    }
    return v;
  }

  // chaves do localStorage que guardam ids de temas ou de matérias
  const CHAVES = ['eschool.progresso.v1', 'eschool.licoes.geradas.v1', 'eschool.banco.gerado.v1', 'eschool.desafio.v1', 'eschool.caderno.v1', 'eschool.chat.history'];
  const CHAVE_AGENTE = 'eschool.chat.agent';

  /** Migra o que está salvo. ls: o localStorage (ou um objeto com getItem e setItem). Devolve quantas chaves mudaram. */
  function migrarArmazenamento(ls) {
    let n = 0;
    CHAVES.forEach(chave => {
      try {
        const raw = ls.getItem(chave);
        if (!raw) return;
        const novo = JSON.stringify(trocar(JSON.parse(raw)));
        if (novo !== raw) { ls.setItem(chave, novo); n++; }
      } catch (e) { /* dado ilegível: fica como está */ }
    });
    try {
      const ag = ls.getItem(CHAVE_AGENTE);
      const m = ag && materiaNova(ag);
      if (m) { ls.setItem(CHAVE_AGENTE, m); n++; }
    } catch (e) { /* sem acesso ao armazenamento */ }
    return n;
  }

  const api = { TEMAS, MATERIAS, trocar, rotaNova, migrarArmazenamento };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.Eschool = root.Eschool || {};
    root.Eschool.migracao = api;
    try { if (root.localStorage) migrarArmazenamento(root.localStorage); } catch (e) { /* navegador sem localStorage */ }
  }
})(typeof window !== 'undefined' ? window : globalThis);
