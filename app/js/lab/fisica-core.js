// Laboratório de física: as contas dos experimentos, sem tela (testadas em tests/laboratorio.test.js).
(function (root) {
  const GRAVIDADES = [
    { id: 'terra', nome: 'Terra', g: 9.81 },
    { id: 'lua', nome: 'Lua', g: 1.62 },
    { id: 'marte', nome: 'Marte', g: 3.71 },
    { id: 'jupiter', nome: 'Júpiter', g: 24.79 },
  ];

  // ---------- pêndulo simples: θ'' = -(g/L) sen θ - b θ'
  function aceleracaoPendulo(theta, omega, L, g, b) { return -(g / L) * Math.sin(theta) - b * omega; }

  /** Um passo de Runge-Kutta de 4ª ordem. Estado: { theta (rad), omega (rad/s) }. */
  function passoPendulo(estado, L, g, b, dt) {
    const f = (th, om) => [om, aceleracaoPendulo(th, om, L, g, b)];
    const { theta, omega } = estado;
    const k1 = f(theta, omega);
    const k2 = f(theta + k1[0] * dt / 2, omega + k1[1] * dt / 2);
    const k3 = f(theta + k2[0] * dt / 2, omega + k2[1] * dt / 2);
    const k4 = f(theta + k3[0] * dt, omega + k3[1] * dt);
    return {
      theta: theta + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      omega: omega + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    };
  }

  /** Período para pequenas oscilações: T = 2π √(L/g). */
  function periodoPequeno(L, g) { return 2 * Math.PI * Math.sqrt(L / g); }

  /** Período para amplitude θ0 (série até θ0⁴), mais fiel para ângulos grandes. */
  function periodoAmplitude(L, g, theta0) {
    const t2 = theta0 * theta0;
    return periodoPequeno(L, g) * (1 + t2 / 16 + 11 * t2 * t2 / 3072);
  }

  /** Energias por quilograma (J/kg), com a altura zero no ponto mais baixo. */
  function energiasPendulo(estado, L, g) {
    const v = estado.omega * L;
    const cinetica = 0.5 * v * v;
    const potencial = g * L * (1 - Math.cos(estado.theta));
    return { cinetica, potencial, total: cinetica + potencial };
  }

  // ---------- lançamento oblíquo sem resistência do ar
  function lancamento(v0, anguloGraus, h0, g) {
    const a = anguloGraus * Math.PI / 180;
    const vx = v0 * Math.cos(a), vy = v0 * Math.sin(a);
    const tVoo = (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g;
    const tSubida = Math.max(0, vy / g);
    return {
      vx, vy, tVoo, tSubida,
      alcance: vx * tVoo,
      alturaMax: h0 + (vy > 0 ? vy * vy / (2 * g) : 0),
      posicao(t) { return { x: vx * t, y: h0 + vy * t - g * t * t / 2 }; },
    };
  }

  // ---------- colisão em uma dimensão com coeficiente de restituição e (0 = grudam, 1 = elástica)
  function colisao(m1, v1, m2, v2, e) {
    const p = m1 * v1 + m2 * v2;
    const u1 = (p + m2 * e * (v2 - v1)) / (m1 + m2);
    const u2 = (p + m1 * e * (v1 - v2)) / (m1 + m2);
    const ec = (m, v) => 0.5 * m * v * v;
    return {
      v1: u1, v2: u2,
      momentoAntes: p, momentoDepois: m1 * u1 + m2 * u2,
      energiaAntes: ec(m1, v1) + ec(m2, v2), energiaDepois: ec(m1, u1) + ec(m2, u2),
    };
  }

  // ---------- gás ideal: P V = n R T
  const R = 8.314; // J/(mol·K)
  /** Pressão em kPa, com n em mol, T em kelvin e V em litros (J/L = kPa). */
  function pressaoGas(n, T, V) { return n * R * T / V; }

  const api = { GRAVIDADES, passoPendulo, periodoPequeno, periodoAmplitude, energiasPendulo, lancamento, colisao, R, pressaoGas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.fisicaCore = api; }
})(typeof window !== 'undefined' ? window : globalThis);
