// Fronteiras históricas do globo (Cliopatria, Seshat Global History Databank, CC BY 4.0).
// Lê app/data/historia/fronteiras.json (gerado por scripts/gen_historia_fronteiras.js) e devolve,
// para um ano, as entidades políticas que existiam. As geometrias só são montadas quando usadas.
(function (root) {
  const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
  function deB36(s) { let n = 0; for (const ch of s) n = n * 36 + B36.indexOf(ch); return n; }

  /** Desfaz a codificação de uma lista de arcos (ver codificarAnel no script gerador). */
  function decodificarAnel(texto) {
    const out = []; let ant = 0;
    if (!texto) return out;
    for (const tok of texto.split(' ')) {
      if (tok[0] === '*') {
        const n = deB36(tok.slice(1));
        for (let i = 0; i < n; i++) { ant += 1; out.push(ant); }
      } else {
        const d = tok[0] === '-' ? -deB36(tok.slice(1)) : deB36(tok);
        ant += d; out.push(ant);
      }
    }
    return out;
  }

  /** Converte o texto da geometria em um objeto de geometria TopoJSON ({type, arcs}). */
  function decodificarGeometria(texto) {
    if (!texto) return null;
    if (texto[0] === 'P') return { type: 'Polygon', arcs: texto.slice(1).split('|').map(decodificarAnel) };
    if (texto[0] === 'M') return { type: 'MultiPolygon', arcs: texto.slice(1).split(';').map(p => p.split('|').map(decodificarAnel)) };
    return null;
  }

  /** Cria o acervo a partir do JSON bruto. topojson = biblioteca topojson-client. */
  function criar(bruto, topojson) {
    const T = bruto.textos;
    const topologia = { type: 'Topology', transform: bruto.transform, arcs: bruto.arcs, objects: {} };
    const entidades = bruto.entidades.map((r, i) => ({
      i, nome: T[r[0]], de: r[1], ate: r[2], wikidata: T[r[3]], wikipedia: T[r[4]],
      centro: [r[5], r[6]], continente: T[r[7]], _geo: r[8], _feature: null,
    }));
    const porInicio = entidades.slice().sort((a, b) => a.de - b.de);
    const primeiroAno = porInicio.length ? porInicio[0].de : 0;
    const ultimoAno = entidades.reduce((m, e) => Math.max(m, e.ate), -Infinity);

    function ativas(ano) {
      if (ano < primeiroAno || ano > ultimoAno) return [];
      const out = [];
      for (const e of porInicio) {
        if (e.de > ano) break;
        if (e.ate >= ano) out.push(e);
      }
      return out;
    }

    function feature(e) {
      if (!e._feature) {
        const g = decodificarGeometria(e._geo);
        e._feature = g ? topojson.feature(topologia, g) : { type: 'Feature', geometry: null };
        e._feature.properties = { nome: e.nome };
      }
      return e._feature;
    }

    /** Todos os registros de uma mesma entidade (para mostrar de quando a quando ela existiu). */
    function historico(nome) {
      return entidades.filter(e => e.nome === nome).sort((a, b) => a.de - b.de);
    }

    return { entidades, ativas, feature, historico, primeiroAno, ultimoAno };
  }

  const api = { decodificarAnel, decodificarGeometria, criar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoFronteiras = api; }
})(typeof window !== 'undefined' ? window : globalThis);
