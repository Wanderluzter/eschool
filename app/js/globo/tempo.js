// Escala da linha do tempo do globo: vai da formação da Terra (4,54 bilhões de anos atrás) até hoje.
// O tempo profundo usa escala logarítmica (em "anos antes do presente") e a história escrita usa
// escala linear, para que tanto os bilhões de anos quanto as décadas recentes caibam na mesma barra.
// Anos: número negativo = antes de Cristo; não existe ano 0 (vira 1).
(function (root) {
  const PRESENTE = 2025; // referência para "anos atrás"
  const ANO_MIN = -4540000000;
  const ANO_MAX = 2024; // último ano com fronteiras no Cliopatria

  const SEGMENTOS = [
    { p0: 0.00, p1: 0.13, y0: ANO_MIN, y1: -538800000, tipo: 'log', rotulo: 'Formação da Terra' },
    { p0: 0.13, p1: 0.23, y0: -538800000, y1: -2580000, tipo: 'log', rotulo: 'Explosão cambriana' },
    { p0: 0.23, p1: 0.33, y0: -2580000, y1: -9700, tipo: 'log', rotulo: 'Gênero Homo' },
    { p0: 0.33, p1: 0.40, y0: -9700, y1: -3400, tipo: 'lin', rotulo: 'Agricultura' },
    { p0: 0.40, p1: 0.57, y0: -3400, y1: 1, tipo: 'lin', rotulo: 'Escrita' },
    { p0: 0.57, p1: 0.75, y0: 1, y1: 1500, tipo: 'lin', rotulo: 'Ano 1' },
    { p0: 0.75, p1: 1.00, y0: 1500, y1: ANO_MAX, tipo: 'lin', rotulo: '1500' },
  ];

  const atras = y => PRESENTE - y; // anos antes do presente

  function arredondar(y) {
    const ya = atras(y);
    if (ya > 100000) {
      // duas casas significativas bastam para o tempo profundo
      const mag = Math.pow(10, Math.floor(Math.log10(ya)) - 2);
      return -Math.round(ya / mag) * mag;
    }
    const r = Math.round(y);
    return r === 0 ? 1 : r;
  }

  /** Ano correspondente a uma posição p (0 a 1) da barra. */
  function anoEm(p) {
    p = Math.min(1, Math.max(0, p));
    const s = SEGMENTOS.find(x => p <= x.p1) || SEGMENTOS[SEGMENTOS.length - 1];
    const t = (p - s.p0) / (s.p1 - s.p0);
    if (s.tipo === 'lin') return arredondar(s.y0 + t * (s.y1 - s.y0));
    const a0 = Math.log(atras(s.y0)), a1 = Math.log(atras(s.y1));
    return arredondar(PRESENTE - Math.exp(a0 + t * (a1 - a0)));
  }

  /** Posição (0 a 1) de um ano na barra. */
  function posicaoDe(y) {
    y = Math.min(ANO_MAX, Math.max(ANO_MIN, y));
    const s = SEGMENTOS.find(x => y <= x.y1) || SEGMENTOS[SEGMENTOS.length - 1];
    let t;
    if (s.tipo === 'lin') t = (y - s.y0) / (s.y1 - s.y0);
    else {
      const a0 = Math.log(atras(s.y0)), a1 = Math.log(atras(s.y1));
      t = (Math.log(atras(y)) - a0) / (a1 - a0);
    }
    return s.p0 + Math.min(1, Math.max(0, t)) * (s.p1 - s.p0);
  }

  function numero(n, casas) {
    return n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
  }

  /** Texto legível de um ano: "4,54 bilhões de anos atrás", "12 mil anos atrás", "753 a.C.", "1500". */
  function formatar(y) {
    const ya = atras(y);
    if (ya >= 1e9) return `${numero(ya / 1e9, 2)} bilhões de anos atrás`;
    if (ya >= 2e6) return `${numero(ya / 1e6, ya >= 1e8 ? 0 : 1)} milhões de anos atrás`;
    if (ya >= 1e6) return `${numero(ya / 1e6, 2)} milhão de anos atrás`;
    if (ya >= 12000) return `${numero(Math.round(ya / 1000), 0)} mil anos atrás`;
    if (y < 0) return `${-y} a.C.`;
    if (y < 1000) return `${y} d.C.`;
    return String(y);
  }

  /** Largura da janela de tempo (em anos) para mostrar eventos "perto" do ano atual: ±1,5% da barra. */
  function janela(y) {
    const p = posicaoDe(y);
    const a = anoEm(Math.max(0, p - 0.015)), b = anoEm(Math.min(1, p + 0.015));
    return { de: Math.min(a, y), ate: Math.max(b, y) };
  }

  /** Quanto avançar com as setas do teclado ou no "tocar": cerca de 0,2% da barra. */
  function proximo(y, sentido = 1) {
    const p = posicaoDe(y);
    let n = anoEm(p + sentido * 0.002);
    if (n === y) n = arredondar(y + sentido);
    return Math.min(ANO_MAX, Math.max(ANO_MIN, n));
  }

  const api = { PRESENTE, ANO_MIN, ANO_MAX, SEGMENTOS, anoEm, posicaoDe, formatar, janela, proximo, arredondar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoTempo = api; }
})(typeof window !== 'undefined' ? window : globalThis);
