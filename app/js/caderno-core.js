// Regras do caderno de anotações, sem DOM: criar, ordenar, buscar, migrar e exportar páginas.
// Usado pelo navegador (window.Eschool.cadernoCore) e pelos testes em Node.
(function (root) {
  const VERSAO = 1;
  const SEM_TITULO = 'Página sem título';

  function novoId() {
    return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function estadoVazio() { return { versao: VERSAO, notas: [], aberta: null }; }

  /** Garante a forma do estado lido do armazenamento (tolerante a dados velhos ou corrompidos). */
  function normalizar(estado) {
    if (!estado || typeof estado !== 'object' || !Array.isArray(estado.notas)) return estadoVazio();
    const notas = estado.notas
      .filter(n => n && typeof n === 'object' && n.id)
      .map(n => ({
        id: String(n.id),
        titulo: typeof n.titulo === 'string' ? n.titulo : '',
        texto: typeof n.texto === 'string' ? n.texto : '',
        contexto: n.contexto && n.contexto.rota ? { rota: String(n.contexto.rota), rotulo: String(n.contexto.rotulo || '') } : null,
        fixada: !!n.fixada,
        criada: Number(n.criada) || Date.now(),
        editada: Number(n.editada) || Number(n.criada) || Date.now(),
      }));
    const aberta = notas.some(n => n.id === estado.aberta) ? estado.aberta : null;
    return { versao: VERSAO, notas, aberta };
  }

  function criarNota({ titulo = '', texto = '', contexto = null } = {}, agora = Date.now()) {
    return { id: novoId(), titulo, texto, contexto: contexto && contexto.rota ? contexto : null, fixada: false, criada: agora, editada: agora };
  }

  /** Tira marcações de Markdown simples para títulos e resumos. */
  function textoLimpo(s) {
    return String(s || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/^\s{0,3}(#{1,6}|>|[-*]|\d+[.)])\s+/gm, '')
      .replace(/[*_`]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function primeiraLinha(texto) {
    const linha = String(texto || '').split('\n').find(l => l.trim());
    return linha ? textoLimpo(linha) : '';
  }

  function tituloExibido(nota) {
    const t = (nota.titulo || '').trim() || primeiraLinha(nota.texto);
    if (!t) return SEM_TITULO;
    return t.length > 70 ? t.slice(0, 68).trimEnd() + '…' : t;
  }

  function resumo(nota, max = 120) {
    let texto = String(nota.texto || '');
    // sem título próprio, a primeira linha já virou o título: o resumo começa depois dela
    if (!(nota.titulo || '').trim()) {
      const linhas = texto.split('\n');
      const i = linhas.findIndex(l => l.trim());
      if (i >= 0) texto = linhas.slice(i + 1).join('\n');
    }
    const limpo = textoLimpo(texto);
    return limpo.length > max ? limpo.slice(0, max - 1).trimEnd() + '…' : limpo;
  }

  function contarPalavras(texto) {
    const t = String(texto || '').trim();
    return t ? t.split(/\s+/).length : 0;
  }

  /** Fixadas primeiro, depois as editadas mais recentemente. */
  function ordenar(notas) {
    return [...notas].sort((a, b) => (b.fixada - a.fixada) || (b.editada - a.editada));
  }

  function semAcento(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  /** Todas as palavras da busca precisam aparecer no título, no texto ou no contexto. */
  function buscar(notas, termo) {
    const palavras = semAcento(termo).split(/\s+/).filter(Boolean);
    if (!palavras.length) return notas;
    return notas.filter(n => {
      const alvo = semAcento(`${n.titulo}\n${n.texto}\n${n.contexto ? n.contexto.rotulo : ''}`);
      return palavras.every(p => alvo.includes(p));
    });
  }

  /** Traz o texto do antigo bloco de notas (uma área de texto só) para a primeira página do caderno. */
  function migrar(estado, textoAntigo, agora = Date.now()) {
    const e = normalizar(estado);
    if (estado == null && textoAntigo && textoAntigo.trim()) {
      const nota = criarNota({ titulo: 'Bloco de notas', texto: textoAntigo }, agora);
      e.notas.push(nota);
      e.aberta = nota.id;
    }
    return e;
  }

  /** Junta páginas de um backup com as locais: a mesma página fica com a versão editada por último. */
  function mesclar(locais, importadas) {
    const mapa = new Map(locais.map(n => [n.id, n]));
    normalizar({ notas: importadas || [] }).notas.forEach(n => {
      const atual = mapa.get(n.id);
      if (!atual || n.editada > atual.editada) mapa.set(n.id, n);
    });
    return [...mapa.values()];
  }

  /** Acrescenta um texto à página "Anotações rápidas" (cria a página se não existir). */
  function anexar(estado, texto, agora = Date.now()) {
    const e = normalizar(estado);
    let nota = e.notas.find(n => n.titulo === 'Anotações rápidas');
    if (!nota) { nota = criarNota({ titulo: 'Anotações rápidas' }, agora); e.notas.push(nota); }
    nota.texto = nota.texto ? `${nota.texto}\n\n${texto}` : String(texto);
    nota.editada = agora;
    return { estado: e, nota };
  }

  function dataLonga(ts) {
    return new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  /** "agora há pouco", "há 12 min", "hoje, 14:32", "ontem, 09:10", "12 de dez." */
  function quando(ts, agora = Date.now()) {
    const d = new Date(ts), hoje = new Date(agora);
    const min = Math.floor((agora - ts) / 60000);
    if (min < 1) return 'agora há pouco';
    if (min < 60) return `há ${min} min`;
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const mesmoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (mesmoDia(d, hoje)) return `hoje, ${hora}`;
    const ontem = new Date(hoje); ontem.setDate(hoje.getDate() - 1);
    if (mesmoDia(d, ontem)) return `ontem, ${hora}`;
    const opcoes = { day: 'numeric', month: 'short' };
    if (d.getFullYear() !== hoje.getFullYear()) opcoes.year = 'numeric';
    return d.toLocaleDateString('pt-BR', opcoes);
  }

  function paraMarkdown(nota) {
    const partes = [`# ${tituloExibido(nota)}`];
    if (nota.contexto) partes.push(`> ${nota.contexto.rotulo}`);
    partes.push(`_Criada em ${dataLonga(nota.criada)} · editada em ${dataLonga(nota.editada)}_`);
    if (nota.texto.trim()) partes.push(nota.texto.trim());
    return partes.join('\n\n') + '\n';
  }

  function todasParaMarkdown(notas) {
    return ordenar(notas).map(paraMarkdown).join('\n---\n\n');
  }

  /** Nome de arquivo seguro a partir do título. */
  function nomeArquivo(nota) {
    const base = semAcento(tituloExibido(nota)).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
    return (base || 'pagina') + '.md';
  }

  const api = {
    VERSAO, SEM_TITULO, estadoVazio, normalizar, criarNota, tituloExibido, resumo, contarPalavras,
    ordenar, buscar, migrar, mesclar, anexar, quando, dataLonga, paraMarkdown, todasParaMarkdown, nomeArquivo,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.cadernoCore = api; }
})(typeof window !== 'undefined' ? window : globalThis);
