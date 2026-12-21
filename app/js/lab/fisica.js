// Bancada de física (#/laboratorio/fisica/<experimento>): pêndulo, lançamento oblíquo, colisões e gás ideal.
// As contas ficam em fisica-core.js; aqui ficam a tela, o desenho no canvas e os controles.
(function () {
  const Lab = () => window.Eschool.lab;
  const Fc = () => window.Eschool.fisicaCore;
  const rad = g => g * Math.PI / 180;
  const grau = r => r * 180 / Math.PI;

  const EXPERIMENTOS = [
    {
      id: 'pendulo', nome: 'Pêndulo', icone: '🕰️',
      resumo: 'Uma bolinha presa num fio, balançando. Mude o comprimento, o ângulo e o planeta, ou arraste a bolinha e solte.',
      formula: 'T = 2π √(L / g)',
      observar: [
        'O período quase não muda com o ângulo, se ele for pequeno: é por isso que o pêndulo servia de relógio.',
        'Com o fio quatro vezes maior, o período dobra.',
        'Na Lua, com gravidade menor, o mesmo pêndulo balança bem mais devagar.',
        'A energia passa de potencial (no alto) para cinética (embaixo) e volta. Com o ar, ela vai se perdendo.',
      ],
      temas: ['fisica.mecanica.trabalho_energia_e_potencia', 'fisica.mecanica.gravitacao_universal', 'fisica.ondas_e_optica.ondas_e_som'],
    },
    {
      id: 'lancamento', nome: 'Lançamento oblíquo', icone: '🎯',
      resumo: 'Lance uma bola com a velocidade e o ângulo que quiser e compare as trajetórias. Sem resistência do ar.',
      formula: 'alcance = v₀² · sen(2θ) / g   (saindo do chão)',
      observar: [
        'Saindo do chão, 45° dá o maior alcance; 30° e 60° caem no mesmo lugar.',
        'A seta horizontal não muda de tamanho: sem ar, nada freia a bola para os lados.',
        'A seta vertical diminui na subida, some no alto e cresce na descida: é a gravidade agindo.',
        'Na Lua, a mesma bola vai cerca de seis vezes mais longe.',
      ],
      temas: ['fisica.mecanica.cinematica', 'fisica.mecanica.leis_de_newton'],
    },
    {
      id: 'colisoes', nome: 'Colisões', icone: '🚃',
      resumo: 'Dois carrinhos num trilho sem atrito. Escolha as massas, as velocidades e o quanto eles quicam um no outro.',
      formula: 'm₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′',
      observar: [
        'A quantidade de movimento total é a mesma antes e depois, em qualquer batida.',
        'A energia cinética só se conserva na batida elástica (restituição 1). Nas outras, parte vira calor, som e deformação.',
        'Com massas iguais e batida elástica, os carrinhos trocam de velocidade.',
        'Com restituição 0, eles grudam e seguem juntos.',
      ],
      temas: ['fisica.mecanica.quantidade_de_movimento_e_colisoes', 'fisica.mecanica.trabalho_energia_e_potencia'],
    },
    {
      id: 'gases', nome: 'Gás ideal', icone: '🎈',
      resumo: 'Partículas de gás dentro de um cilindro com êmbolo. A pressão é o efeito das batidas delas nas paredes.',
      formula: 'P · V = n · R · T',
      observar: [
        'Diminua o volume pela metade e a pressão dobra (lei de Boyle).',
        'Dobre a temperatura em kelvin e a pressão dobra: as partículas batem mais rápido e com mais força.',
        'Mais partículas no mesmo espaço, mais batidas, mais pressão.',
        'A pressão medida nas batidas oscila em volta do valor da lei, porque as batidas são aleatórias.',
      ],
      temas: ['fisica.termodinamica.temperatura_e_calor', 'fisica.termodinamica.leis_da_termodinamica'],
    },
  ];

  let simAtual = null;

  function seletorGravidade(id) {
    return `<label class="lab-controle" for="${id}"><span class="lab-controle-rotulo">Onde</span>
      <select id="${id}">${Fc().GRAVIDADES.map(g => `<option value="${g.g}">${g.nome} (g = ${Lab().num(g.g, 2)} m/s²)</option>`).join('')}</select></label>`;
  }

  /** Painel de medidas: monta as linhas uma vez e depois só troca os números. */
  function medidas(dl, linhas) {
    dl.innerHTML = linhas.map(([k, rot]) => `<div><dt>${Lab().esc(rot)}</dt><dd data-k="${k}">–</dd></div>`).join('');
    const campos = {};
    dl.querySelectorAll('dd').forEach(dd => { campos[dd.dataset.k] = dd; });
    let ultimo = 0;
    return (valores, forcar) => {
      const agora = performance.now();
      if (!forcar && agora - ultimo < 150) return;
      ultimo = agora;
      for (const [k, v] of Object.entries(valores)) if (campos[k] && campos[k].textContent !== v) campos[k].textContent = v;
    };
  }

  function botoes(el, lista) {
    el.innerHTML = lista.map(b => `<button type="button" class="${b.primario ? 'primary-btn' : 'secondary-btn'}" data-b="${b.id}">${b.rotulo}</button>`).join('');
    const mapa = {};
    lista.forEach(b => { mapa[b.id] = el.querySelector(`[data-b="${b.id}"]`); mapa[b.id].addEventListener('click', b.acao); });
    return mapa;
  }

  function seta(ctx, x1, y1, x2, y2, cor, largura = 2) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    if (d < 2) return;
    const a = Math.atan2(y2 - y1, x2 - x1), p = Math.min(9, d * 0.4);
    ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineWidth = largura;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * p * 0.6, y2 - Math.sin(a) * p * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - p * Math.cos(a - 0.45), y2 - p * Math.sin(a - 0.45));
    ctx.lineTo(x2 - p * Math.cos(a + 0.45), y2 - p * Math.sin(a + 0.45));
    ctx.closePath(); ctx.fill();
  }
  const fonte = (px, peso = 500) => `${peso} ${px}px ui-sans-serif, -apple-system, "Segoe UI", Roboto, sans-serif`;

  // ------------------------------------------------------------------ pêndulo
  function montarPendulo(u) {
    const F = Fc(), L = Lab();
    const p = { L: 1, g: 9.81, ang0: 20, ar: false };
    let est, t, cruzou, periodo, arrastando = false;
    const pivo = { x: 0, y: 26 };
    let escala = 100;
    function reiniciar() { est = { theta: rad(p.ang0), omega: 0 }; t = 0; cruzou = null; periodo = null; }
    reiniciar();
    const E0 = () => F.energiasPendulo({ theta: rad(p.ang0), omega: 0 }, p.L, p.g).total;
    const posBola = () => ({ x: pivo.x + Math.sin(est.theta) * p.L * escala, y: pivo.y + Math.cos(est.theta) * p.L * escala });

    u.controles.innerHTML = L.deslizante({ id: 'pd-l', rotulo: 'Comprimento do fio', min: 0.2, max: 3, passo: 0.05, valor: p.L, unidade: 'm', casas: 2 })
      + L.deslizante({ id: 'pd-a', rotulo: 'Ângulo inicial', min: 5, max: 80, passo: 1, valor: p.ang0, unidade: '°', casas: 0 })
      + seletorGravidade('pd-g')
      + `<label class="tiny-toggle lab-opcao"><input type="checkbox" id="pd-ar" /><span>Com resistência do ar</span></label>`;
    const atualizar = medidas(u.medidas, [['tm', 'Período medido'], ['tp', 'Período pela fórmula'], ['ta', 'Corrigido para o ângulo'], ['v', 'Velocidade agora'], ['t', 'Tempo']]);

    const sim = L.simulacao(u.canvas, {
      aoRedimensionar(w, h) { pivo.x = w / 2; escala = (h - 70) / 3.15; },
      passo(dt) {
        const n = Math.ceil(dt / 0.002), hh = dt / n, b = p.ar ? 0.18 : 0;
        for (let i = 0; i < n; i++) {
          const antes = est.theta;
          est = F.passoPendulo(est, p.L, p.g, b, hh);
          t += hh;
          if (antes < 0 && est.theta >= 0) {
            const tc = t - hh * est.theta / (est.theta - antes);
            if (cruzou != null) periodo = tc - cruzou;
            cruzou = tc;
          }
        }
      },
      desenhar(ctx, w, h, c) {
        ctx.clearRect(0, 0, w, h);
        // teto
        ctx.strokeStyle = c.bordaForte; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(pivo.x - 70, pivo.y); ctx.lineTo(pivo.x + 70, pivo.y); ctx.stroke();
        ctx.lineWidth = 1;
        for (let x = -66; x <= 66; x += 10) { ctx.beginPath(); ctx.moveTo(pivo.x + x, pivo.y); ctx.lineTo(pivo.x + x + 7, pivo.y - 7); ctx.stroke(); }
        // referência vertical e arco da amplitude
        const r = p.L * escala;
        ctx.setLineDash([4, 5]); ctx.strokeStyle = c.borda;
        ctx.beginPath(); ctx.moveTo(pivo.x, pivo.y); ctx.lineTo(pivo.x, pivo.y + r + 18); ctx.stroke();
        ctx.beginPath(); ctx.arc(pivo.x, pivo.y, r, Math.PI / 2 - rad(p.ang0), Math.PI / 2 + rad(p.ang0)); ctx.stroke();
        ctx.setLineDash([]);
        const b = posBola();
        ctx.strokeStyle = c.texto2; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(pivo.x, pivo.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.fillStyle = c.acento;
        ctx.beginPath(); ctx.arc(b.x, b.y, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c.texto; ctx.font = fonte(12);
        ctx.fillText(`${L.num(grau(est.theta), 0)}°`, pivo.x + 8, pivo.y + 34);
        // barras de energia
        const en = F.energiasPendulo(est, p.L, p.g), e0 = E0() || 1;
        const bx = 16, by = h - 18, alt = Math.min(110, h * 0.32);
        [['Cinética', en.cinetica, c.acento], ['Potencial', en.potencial, c.ambar]].forEach(([nome, v, cor], i) => {
          const x = bx + i * 70;
          ctx.fillStyle = c.fundo2; ctx.fillRect(x, by - alt, 26, alt);
          ctx.fillStyle = cor; const hv = Math.max(0, Math.min(1, v / e0)) * alt; ctx.fillRect(x, by - hv, 26, hv);
          ctx.fillStyle = c.texto2; ctx.font = fonte(11); ctx.fillText(nome, x - 4, by + 13);
        });
        ctx.fillStyle = c.texto2; ctx.font = fonte(11); ctx.fillText('Energia', bx, by - alt - 8);
        atualizar({
          tm: periodo ? `${L.num(periodo, 2)} s` : 'solte e espere uma volta',
          tp: `${L.num(F.periodoPequeno(p.L, p.g), 2)} s`,
          ta: `${L.num(F.periodoAmplitude(p.L, p.g, rad(p.ang0)), 2)} s`,
          v: `${L.num(Math.abs(est.omega) * p.L, 2)} m/s`,
          t: `${L.num(t, 1)} s`,
        });
      },
    });

    const bt = botoes(u.botoes, [
      { id: 'tocar', rotulo: '▶ Soltar', primario: true, acao: () => alternar() },
      { id: 'reiniciar', rotulo: '↺ Voltar ao início', acao: () => { sim.pausar(); reiniciar(); rotulo(); sim.pintar(); } },
    ]);
    const rotulo = () => { bt.tocar.textContent = sim.rodando ? '⏸ Pausar' : '▶ Soltar'; };
    function alternar() { if (sim.rodando) sim.pausar(); else sim.tocar(); rotulo(); }

    L.ligarDeslizantes(u.controles, (id, v) => {
      if (id === 'pd-l') p.L = v; else if (id === 'pd-a') p.ang0 = v;
      sim.pausar(); reiniciar(); rotulo(); sim.pintar();
    });
    u.controles.querySelector('#pd-g').addEventListener('change', e => { p.g = Number(e.target.value); reiniciar(); sim.pausar(); rotulo(); sim.pintar(); });
    u.controles.querySelector('#pd-ar').addEventListener('change', e => { p.ar = e.target.checked; });

    // arrastar a bolinha para escolher o ângulo e soltar
    const ponto = e => { const r = u.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    u.canvas.addEventListener('pointerdown', e => {
      const q = ponto(e), b = posBola();
      if (Math.hypot(q.x - b.x, q.y - b.y) > 34) return;
      arrastando = true; u.canvas.setPointerCapture(e.pointerId); sim.pausar(); rotulo();
    });
    u.canvas.addEventListener('pointermove', e => {
      if (!arrastando) return;
      const q = ponto(e);
      est = { theta: Math.max(-rad(80), Math.min(rad(80), Math.atan2(q.x - pivo.x, Math.max(1, q.y - pivo.y)))), omega: 0 };
      sim.pintar();
    });
    u.canvas.addEventListener('pointerup', () => {
      if (!arrastando) return;
      arrastando = false;
      p.ang0 = Math.max(5, Math.min(80, Math.round(Math.abs(grau(est.theta)))));
      const lado = est.theta < 0 ? -1 : 1;
      const inp = u.controles.querySelector('#pd-a'); inp.value = p.ang0; inp.dispatchEvent(new Event('input'));
      est = { theta: lado * rad(p.ang0), omega: 0 };
      sim.tocar(); rotulo();
    });
    u.canvas.setAttribute('aria-label', 'Pêndulo. Arraste a bolinha para escolher o ângulo e solte para começar, ou use os controles ao lado.');
    return sim;
  }

  // ------------------------------------------------------------------ lançamento oblíquo
  function montarLancamento(u) {
    const F = Fc(), L = Lab();
    const p = { v0: 20, ang: 45, h0: 0, g: 9.81, previsao: true };
    let trajetorias = [], voo = null;
    const CORES = ['acento', 'ambar', 'ok', 'violeta', 'erro'];

    u.controles.innerHTML = L.deslizante({ id: 'ln-v', rotulo: 'Velocidade inicial', min: 5, max: 40, passo: 1, valor: p.v0, unidade: 'm/s', casas: 0 })
      + L.deslizante({ id: 'ln-a', rotulo: 'Ângulo', min: 5, max: 85, passo: 1, valor: p.ang, unidade: '°', casas: 0 })
      + L.deslizante({ id: 'ln-h', rotulo: 'Altura de saída', min: 0, max: 20, passo: 1, valor: p.h0, unidade: 'm', casas: 0 })
      + seletorGravidade('ln-g')
      + `<label class="tiny-toggle lab-opcao"><input type="checkbox" id="ln-prev" checked /><span>Mostrar a trajetória prevista</span></label>`;
    const atualizar = medidas(u.medidas, [['al', 'Alcance'], ['hm', 'Altura máxima'], ['tv', 'Tempo de voo'], ['vx', 'Velocidade horizontal'], ['vy', 'Velocidade vertical agora']]);
    const atual = () => F.lancamento(p.v0, p.ang, p.h0, p.g);

    function escala(w, h) {
      const todos = trajetorias.map(t => t.res).concat([atual()]);
      const xmax = Math.max(10, ...todos.map(r => r.alcance));
      const ymax = Math.max(5, ...todos.map(r => r.alturaMax));
      return Math.min((w - 70) / xmax, (h - 60) / ymax);
    }
    function curva(ctx, res, s, o) {
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) { const q = res.posicao(res.tVoo * i / 80); const x = o.x + q.x * s, y = o.y - q.y * s; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    function passoRegua(max) { for (const d of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) if (max / d <= 8) return d; return 2000; }

    const sim = L.simulacao(u.canvas, {
      passo(dt) {
        if (!voo) return false;
        voo.t += dt;
        if (voo.t >= voo.res.tVoo) { terminar(); return false; }
      },
      desenhar(ctx, w, h, c) {
        ctx.clearRect(0, 0, w, h);
        const s = escala(w, h), o = { x: 44, y: h - 30 };
        // chão e régua
        ctx.strokeStyle = c.bordaForte; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(10, o.y); ctx.lineTo(w - 8, o.y); ctx.stroke();
        const passoM = passoRegua((w - o.x) / s);
        ctx.fillStyle = c.texto2; ctx.font = fonte(10, 400); ctx.lineWidth = 1;
        for (let m = 0; o.x + m * s < w - 10; m += passoM) {
          const x = o.x + m * s;
          ctx.beginPath(); ctx.moveTo(x, o.y); ctx.lineTo(x, o.y + 5); ctx.stroke();
          ctx.fillText(`${m} m`, x - 8, o.y + 17);
        }
        // plataforma e canhão
        if (p.h0 > 0) { ctx.fillStyle = c.fundo2; ctx.fillRect(o.x - 18, o.y - p.h0 * s, 18, p.h0 * s); ctx.strokeStyle = c.borda; ctx.strokeRect(o.x - 18, o.y - p.h0 * s, 18, p.h0 * s); }
        ctx.save(); ctx.translate(o.x, o.y - p.h0 * s); ctx.rotate(-rad(p.ang));
        ctx.fillStyle = c.texto2; ctx.fillRect(-6, -5, 28, 10); ctx.restore();
        // trajetórias anteriores
        trajetorias.forEach(t => {
          ctx.strokeStyle = c[t.cor]; ctx.lineWidth = 2; curva(ctx, t.res, s, o);
          ctx.fillStyle = c[t.cor]; ctx.font = fonte(11);
          const xf = o.x + t.res.alcance * s;
          ctx.beginPath(); ctx.arc(xf, o.y, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillText(`${t.ang}° · ${L.num(t.res.alcance, 1)} m`, Math.min(w - 90, xf - 30), o.y - 8 - (t.n % 3) * 13);
        });
        if (p.previsao && !voo) { ctx.setLineDash([5, 5]); ctx.strokeStyle = c.texto2; ctx.lineWidth = 1.2; curva(ctx, atual(), s, o); ctx.setLineDash([]); }
        if (voo) {
          const r = voo.res, q = r.posicao(voo.t), x = o.x + q.x * s, y = o.y - q.y * s;
          ctx.strokeStyle = c[voo.cor]; ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i <= 60; i++) { const k = r.posicao(voo.t * i / 60); const px = o.x + k.x * s, py = o.y - k.y * s; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
          ctx.stroke();
          const vy = r.vy - p.g * voo.t, k = 2.2;
          seta(ctx, x, y, x + r.vx * k, y, c.acento);
          seta(ctx, x, y, x, y - vy * k, c.ambar);
          ctx.fillStyle = c.texto; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
        }
        const r = voo ? voo.res : atual();
        atualizar({
          al: `${L.num(r.alcance, 1)} m`, hm: `${L.num(r.alturaMax, 1)} m`, tv: `${L.num(r.tVoo, 2)} s`,
          vx: `${L.num(r.vx, 1)} m/s`, vy: voo ? `${L.num(r.vy - p.g * voo.t, 1)} m/s` : 'durante o voo',
        }, !voo);
      },
    });

    let contagem = 0;
    function terminar() {
      trajetorias.push({ res: voo.res, ang: p.ang, cor: voo.cor, n: contagem++ });
      if (trajetorias.length > 5) trajetorias.shift();
      voo = null; sim.pintar();
    }
    botoes(u.botoes, [
      { id: 'lancar', rotulo: '🚀 Lançar', primario: true, acao: () => {
        voo = { res: atual(), t: 0, cor: CORES[contagem % CORES.length] };
        if (L.reduzirMovimento()) terminar(); else sim.tocar();
      } },
      { id: 'limpar', rotulo: '🧹 Limpar', acao: () => { trajetorias = []; voo = null; sim.pausar(); sim.pintar(); } },
    ]);
    L.ligarDeslizantes(u.controles, (id, v) => {
      if (id === 'ln-v') p.v0 = v; else if (id === 'ln-a') p.ang = v; else if (id === 'ln-h') p.h0 = v;
      if (!voo) sim.pintar();
    });
    u.controles.querySelector('#ln-g').addEventListener('change', e => { p.g = Number(e.target.value); if (!voo) sim.pintar(); });
    u.controles.querySelector('#ln-prev').addEventListener('change', e => { p.previsao = e.target.checked; sim.pintar(); });
    u.canvas.setAttribute('aria-label', 'Lançamento oblíquo. Escolha velocidade, ângulo e altura ao lado e toque em Lançar. As últimas cinco trajetórias ficam desenhadas para comparar.');
    return sim;
  }

  // ------------------------------------------------------------------ colisões
  function montarColisoes(u) {
    const F = Fc(), L = Lab();
    const p = { m1: 2, v1: 3, m2: 1, v2: -1, e: 1 };
    const PISTA = 10;
    let x1, x2, u1, u2, bateu, t, fim;
    const larg = m => 0.55 + 0.25 * Math.cbrt(m);
    function reiniciar() { x1 = 2; x2 = 7.5; u1 = p.v1; u2 = p.v2; bateu = false; t = 0; fim = false; }
    reiniciar();
    const vaoBater = () => p.v1 > p.v2;
    const resultado = () => F.colisao(p.m1, p.v1, p.m2, p.v2, p.e);

    u.controles.innerHTML = L.deslizante({ id: 'cl-m1', rotulo: 'Massa do carrinho A', min: 0.5, max: 5, passo: 0.5, valor: p.m1, unidade: 'kg', casas: 1 })
      + L.deslizante({ id: 'cl-v1', rotulo: 'Velocidade de A', min: -5, max: 5, passo: 0.5, valor: p.v1, unidade: 'm/s', casas: 1 })
      + L.deslizante({ id: 'cl-m2', rotulo: 'Massa do carrinho B', min: 0.5, max: 5, passo: 0.5, valor: p.m2, unidade: 'kg', casas: 1 })
      + L.deslizante({ id: 'cl-v2', rotulo: 'Velocidade de B', min: -5, max: 5, passo: 0.5, valor: p.v2, unidade: 'm/s', casas: 1 })
      + L.deslizante({ id: 'cl-e', rotulo: 'Restituição (0 gruda, 1 quica)', min: 0, max: 1, passo: 0.05, valor: p.e, casas: 2 });
    const atualizar = medidas(u.medidas, [['pa', 'Quantidade de movimento antes'], ['pd', 'Quantidade de movimento depois'], ['ea', 'Energia cinética antes'], ['ed', 'Energia cinética depois'], ['va', 'Velocidades depois (A e B)']]);

    function passo(dt) {
      t += dt;
      x1 += u1 * dt; x2 += u2 * dt;
      const contato = (x2 - larg(p.m2) / 2) - (x1 + larg(p.m1) / 2);
      if (!bateu && contato <= 0 && u1 > u2) {
        const r = F.colisao(p.m1, u1, p.m2, u2, p.e);
        u1 = r.v1; u2 = r.v2; bateu = true;
        x1 += contato / 2; x2 -= contato / 2;
      }
      const fora = x => x < -1.5 || x > PISTA + 1.5;
      if (t > 9 || (fora(x1) && fora(x2)) || (bateu && t > 6)) { fim = true; return false; }
    }

    const sim = L.simulacao(u.canvas, {
      passo,
      desenhar(ctx, w, h, c) {
        ctx.clearRect(0, 0, w, h);
        const s = (w - 40) / PISTA, ox = 20, chao = h * 0.55;
        ctx.strokeStyle = c.bordaForte; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(8, chao); ctx.lineTo(w - 8, chao); ctx.stroke();
        ctx.fillStyle = c.texto2; ctx.font = fonte(10, 400);
        for (let m = 0; m <= PISTA; m += 1) { const x = ox + m * s; ctx.fillRect(x, chao + 2, 1, 5); if (m % 2 === 0) ctx.fillText(`${m} m`, x - 8, chao + 18); }
        const carro = (x, m, v, cor, nome) => {
          const lw = larg(m) * s, lh = 22 + 9 * Math.cbrt(m), cx = ox + x * s;
          ctx.fillStyle = cor;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - lw / 2, chao - lh - 8, lw, lh, 6) : ctx.rect(cx - lw / 2, chao - lh - 8, lw, lh); ctx.fill();
          ctx.fillStyle = c.texto;
          for (const dx of [-lw / 3, lw / 3]) { ctx.beginPath(); ctx.arc(cx + dx, chao - 5, 5, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = c.escuro ? '#10131c' : '#ffffff'; ctx.font = fonte(12, 600);
          const txt = `${nome} · ${L.num(m, 1)} kg`; ctx.fillText(txt, cx - ctx.measureText(txt).width / 2, chao - lh / 2 - 4);
          if (Math.abs(v) > 0.01) seta(ctx, cx, chao - lh - 22, cx + v * s * 0.35, chao - lh - 22, c.texto2);
          ctx.fillStyle = c.texto2; ctx.font = fonte(11);
          const tv = `${L.num(v, 1)} m/s`; ctx.fillText(tv, cx - ctx.measureText(tv).width / 2, chao - lh - 32);
        };
        carro(x1, p.m1, u1, c.acento, 'A');
        carro(x2, p.m2, u2, c.ambar, 'B');
        // barras: quantidade de movimento e energia, antes e depois
        const r = resultado(), by = h - 14, alt = h * 0.26;
        const grupos = [['Quantidade de movimento', r.momentoAntes, r.momentoDepois, c.acento], ['Energia cinética', r.energiaAntes, r.energiaDepois, c.ambar]];
        grupos.forEach(([nome, a, d, cor], i) => {
          const x0 = 20 + i * (w / 2), max = Math.max(Math.abs(a), Math.abs(d), 1e-6);
          ctx.fillStyle = c.texto2; ctx.font = fonte(11); ctx.fillText(nome, x0, by - alt - 6);
          [['antes', a], ['depois', vaoBater() ? d : a]].forEach(([rot, v], j) => {
            const bx = x0 + j * 56, hv = Math.abs(v) / max * (alt - 14);
            ctx.fillStyle = c.fundo2; ctx.fillRect(bx, by - alt + 8, 34, alt - 14);
            ctx.fillStyle = cor; ctx.globalAlpha = j ? 0.65 : 1; ctx.fillRect(bx, by - 6 - hv, 34, hv); ctx.globalAlpha = 1;
            ctx.fillStyle = c.texto2; ctx.font = fonte(10, 400); ctx.fillText(rot, bx, by + 6);
          });
        });
        if (!vaoBater()) { ctx.fillStyle = c.erro; ctx.font = fonte(12, 600); ctx.fillText('Assim eles não se encontram: A precisa ir mais rápido para a direita que B.', 14, 20); }
        else if (fim && bateu) { ctx.fillStyle = c.texto2; ctx.font = fonte(12); ctx.fillText('Fim da batida. Mude os valores ou toque em Colidir de novo.', 14, 20); }
        const un = 'kg·m/s';
        atualizar({
          pa: `${L.num(r.momentoAntes, 2)} ${un}`,
          pd: vaoBater() ? `${L.num(r.momentoDepois, 2)} ${un}` : 'não batem',
          ea: `${L.num(r.energiaAntes, 2)} J`,
          ed: vaoBater() ? `${L.num(r.energiaDepois, 2)} J (${r.energiaAntes > 0 ? L.num(100 * (1 - r.energiaDepois / r.energiaAntes), 0) : '0'}% virou calor e som)` : 'não batem',
          va: vaoBater() ? `${L.num(r.v1, 2)} e ${L.num(r.v2, 2)} m/s` : '–',
        }, true);
      },
    });
    botoes(u.botoes, [
      { id: 'ir', rotulo: '💥 Colidir', primario: true, acao: () => {
        reiniciar();
        if (L.reduzirMovimento()) { for (let i = 0; i < 2000 && !fim; i++) passo(0.01); sim.pintar(); }
        else sim.tocar();
      } },
      { id: 'reiniciar', rotulo: '↺ Voltar ao início', acao: () => { sim.pausar(); reiniciar(); sim.pintar(); } },
    ]);
    L.ligarDeslizantes(u.controles, (id, v) => {
      const k = { 'cl-m1': 'm1', 'cl-v1': 'v1', 'cl-m2': 'm2', 'cl-v2': 'v2', 'cl-e': 'e' }[id];
      p[k] = v; sim.pausar(); reiniciar(); sim.pintar();
    });
    u.canvas.setAttribute('aria-label', 'Colisões. Dois carrinhos num trilho; escolha massas, velocidades e restituição ao lado e toque em Colidir. Os números de antes e depois aparecem na lista de medidas.');
    return sim;
  }

  // ------------------------------------------------------------------ gás ideal
  function montarGases(u) {
    const F = Fc(), L = Lab();
    const p = { N: 100, T: 300, V: 2.5 };
    const caixa = { x: 20, y: 20, largMax: 300, alt: 200 };
    let parts = [], tempo = 0, pMedia = null, wAntes = 0, hAntes = 0;
    const sigma = T => 5.2 * Math.sqrt(T);
    const largura = () => caixa.largMax * p.V / 5;
    function sortear(T) {
      // velocidade em cada eixo segue uma normal (distribuição de Maxwell em 2D)
      const g = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
      return { vx: g() * sigma(T), vy: g() * sigma(T) };
    }
    function nova() { return { x: caixa.x + 4 + Math.random() * (largura() - 8), y: caixa.y + 4 + Math.random() * (caixa.alt - 8), ...sortear(p.T) }; }
    function ajustarQuantidade() { while (parts.length < p.N) parts.push(nova()); if (parts.length > p.N) parts.length = p.N; }

    u.controles.innerHTML = L.deslizante({ id: 'gs-n', rotulo: 'Partículas (cada uma vale 1 milimol)', min: 20, max: 200, passo: 10, valor: p.N, casas: 0 })
      + L.deslizante({ id: 'gs-t', rotulo: 'Temperatura', min: 100, max: 600, passo: 10, valor: p.T, unidade: 'K', casas: 0 })
      + L.deslizante({ id: 'gs-v', rotulo: 'Volume', min: 1, max: 5, passo: 0.1, valor: p.V, unidade: 'L', casas: 1 });
    const atualizar = medidas(u.medidas, [['pl', 'Pressão pela lei (PV = nRT)'], ['pm', 'Pressão medida nas batidas'], ['atm', 'Em atmosferas'], ['n', 'Quantidade de gás'], ['tc', 'Temperatura em °C']]);

    let sim = null;
    sim = L.simulacao(u.canvas, {
      aoRedimensionar(w, h) {
        caixa.largMax = Math.max(120, w - 90); caixa.alt = Math.max(100, h - 70);
        if (wAntes && hAntes) parts.forEach(q => { q.x = caixa.x + (q.x - caixa.x) * caixa.largMax / wAntes; q.y = caixa.y + (q.y - caixa.y) * caixa.alt / hAntes; });
        wAntes = caixa.largMax; hAntes = caixa.alt;
        ajustarQuantidade();
      },
      passo(dt) {
        const x0 = caixa.x, x1 = caixa.x + largura(), y0 = caixa.y, y1 = caixa.y + caixa.alt;
        let imp = 0;
        for (const q of parts) {
          q.x += q.vx * dt; q.y += q.vy * dt;
          if (q.x < x0) { q.x = 2 * x0 - q.x; q.vx = -q.vx; imp += 2 * Math.abs(q.vx); }
          if (q.x > x1) { q.x = 2 * x1 - q.x; q.vx = -q.vx; imp += 2 * Math.abs(q.vx); }
          if (q.y < y0) { q.y = 2 * y0 - q.y; q.vy = -q.vy; imp += 2 * Math.abs(q.vy); }
          if (q.y > y1) { q.y = 2 * y1 - q.y; q.vy = -q.vy; imp += 2 * Math.abs(q.vy); }
        }
        const perimetro = 2 * (largura() + caixa.alt);
        const pInst = imp / (perimetro * dt);
        const a = Math.min(1, dt / 2);
        pMedia = pMedia == null ? pInst : pMedia * (1 - a) + pInst * a;
        tempo += dt;
      },
      desenhar(ctx, w, h, c) {
        ctx.clearRect(0, 0, w, h);
        const lg = largura(), x1 = caixa.x + lg;
        ctx.fillStyle = c.fundo2; ctx.fillRect(caixa.x, caixa.y, lg, caixa.alt);
        ctx.strokeStyle = c.bordaForte; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x1 + 30, caixa.y - 2); ctx.lineTo(caixa.x - 2, caixa.y - 2); ctx.lineTo(caixa.x - 2, caixa.y + caixa.alt + 2); ctx.lineTo(x1 + 30, caixa.y + caixa.alt + 2); ctx.stroke();
        // êmbolo
        ctx.fillStyle = c.texto2; ctx.fillRect(x1, caixa.y, 8, caixa.alt);
        ctx.fillRect(x1 + 8, caixa.y + caixa.alt / 2 - 4, Math.max(10, w - x1 - 14), 8);
        // partículas, da mais lenta (azul) à mais rápida (vermelha)
        const s0 = sigma(p.T);
        for (const q of parts) {
          const v = Math.hypot(q.vx, q.vy) / (s0 * 2.2);
          const k = Math.max(0, Math.min(1, v));
          ctx.fillStyle = `rgb(${Math.round(60 + 190 * k)}, ${Math.round(120 - 40 * k)}, ${Math.round(220 - 170 * k)})`;
          ctx.beginPath(); ctx.arc(q.x, q.y, 3.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = c.texto2; ctx.font = fonte(11);
        ctx.fillText('êmbolo', Math.min(w - 50, x1 + 12), caixa.y + caixa.alt / 2 - 10);
        ctx.fillText(`${p.N} partículas · ${p.T} K · ${L.num(p.V, 1)} L`, caixa.x, h - 18);
        const pLei = F.pressaoGas(p.N / 1000, p.T, p.V);
        const pPrevSim = parts.length * s0 * s0 / (lg * caixa.alt);
        const pMed = pMedia != null && tempo > 0.6 ? pLei * pMedia / pPrevSim : null;
        atualizar({
          pl: `${L.num(pLei, 1)} kPa`,
          pm: pMed != null ? `${L.num(pMed, 1)} kPa` : (sim && sim.rodando ? 'medindo…' : 'toque em Animar'),
          atm: `${L.num(pLei / 101.325, 2)} atm`,
          n: `${L.num(p.N / 1000, 3)} mol`,
          tc: `${L.num(p.T - 273.15, 0)} °C`,
        });
      },
    });
    function zerarMedida() { pMedia = null; tempo = 0; }
    const bt = botoes(u.botoes, [{ id: 'tocar', rotulo: '▶ Animar', primario: true, acao: () => { if (sim.rodando) sim.pausar(); else sim.tocar(); rotulo(); } }]);
    const rotulo = () => { bt.tocar.textContent = sim.rodando ? '⏸ Pausar' : '▶ Animar'; };
    L.ligarDeslizantes(u.controles, (id, v) => {
      if (id === 'gs-n') { p.N = v; ajustarQuantidade(); }
      else if (id === 'gs-t') { const f = Math.sqrt(v / p.T); parts.forEach(q => { q.vx *= f; q.vy *= f; }); p.T = v; }
      else if (id === 'gs-v') { p.V = v; const x1 = caixa.x + largura(); parts.forEach(q => { if (q.x > x1 - 2) { q.x = caixa.x + 2 + Math.random() * (largura() - 4); } }); }
      zerarMedida(); sim.pintar();
    });
    u.canvas.setAttribute('aria-label', 'Gás ideal. Partículas num cilindro com êmbolo; mude partículas, temperatura e volume ao lado. A pressão pela lei e a medida nas batidas aparecem na lista de medidas.');
    // a temperatura fica fixa: o cilindro troca calor com o ambiente (transformação isotérmica)
    if (!L.reduzirMovimento()) sim.tocar();
    rotulo();
    return sim;
  }

  const MONTAR = { pendulo: montarPendulo, lancamento: montarLancamento, colisoes: montarColisoes, gases: montarGases };

  function render(view, id) {
    const L = Lab();
    const exp = EXPERIMENTOS.find(e => e.id === id) || EXPERIMENTOS[0];
    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/laboratorio">← Voltar ao laboratório</a>
        <h1>⚛️ Bancada de física</h1>
        <p class="page-subtitle">Mexa nos valores e veja a física acontecer. As medidas e a fórmula ficam ao lado para comparar.</p>
      </div>
      <nav class="lab-abas" aria-label="Experimentos de física">
        ${EXPERIMENTOS.map(e => `<a class="chip${e.id === exp.id ? ' chip-active' : ''}" href="#/laboratorio/fisica/${e.id}"${e.id === exp.id ? ' aria-current="page"' : ''}>${e.icone} ${L.esc(e.nome)}</a>`).join('')}
      </nav>
      <div class="lab-bancada">
        <div class="lab-palco">
          <canvas class="lab-canvas" role="img"></canvas>
          <div class="lab-botoes"></div>
        </div>
        <aside class="lab-painel">
          <h2>${exp.icone} ${L.esc(exp.nome)}</h2>
          <p>${L.esc(exp.resumo)}</p>
          <div class="lab-controles"></div>
          <dl class="lab-medidas"></dl>
          <p class="lab-formula">${L.esc(exp.formula)}</p>
          <h3>O que observar</h3>
          <ul class="lab-observar">${exp.observar.map(o => `<li>${L.esc(o)}</li>`).join('')}</ul>
          <h3>Para estudar</h3>
          <div class="lab-temas">${L.chipsTemas(exp.temas)}</div>
        </aside>
      </div>
    `;
    if (simAtual) simAtual.parar();
    simAtual = MONTAR[exp.id]({
      canvas: view.querySelector('.lab-canvas'),
      controles: view.querySelector('.lab-controles'),
      medidas: view.querySelector('.lab-medidas'),
      botoes: view.querySelector('.lab-botoes'),
    });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.labFisica = { EXPERIMENTOS, render };
})();
