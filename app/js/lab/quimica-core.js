// Laboratório de química: o béquer e suas reações, sem tela (testado em tests/laboratorio.test.js).
// Quantidades em milimol (mmol) e volume em mL, então mmol/mL dá a concentração em mol/L.
// O modelo é simplificado de propósito: as reações em solução acontecem na hora; as com metal, aos poucos.
// O pH é aproximado (ácido ou base forte em excesso, tampão, ácido ou base fraca sozinha).
// Entalpias padrão (kJ/mol, a 25 °C) calculadas das entalpias de formação de tabelas usuais.
(function (root) {
  const REAGENTES = [
    { id: 'agua', nome: 'Água', rotulo: 'H₂O', dose: '50 mL', tipo: 'solucao', cor: '#9cc8f0', volume: 50, especies: {}, descricao: 'Água destilada, para diluir.' },
    { id: 'hcl', nome: 'Ácido clorídrico', rotulo: 'HCl 1 mol/L', dose: '10 mL', tipo: 'solucao', cor: '#e9eef2', volume: 10, especies: { H: 10, Cl: 10 }, descricao: 'Ácido forte: em água se separa todo em H⁺ e Cl⁻. É o ácido do suco gástrico.' },
    { id: 'naoh', nome: 'Hidróxido de sódio', rotulo: 'NaOH 1 mol/L', dose: '10 mL', tipo: 'solucao', cor: '#eef0f4', volume: 10, especies: { OH: 10, Na: 10 }, descricao: 'Base forte (soda cáustica): libera OH⁻ na água.' },
    { id: 'vinagre', nome: 'Vinagre', rotulo: 'CH₃COOH ~0,8 mol/L', dose: '10 mL', tipo: 'solucao', cor: '#f2e7c9', volume: 10, especies: { HAc: 8 }, descricao: 'Ácido acético a cerca de 5%. É um ácido fraco: só uma pequena parte se separa em íons.' },
    { id: 'bicarbonato', nome: 'Bicarbonato de sódio', rotulo: 'NaHCO₃', dose: '1 colher (2 g)', tipo: 'solido', cor: '#fbfbf6', volume: 0, especies: { HCO3: 24, Na: 24 }, descricao: 'Sal que reage com ácidos soltando gás carbônico. Em água deixa o meio levemente básico.' },
    { id: 'sal', nome: 'Sal de cozinha', rotulo: 'NaCl', dose: '1 colher (2 g)', tipo: 'solido', cor: '#ffffff', volume: 0, especies: { Na: 34, Cl: 34 }, descricao: 'Cloreto de sódio. Dissolve e libera íons Na⁺ e Cl⁻.' },
    { id: 'cuso4', nome: 'Sulfato de cobre', rotulo: 'CuSO₄ 0,5 mol/L', dose: '10 mL', tipo: 'solucao', cor: '#2f7fd6', volume: 10, especies: { Cu2: 5, SO4: 5 }, descricao: 'Solução azul: a cor vem dos íons Cu²⁺ rodeados de água.' },
    { id: 'agno3', nome: 'Nitrato de prata', rotulo: 'AgNO₃ 0,1 mol/L', dose: '10 mL', tipo: 'solucao', cor: '#f1f1ef', volume: 10, especies: { Ag: 1, NO3: 1 }, descricao: 'Fonte de íons Ag⁺. Usado para reconhecer cloreto na água.' },
    { id: 'magnesio', nome: 'Fita de magnésio', rotulo: 'Mg', dose: '0,1 g', tipo: 'metal', cor: '#c9ccd1', volume: 0, especies: { Mg: 4.1 }, descricao: 'Metal muito reativo: desloca o hidrogênio dos ácidos.' },
    { id: 'ferro', nome: 'Prego de ferro', rotulo: 'Fe', dose: '1 prego (2 g)', tipo: 'metal', cor: '#7d838c', volume: 0, especies: { Fe: 35.8 }, descricao: 'O ferro é mais reativo que o cobre e pode tirar o lugar dele numa solução.' },
    { id: 'fenolftaleina', nome: 'Fenolftaleína', rotulo: 'indicador', dose: '3 gotas', tipo: 'indicador', cor: '#f7f3fb', volume: 0.15, especies: {}, indicador: 'fenolftaleina', descricao: 'Indicador: incolor em meio ácido ou neutro, rosa em meio básico (pH acima de cerca de 8,2).' },
    { id: 'repolho', nome: 'Extrato de repolho roxo', rotulo: 'indicador natural', dose: '5 mL', tipo: 'indicador', cor: '#7b4fa8', volume: 5, especies: {}, indicador: 'repolho', descricao: 'Indicador natural: vermelho em ácido forte, roxo perto do neutro, verde e amarelo em base forte.' },
  ];

  const REACOES = {
    neutralizacao: { nome: 'Neutralização', equacao: 'H⁺ + OH⁻ → H₂O', dH: -55.8, temas: ['quimica.reacoes_e_calculos.funcoes_inorganicas', 'quimica.fisico_quimica.termoquimica'], explicacao: 'O H⁺ do ácido e o OH⁻ da base se juntam e formam água. Os outros íons (Na⁺ e Cl⁻, por exemplo) ficam na água: é o sal. A reação libera calor, então a temperatura sobe.' },
    acetico_base: { nome: 'Neutralização de ácido fraco', equacao: 'CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O', dH: -56, temas: ['quimica.reacoes_e_calculos.funcoes_inorganicas', 'quimica.fisico_quimica.equilibrio_quimico_e_ph'], explicacao: 'A base tira o H⁺ do ácido acético e forma acetato e água. Com parte do ácido ainda sem reagir, a mistura vira um tampão, que segura o pH.' },
    bicarbonato_base: { nome: 'Bicarbonato com base', equacao: 'HCO₃⁻ + OH⁻ → CO₃²⁻ + H₂O', dH: -40.9, temas: ['quimica.fisico_quimica.equilibrio_quimico_e_ph'], explicacao: 'O bicarbonato também pode ceder um H⁺: com base forte vira carbonato, e o meio fica bem básico.' },
    carbonato_acido: { nome: 'Carbonato com ácido', equacao: 'CO₃²⁻ + H⁺ → HCO₃⁻', dH: -14.9, temas: ['quimica.fisico_quimica.equilibrio_quimico_e_ph'], explicacao: 'O carbonato recebe um H⁺ e volta a ser bicarbonato. Com mais ácido, solta gás carbônico.' },
    carbonato_acetico: { nome: 'Carbonato com vinagre', equacao: 'CO₃²⁻ + CH₃COOH → HCO₃⁻ + CH₃COO⁻', dH: null, temas: ['quimica.fisico_quimica.equilibrio_quimico_e_ph'], explicacao: 'O carbonato tira um H⁺ do ácido acético e vira bicarbonato.' },
    bicarbonato_acido: { nome: 'Efervescência', equacao: 'HCO₃⁻ + H⁺ → H₂O + CO₂↑', dH: 12.7, gas: 'CO2', temas: ['quimica.reacoes_e_calculos.reacoes_quimicas_e_balanceamento', 'quimica.reacoes_e_calculos.funcoes_inorganicas'], explicacao: 'O ácido transforma o bicarbonato em ácido carbônico, que se desfaz em água e gás carbônico. As bolhas são o CO₂ escapando. A reação absorve um pouco de calor.' },
    bicarbonato_vinagre: { nome: 'Vulcão de bicarbonato', equacao: 'HCO₃⁻ + CH₃COOH → CH₃COO⁻ + H₂O + CO₂↑', dH: 12.5, gas: 'CO2', temas: ['quimica.reacoes_e_calculos.reacoes_quimicas_e_balanceamento', 'quimica.reacoes_e_calculos.estequiometria'], explicacao: 'O ácido acético do vinagre reage com o bicarbonato e solta gás carbônico. É a reação do "vulcão" das feiras de ciências. A mistura esfria um pouco.' },
    cloreto_prata: { nome: 'Precipitação de cloreto de prata', equacao: 'Ag⁺ + Cl⁻ → AgCl↓', dH: -65.4, temas: ['quimica.reacoes_e_calculos.reacoes_quimicas_e_balanceamento', 'quimica.reacoes_e_calculos.solucoes_e_concentracao'], explicacao: 'Os íons prata e cloreto se juntam num sólido que quase não dissolve na água: um pó branco que turva o líquido e desce para o fundo. É assim que se testa se há cloreto numa água.' },
    hidroxido_cobre: { nome: 'Precipitação de hidróxido de cobre', equacao: 'Cu²⁺ + 2 OH⁻ → Cu(OH)₂↓', dH: -54.6, temas: ['quimica.reacoes_e_calculos.reacoes_quimicas_e_balanceamento'], explicacao: 'Com base em excesso, os íons de cobre formam hidróxido de cobre, um sólido azul-claro que flutua no líquido.' },
    hidroxido_ferro: { nome: 'Precipitação de hidróxido de ferro(II)', equacao: 'Fe²⁺ + 2 OH⁻ → Fe(OH)₂↓', dH: null, temas: ['quimica.reacoes_e_calculos.reacoes_quimicas_e_balanceamento'], explicacao: 'Os íons de ferro(II) formam com a base um sólido verde-acinzentado.' },
    hidroxido_magnesio: { nome: 'Precipitação de hidróxido de magnésio', equacao: 'Mg²⁺ + 2 OH⁻ → Mg(OH)₂↓', dH: null, temas: ['quimica.reacoes_e_calculos.funcoes_inorganicas'], explicacao: 'Os íons de magnésio formam com a base um sólido branco. Em suspensão na água é o "leite de magnésia".' },
    dissolve_cobre: { nome: 'O ácido dissolve o hidróxido de cobre', equacao: 'Cu(OH)₂ + 2 H⁺ → Cu²⁺ + 2 H₂O', dH: null, temas: ['quimica.reacoes_e_calculos.funcoes_inorganicas'], explicacao: 'O ácido neutraliza o hidróxido sólido, e os íons de cobre voltam para a solução azul.' },
    dissolve_ferro: { nome: 'O ácido dissolve o hidróxido de ferro', equacao: 'Fe(OH)₂ + 2 H⁺ → Fe²⁺ + 2 H₂O', dH: null, temas: ['quimica.reacoes_e_calculos.funcoes_inorganicas'], explicacao: 'O ácido neutraliza o hidróxido sólido, e os íons de ferro voltam para a solução.' },
    dissolve_magnesio: { nome: 'O ácido dissolve o hidróxido de magnésio', equacao: 'Mg(OH)₂ + 2 H⁺ → Mg²⁺ + 2 H₂O', dH: null, temas: ['quimica.reacoes_e_calculos.funcoes_inorganicas'], explicacao: 'É o que o leite de magnésia faz no estômago: neutraliza o excesso de ácido.' },
    magnesio_acido: { nome: 'Metal com ácido', equacao: 'Mg + 2 H⁺ → Mg²⁺ + H₂↑', dH: -466.9, gas: 'H2', temas: ['quimica.fisico_quimica.eletroquimica', 'quimica.fisico_quimica.cinetica_quimica'], explicacao: 'O magnésio cede elétrons ao H⁺ (se oxida), e o hidrogênio vira gás. A fita vai sumindo, aparecem bolhas e a água esquenta bastante.' },
    magnesio_vinagre: { nome: 'Metal com ácido fraco', equacao: 'Mg + 2 CH₃COOH → Mg²⁺ + 2 CH₃COO⁻ + H₂↑', dH: -467, gas: 'H2', temas: ['quimica.fisico_quimica.eletroquimica', 'quimica.fisico_quimica.cinetica_quimica'], explicacao: 'A mesma reação do magnésio com ácido, mas bem mais lenta: o ácido acético tem pouco H⁺ livre de cada vez.' },
    ferro_cobre: { nome: 'Deslocamento de metal', equacao: 'Fe + Cu²⁺ → Fe²⁺ + Cu', dH: -153.9, temas: ['quimica.fisico_quimica.eletroquimica'], explicacao: 'O ferro é mais reativo e cede elétrons aos íons de cobre. O cobre metálico se deposita no prego (fica avermelhado) e o azul da solução vai sumindo.' },
    ferro_acido: { nome: 'Ferro com ácido', equacao: 'Fe + 2 H⁺ → Fe²⁺ + H₂↑', dH: -89.1, gas: 'H2', temas: ['quimica.fisico_quimica.eletroquimica', 'quimica.fisico_quimica.cinetica_quimica'], explicacao: 'O ferro também reage com ácido forte e solta hidrogênio, só que mais devagar que o magnésio. É um começo de corrosão.' },
  };

  // reações que acontecem na hora, nesta ordem (a neutralização vem antes das precipitações)
  const INSTANTANEAS = [
    ['neutralizacao', { H: 1, OH: 1 }, {}],
    ['acetico_base', { HAc: 1, OH: 1 }, { Ac: 1 }],
    ['dissolve_cobre', { CuOH2: 1, H: 2 }, { Cu2: 1 }],
    ['dissolve_ferro', { FeOH2: 1, H: 2 }, { Fe2: 1 }],
    ['dissolve_magnesio', { MgOH2: 1, H: 2 }, { Mg2: 1 }],
    ['carbonato_acido', { CO3: 1, H: 1 }, { HCO3: 1 }],
    ['carbonato_acetico', { CO3: 1, HAc: 1 }, { HCO3: 1, Ac: 1 }],
    ['bicarbonato_acido', { HCO3: 1, H: 1 }, { CO2: 1 }],
    ['bicarbonato_vinagre', { HCO3: 1, HAc: 1 }, { Ac: 1, CO2: 1 }],
    ['bicarbonato_base', { HCO3: 1, OH: 1 }, { CO3: 1 }],
    ['cloreto_prata', { Ag: 1, Cl: 1 }, { AgCl: 1 }],
    ['hidroxido_cobre', { Cu2: 1, OH: 2 }, { CuOH2: 1 }],
    ['hidroxido_ferro', { Fe2: 1, OH: 2 }, { FeOH2: 1 }],
    ['hidroxido_magnesio', { Mg2: 1, OH: 2 }, { MgOH2: 1 }],
  ];

  // reações com metal: andam aos poucos; taxa em mmol/s conforme a concentração do outro reagente
  const GRADUAIS = [
    ['magnesio_acido', { Mg: 1, H: 2 }, { Mg2: 1, H2: 1 }, c => 0.8 * Math.min(1, c.H / 0.2)],
    ['magnesio_vinagre', { Mg: 1, HAc: 2 }, { Mg2: 1, Ac: 2, H2: 1 }, c => 0.06 * Math.min(1, c.HAc / 0.2)],
    ['ferro_cobre', { Fe: 1, Cu2: 1 }, { Fe2: 1, Cu: 1 }, c => 0.09 * Math.min(1, c.Cu2 / 0.05)],
    ['ferro_acido', { Fe: 1, H: 2 }, { Fe2: 1, H2: 1 }, c => 0.03 * Math.min(1, c.H / 0.2)],
  ];

  const VOLUME_MAX = 250;
  const C_AGUA = 4.18; // J/(g·°C)
  const PRECIPITADOS = { AgCl: { nome: 'cloreto de prata', cor: [245, 245, 240] }, CuOH2: { nome: 'hidróxido de cobre', cor: [110, 175, 235] }, FeOH2: { nome: 'hidróxido de ferro(II)', cor: [120, 145, 100] }, MgOH2: { nome: 'hidróxido de magnésio', cor: [240, 240, 236] } };
  const EPS = 1e-9;

  function novoBequer() {
    return { volume: 0, especies: {}, temperatura: 25, indicadores: {}, gasPendente: { CO2: 0, H2: 0 }, gasLiberado: { CO2: 0, H2: 0 }, taxaGas: 0, ocorridas: {}, adicionados: [] };
  }
  const q = (b, k) => b.especies[k] || 0;
  const conc = (b, k) => (b.volume > 0 ? q(b, k) / b.volume : 0);

  /** Aplica uma reação com o avanço x (mmol). Devolve o evento. */
  function aplicar(b, id, reag, prod, x) {
    for (const [k, n] of Object.entries(reag)) { b.especies[k] = q(b, k) - n * x; if (b.especies[k] < EPS) delete b.especies[k]; }
    for (const [k, n] of Object.entries(prod)) {
      if (k === 'CO2' || k === 'H2') { b.gasPendente[k] += n * x; b.gasLiberado[k] += n * x; }
      else b.especies[k] = q(b, k) + n * x;
    }
    const r = REACOES[id];
    if (r.dH != null && b.volume > 0) b.temperatura += (-r.dH * x) / (b.volume * C_AGUA);
    const nova = !b.ocorridas[id];
    b.ocorridas[id] = (b.ocorridas[id] || 0) + x;
    return { id, quantidade: x, nova };
  }

  function reagirInstantaneas(b) {
    const eventos = [];
    for (let passe = 0; passe < 12; passe++) {
      let mudou = false;
      for (const [id, reag, prod] of INSTANTANEAS) {
        const x = Math.min(...Object.entries(reag).map(([k, n]) => q(b, k) / n));
        if (x > EPS) { eventos.push(aplicar(b, id, reag, prod, x)); mudou = true; }
      }
      if (!mudou) break;
    }
    return juntar(eventos);
  }

  function juntar(eventos) {
    const m = new Map();
    for (const e of eventos) {
      const a = m.get(e.id);
      if (a) { a.quantidade += e.quantidade; a.nova = a.nova || e.nova; } else m.set(e.id, { ...e });
    }
    return [...m.values()];
  }

  /** Põe uma dose de um reagente no béquer. */
  function adicionar(b, reagenteId) {
    const r = REAGENTES.find(x => x.id === reagenteId);
    if (!r) return { ok: false, motivo: 'Reagente desconhecido.' };
    if (b.volume + r.volume > VOLUME_MAX) return { ok: false, motivo: 'O béquer está cheio. Esvazie para começar de novo.' };
    if (r.tipo !== 'solucao' && r.tipo !== 'indicador' && b.volume <= 0) return { ok: false, motivo: 'Ponha algum líquido antes, como água ou uma solução.' };
    b.volume += r.volume;
    for (const [k, n] of Object.entries(r.especies)) b.especies[k] = q(b, k) + n;
    if (r.indicador) b.indicadores[r.indicador] = true;
    b.adicionados.push(r.id);
    return { ok: true, eventos: reagirInstantaneas(b) };
  }

  /** Faz o tempo andar dt segundos: reações com metal e o gás que ainda está saindo. */
  function avancar(b, dt) {
    const eventos = [];
    let gasAgora = 0;
    if (b.volume > 0) {
      const c = { H: conc(b, 'H'), HAc: conc(b, 'HAc'), Cu2: conc(b, 'Cu2') };
      for (const [id, reag, prod, taxa] of GRADUAIS) {
        const limite = Math.min(...Object.entries(reag).map(([k, n]) => q(b, k) / n));
        if (limite <= EPS) continue;
        // o finzinho acaba de uma vez, para a reação não se arrastar para sempre
        const x = limite < 0.02 ? limite : Math.min(limite, taxa(c) * dt);
        if (x > EPS) { eventos.push(aplicar(b, id, reag, prod, x)); if (prod.H2) gasAgora += x; }
      }
      eventos.push(...reagirInstantaneas(b));
    }
    // o gás já formado sai em alguns segundos (as bolhas que se veem)
    let saindo = 0;
    for (const k of ['CO2', 'H2']) {
      const s = Math.min(b.gasPendente[k], Math.max(0.4, b.gasPendente[k] * 0.45) * dt);
      b.gasPendente[k] -= s; saindo += s;
    }
    b.taxaGas = dt > 0 ? (saindo + gasAgora) / dt : 0;
    // o béquer troca calor com a sala: volta devagar para 25 °C
    b.temperatura += (25 - b.temperatura) * Math.min(1, dt * 0.01);
    return juntar(eventos);
  }

  function emAndamento(b) {
    return b.gasPendente.CO2 + b.gasPendente.H2 > 0.01 || GRADUAIS.some(([, reag]) => Object.entries(reag).every(([k, n]) => q(b, k) / n > EPS));
  }

  const PKA = { HAc: 4.76, HCO3: 10.33, Cu2: 7.5, Fe2: 9.5 };
  const log10 = Math.log10;
  function phFraco(pKa, C) { return 0.5 * (pKa - log10(C)); }
  function phBaseFraca(pKa, C) { const kb = Math.pow(10, pKa - 14); return 14 + log10(Math.sqrt(kb * C)); }

  /** pH aproximado da solução (7 quando não há nada ácido ou básico). */
  function ph(b) {
    if (b.volume <= 0) return null;
    const c = k => conc(b, k);
    let v;
    if (c('H') > 1e-7) v = -log10(c('H'));
    else if (c('OH') > 1e-7) v = 14 + log10(c('OH'));
    else if (c('CO3') > EPS && c('HCO3') > EPS) v = PKA.HCO3 + log10(c('CO3') / c('HCO3'));
    else if (c('CO3') > EPS) v = phBaseFraca(PKA.HCO3, c('CO3'));
    else if (c('HAc') > EPS && c('Ac') > EPS) v = PKA.HAc + log10(c('Ac') / c('HAc'));
    else if (c('HAc') > EPS) v = phFraco(PKA.HAc, c('HAc'));
    else if (c('HCO3') > EPS) v = 8.3;
    else if (c('Ac') > EPS) v = phBaseFraca(PKA.HAc, c('Ac'));
    else if (c('Cu2') > EPS) v = Math.min(7, phFraco(PKA.Cu2, c('Cu2')));
    else if (c('Fe2') > EPS) v = Math.min(7, phFraco(PKA.Fe2, c('Fe2')));
    else v = 7;
    return Math.max(0, Math.min(14, v));
  }

  // cores do extrato de repolho roxo por faixa de pH
  const REPOLHO = [[1, [205, 38, 60]], [3, [222, 80, 145]], [5, [150, 70, 170]], [7, [110, 80, 200]], [8, [60, 100, 210]], [10, [40, 160, 140]], [12, [120, 190, 60]], [14, [235, 205, 60]]];
  function corRepolho(p) {
    if (p <= REPOLHO[0][0]) return REPOLHO[0][1];
    for (let i = 1; i < REPOLHO.length; i++) {
      const [p1, c1] = REPOLHO[i];
      if (p <= p1) { const [p0, c0] = REPOLHO[i - 1]; const t = (p - p0) / (p1 - p0); return c0.map((v, j) => Math.round(v + (c1[j] - v) * t)); }
    }
    return REPOLHO[REPOLHO.length - 1][1];
  }
  const misturar = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  /** Cor do líquido: { rgb: [r,g,b], alfa }. */
  function corLiquido(b) {
    const p = ph(b);
    let cor = [175, 210, 240];
    let alfa = 0.32;
    const cu = conc(b, 'Cu2');
    if (cu > 0) { cor = misturar(cor, [35, 105, 215], Math.min(1, cu / 0.06)); alfa = Math.max(alfa, Math.min(0.78, 0.35 + cu * 6)); }
    const fe = conc(b, 'Fe2');
    if (fe > 0) { cor = misturar(cor, [150, 190, 120], Math.min(0.6, fe / 0.3)); alfa = Math.max(alfa, 0.42); }
    if (b.indicadores.repolho && p != null) { cor = misturar(cor, corRepolho(p), 0.85); alfa = Math.max(alfa, 0.7); }
    if (b.indicadores.fenolftaleina && p != null && p > 8.2) {
      const t = Math.min(1, (p - 8.2) / 1.8);
      cor = misturar(cor, [228, 45, 145], 0.35 + 0.6 * t); alfa = Math.max(alfa, 0.45 + 0.35 * t);
    }
    return { rgb: cor, alfa };
  }

  function precipitados(b) {
    return Object.keys(PRECIPITADOS).filter(k => q(b, k) > 0.005).map(k => ({ id: k, nome: PRECIPITADOS[k].nome, cor: PRECIPITADOS[k].cor, quantidade: q(b, k) }));
  }

  /** O que dá para ver no béquer agora, em frases. */
  function observacoes(b) {
    const ob = [];
    if (b.volume <= 0) return ['O béquer está vazio. Comece com água ou uma solução.'];
    const p = ph(b);
    if (b.taxaGas > 0.05) ob.push(b.gasPendente.H2 > b.gasPendente.CO2 ? 'Bolhas de gás hidrogênio sobem do metal.' : 'Bolhas de gás carbônico: a mistura borbulha.');
    if (b.indicadores.fenolftaleina) ob.push(p > 8.2 ? 'A fenolftaleína deixou o líquido rosa: o meio está básico.' : 'A fenolftaleína continua incolor: o meio não está básico.');
    if (b.indicadores.repolho) ob.push(`O repolho roxo indica ${p < 3 ? 'meio bem ácido (vermelho)' : p < 6 ? 'meio ácido (rosa a roxo)' : p <= 8 ? 'meio perto do neutro (roxo azulado)' : p < 11.5 ? 'meio básico (azul a verde)' : 'meio muito básico (amarelo)'}.`);
    for (const pr of precipitados(b)) ob.push(`Há um sólido de ${pr.nome} no fundo.`);
    if (q(b, 'Mg') > 0) ob.push(q(b, 'H') > EPS || q(b, 'HAc') > EPS ? 'A fita de magnésio está sendo consumida.' : 'A fita de magnésio está no fundo, parada.');
    if (q(b, 'Cu') > 0.05) ob.push('O prego está coberto de cobre avermelhado.');
    if (Math.abs(b.temperatura - 25) >= 0.5) ob.push(`A temperatura está em ${b.temperatura.toFixed(1).replace('.', ',')} °C (a sala está a 25 °C).`);
    if (!ob.length) ob.push('Nada de visível acontecendo agora.');
    return ob;
  }

  const api = { REAGENTES, REACOES, VOLUME_MAX, novoBequer, adicionar, avancar, emAndamento, ph, corLiquido, corRepolho, precipitados, observacoes, quantidade: q, concentracao: conc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.quimicaCore = api; }
})(typeof window !== 'undefined' ? window : globalThis);
