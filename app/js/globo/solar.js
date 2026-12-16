// Posições dos planetas ao redor do Sol (heliocêntricas, no plano da eclíptica), a partir dos elementos
// keplerianos aproximados do JPL (E. M. Standish, válidos de 1800 a 2050). Sem dependências.
(function (root) {
  const RAD = Math.PI / 180;
  const J2000 = Date.UTC(2000, 0, 1, 12); // 1º jan 2000, 12h TT (aprox.)

  function seculos(data) { return (data.getTime() - J2000) / (36525 * 86400000); }

  function elementos(orbita, T) {
    const v = k => orbita[k][0] + orbita[k][1] * T;
    return { a: v('a'), e: v('e'), I: v('I'), L: v('L'), w: v('w'), O: v('O') };
  }

  function resolverKepler(M, e) {
    // M em graus; devolve a anomalia excêntrica E em radianos
    let m = ((M % 360) + 540) % 360 - 180;
    const mr = m * RAD;
    let E = mr + e * Math.sin(mr);
    for (let i = 0; i < 30; i++) {
      const d = (E - e * Math.sin(E) - mr) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-10) break;
    }
    return E;
  }

  // posição na órbita para uma anomalia excêntrica E (radianos), em UA, coordenadas da eclíptica
  function pontoNaOrbita(el, E) {
    const xp = el.a * (Math.cos(E) - el.e), yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
    const w = (el.w - el.O) * RAD, O = el.O * RAD, I = el.I * RAD;
    const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
    return {
      x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
      y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
      z: (sw * sI) * xp + (cw * sI) * yp,
    };
  }

  function posicao(orbita, data) {
    const el = elementos(orbita, seculos(data));
    return pontoNaOrbita(el, resolverKepler(el.L - el.w, el.e));
  }

  // pontos da órbita inteira (elipse) na data dada
  function orbitaCompleta(orbita, data, n = 180) {
    const el = elementos(orbita, seculos(data));
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(pontoNaOrbita(el, (i / n) * 2 * Math.PI));
    return pts;
  }

  function longitude(p) { return ((Math.atan2(p.y, p.x) / RAD) + 360) % 360; }

  const api = { posicao, orbitaCompleta, longitude, seculos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoSolar = api; }
})(typeof window !== 'undefined' ? window : globalThis);
