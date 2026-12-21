// Bancada de química (#/laboratorio/quimica): prateleira de reagentes, béquer desenhado no canvas
// (cor, bolhas, sólidos, termômetro), pH ao vivo e o diário com as reações que aconteceram.
// As regras das reações ficam em quimica-core.js.
(function () {
  const Lab = () => window.Eschool.lab;
  const Q = () => window.Eschool.quimicaCore;

  const IDEIAS = [
    { titulo: 'Ácido, base e indicador', passos: ['agua', 'fenolftaleina', 'naoh', 'hcl'], texto: 'A soda deixa a fenolftaleína rosa. Ponha ácido clorídrico e a cor some quando a base acaba. Repare na temperatura subindo.' },
    { titulo: 'Vulcão de bicarbonato', passos: ['vinagre', 'vinagre', 'bicarbonato'], texto: 'Vinagre e bicarbonato soltam gás carbônico. A mistura borbulha e esfria um pouco.' },
    { titulo: 'Arco-íris do repolho roxo', passos: ['agua', 'repolho', 'vinagre'], texto: 'O repolho muda de cor com o pH. Depois do vinagre, tente soda aos poucos e veja o roxo virar azul, verde e amarelo.' },
    { titulo: 'Prego que ganha cobre', passos: ['agua', 'cuso4', 'ferro'], texto: 'O ferro toma o lugar do cobre na solução: o prego fica avermelhado e o azul vai sumindo. Use o tempo ×5.' },
    { titulo: 'Teste do cloreto', passos: ['agua', 'sal', 'agno3'], texto: 'O nitrato de prata forma um pó branco com o cloreto do sal. É assim que se descobre se há sal numa água.' },
    { titulo: 'Magnésio no ácido', passos: ['agua', 'hcl', 'magnesio'], texto: 'O magnésio some soltando hidrogênio, e a água esquenta bastante.' },
  ];

  let simAtual = null;

  // número pseudoaleatório fixo para cada índice (os grãos de sólido não pulam de lugar a cada quadro)
  const fixo = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function render(view) {
    const L = Lab(), QC = Q();
    if (simAtual) { simAtual.parar(); simAtual = null; }
    view.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/laboratorio">← Voltar ao laboratório</a>
        <h1>🧪 Bancada de química</h1>
        <p class="page-subtitle">Ponha reagentes no béquer e veja o que acontece: bolhas, mudança de cor, sólidos se formando, pH e temperatura. Cada reação aparece com a equação e a explicação.</p>
      </div>
      <div class="quimica">
        <section class="quimica-prateleira" aria-labelledby="q-prateleira">
          <h2 id="q-prateleira">Reagentes</h2>
          <div class="quimica-reagentes">
            ${QC.REAGENTES.map(r => `
              <button type="button" class="quimica-reagente" draggable="true" data-r="${r.id}" title="${L.esc(r.descricao)}">
                <i class="quimica-frasco quimica-frasco-${r.tipo}" style="--cor:${r.cor}" aria-hidden="true"></i>
                <span class="quimica-reagente-nome">${L.esc(r.nome)}</span>
                <small>${L.esc(r.rotulo)} · ${L.esc(r.dose)}</small>
              </button>`).join('')}
          </div>
          <p class="settings-hint">Toque para pôr uma dose no béquer, ou arraste até ele. Passe o mouse para saber o que é cada um.</p>
        </section>
        <section class="quimica-bancada" aria-labelledby="q-bequer">
          <h2 id="q-bequer" class="sr-only">Béquer</h2>
          <div class="quimica-palco"><canvas class="lab-canvas quimica-canvas" role="img" aria-label="Béquer. O que está acontecendo é descrito na lista O que você vê."></canvas></div>
          <div class="quimica-ph" aria-hidden="true"><span>pH</span><div class="quimica-ph-barra"><i></i></div><b>–</b></div>
          <dl class="lab-medidas"></dl>
          <div class="lab-botoes">
            <button type="button" class="secondary-btn" data-b="esvaziar">🧽 Esvaziar</button>
            <button type="button" class="secondary-btn" data-b="tempo" aria-pressed="false">⏩ Tempo ×5</button>
          </div>
          <p class="quimica-aviso hidden" role="status"></p>
          <h3>O que você vê</h3>
          <ul class="quimica-obs" aria-live="polite"></ul>
        </section>
        <aside class="quimica-diario">
          <h2>Reações</h2>
          <div class="quimica-reacoes"><p class="empty-state">As reações que acontecerem aparecem aqui, com a equação e a explicação.</p></div>
          <h3>Ideias para testar</h3>
          <div class="quimica-ideias">
            ${IDEIAS.map((d, i) => `<button type="button" class="quimica-ideia" data-i="${i}"><strong>${L.esc(d.titulo)}</strong><span>${L.esc(d.texto)}</span></button>`).join('')}
          </div>
          <p class="lab-aviso-seguranca">⚠️ É uma simulação. Ácido clorídrico, soda cáustica e nitrato de prata ferem a pele e os olhos: na vida real, só com professor, luvas e óculos de proteção.</p>
        </aside>
      </div>
    `;

    const canvas = view.querySelector('.quimica-canvas');
    const palco = view.querySelector('.quimica-palco');
    const aviso = view.querySelector('.quimica-aviso');
    const listaObs = view.querySelector('.quimica-obs');
    const diario = view.querySelector('.quimica-reacoes');
    const marcaPh = view.querySelector('.quimica-ph-barra i');
    const valorPh = view.querySelector('.quimica-ph b');
    const btnTempo = view.querySelector('[data-b="tempo"]');
    const reduzir = L.reduzirMovimento();
    let b = QC.novoBequer();
    let bolhas = [], acumulado = 0, velocidade = 1, montando = null, avisoTimer = null;
    const inicial = { Mg: 0, Fe: 0 };
    const geo = { x0: 0, base: 0, bw: 0, bh: 0 };

    const atualizarMedidas = (function () {
      const dl = view.querySelector('.lab-medidas');
      dl.innerHTML = [['v', 'Volume'], ['t', 'Temperatura'], ['g', 'Gás que saiu']].map(([k, r]) => `<div><dt>${r}</dt><dd data-k="${k}">–</dd></div>`).join('');
      const dd = k => dl.querySelector(`[data-k="${k}"]`);
      let ultimo = 0, obsAntes = '';
      return forcar => {
        const agora = performance.now();
        if (!forcar && agora - ultimo < 250) return;
        ultimo = agora;
        const p = QC.ph(b);
        dd('v').textContent = `${L.num(b.volume, 0)} mL de ${QC.VOLUME_MAX}`;
        dd('t').textContent = `${L.num(b.temperatura, 1)} °C`;
        const ml = mmol => L.num(mmol * 24.5, 0); // volume molar de um gás a 25 °C: 24,5 L/mol
        const gases = [];
        if (b.gasLiberado.CO2 > 0.01) gases.push(`CO₂ ${ml(b.gasLiberado.CO2)} mL`);
        if (b.gasLiberado.H2 > 0.01) gases.push(`H₂ ${ml(b.gasLiberado.H2)} mL`);
        dd('g').textContent = gases.join(' · ') || 'nenhum';
        valorPh.textContent = p == null ? '–' : L.num(p, 1);
        marcaPh.style.left = p == null ? '50%' : `${(p / 14) * 100}%`;
        marcaPh.style.visibility = p == null ? 'hidden' : 'visible';
        const obs = QC.observacoes(b);
        const txt = obs.join('|');
        if (txt !== obsAntes) { obsAntes = txt; listaObs.innerHTML = obs.map(o => `<li>${L.esc(o)}</li>`).join(''); }
      };
    })();

    function registrar(eventos) {
      for (const e of eventos) {
        if (!e.nova) continue;
        const r = QC.REACOES[e.id];
        const vazio = diario.querySelector('.empty-state');
        if (vazio) vazio.remove();
        const card = document.createElement('article');
        card.className = 'quimica-reacao';
        card.innerHTML = `<h4>${L.esc(r.nome)}</h4><p class="quimica-equacao">${L.esc(r.equacao)}</p><p>${L.esc(r.explicacao)}</p><div class="lab-temas">${L.chipsTemas(r.temas)}</div>`;
        diario.prepend(card);
      }
    }
    function avisar(txt) {
      aviso.textContent = txt; aviso.classList.remove('hidden');
      clearTimeout(avisoTimer); avisoTimer = setTimeout(() => aviso.classList.add('hidden'), 4500);
    }

    function adicionar(id) {
      const res = QC.adicionar(b, id);
      if (!res.ok) { avisar(res.motivo); return false; }
      if (id === 'magnesio') inicial.Mg += 4.1;
      if (id === 'ferro') inicial.Fe += 35.8;
      registrar(res.eventos);
      atualizarMedidas(true);
      sim.tocar();
      return true;
    }

    const sim = L.simulacao(canvas, {
      passo(dt) {
        registrar(QC.avancar(b, dt * velocidade));
        // bolhas: nascem conforme o gás que está saindo e sobem até a superfície
        const topo = geo.base - nivel();
        if (!reduzir && b.volume > 0) {
          acumulado += Math.min(70, b.taxaGas * 10) * dt;
          while (acumulado >= 1) {
            acumulado -= 1;
            const doMetal = b.gasPendente.H2 > b.gasPendente.CO2 && QC.quantidade(b, 'Mg') + QC.quantidade(b, 'Fe') > 0;
            const x = doMetal ? geo.x0 + geo.bw * (0.3 + Math.random() * 0.4) : geo.x0 + 8 + Math.random() * (geo.bw - 16);
            bolhas.push({ x, y: geo.base - 6 - Math.random() * 6, r: 1.5 + Math.random() * 3, v: 40 + Math.random() * 55, f: Math.random() * 6 });
          }
        }
        bolhas = bolhas.filter(q => { q.y -= q.v * dt; q.x += Math.sin(q.y / 9 + q.f) * 0.3; return q.y > topo + q.r; });
        atualizarMedidas();
        if (!QC.emAndamento(b) && !bolhas.length && Math.abs(b.temperatura - 25) < 0.05) { atualizarMedidas(true); return false; }
      },
      desenhar(ctx, w, h, c) { desenharBequer(ctx, w, h, c); },
      aoRedimensionar(w, h) {
        geo.bw = Math.min(w * 0.52, 230); geo.bh = Math.min(h - 56, 290);
        geo.x0 = w / 2 - geo.bw / 2 - 20; geo.base = h - 24;
      },
    });
    simAtual = sim;
    function nivel() { return (b.volume / QC.VOLUME_MAX) * (geo.bh - 18); }

    function desenharBequer(ctx, w, h, c) {
      ctx.clearRect(0, 0, w, h);
      const { x0, base, bw, bh } = geo, topo = base - bh, liq = nivel();
      // líquido
      if (b.volume > 0) {
        const { rgb, alfa } = QC.corLiquido(b);
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alfa})`;
        ctx.fillRect(x0 + 2, base - liq, bw - 4, liq - 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${c.escuro ? 0.12 : 0.35})`;
        ctx.fillRect(x0 + 2, base - liq, bw - 4, 2);
        // turvação dos sólidos em suspensão
        const prec = QC.precipitados(b);
        const totalPrec = prec.reduce((s, p) => s + p.quantidade, 0);
        if (totalPrec > 0) {
          const pc = prec[0].cor;
          ctx.fillStyle = `rgba(${pc[0]}, ${pc[1]}, ${pc[2]}, ${Math.min(0.32, 0.06 + totalPrec * 0.04)})`;
          ctx.fillRect(x0 + 2, base - liq, bw - 4, liq - 2);
        }
        // grãos no fundo
        let i = 0;
        for (const p of prec) {
          const n = Math.min(220, Math.round(p.quantidade * 30));
          ctx.fillStyle = `rgb(${p.cor[0]}, ${p.cor[1]}, ${p.cor[2]})`;
          for (let k = 0; k < n; k++, i++) {
            const gx = x0 + 6 + fixo(i) * (bw - 12), gy = base - 4 - fixo(i + 999) * Math.min(liq - 6, 4 + n * 0.06);
            ctx.beginPath(); ctx.arc(gx, gy, 1.3 + fixo(i + 77) * 1.1, 0, Math.PI * 2); ctx.fill();
          }
        }
        // espuma quando o gás sai rápido
        if (b.taxaGas > 1.5) {
          const ae = Math.min(22, b.taxaGas * 2.2);
          ctx.fillStyle = `rgba(250, 250, 245, ${c.escuro ? 0.5 : 0.92})`;
          ctx.strokeStyle = c.borda; ctx.lineWidth = 1;
          for (let k = 0; k < 26; k++) { ctx.beginPath(); ctx.arc(x0 + 6 + (k / 25) * (bw - 12), base - liq - ae * 0.3 + fixo(k) * 4, ae * (0.35 + fixo(k + 40) * 0.3), 0, Math.PI * 2); ctx.fill(); if (!c.escuro) ctx.stroke(); }
        }
      }
      // metais no fundo
      const mg = QC.quantidade(b, 'Mg');
      if (mg > 0) {
        const comp = Math.max(4, (mg / Math.max(4.1, inicial.Mg)) * bw * 0.55);
        ctx.fillStyle = '#c9ccd1'; ctx.fillRect(x0 + bw * 0.22, base - 8, comp, 4);
        ctx.strokeStyle = '#8d9096'; ctx.lineWidth = 1; ctx.strokeRect(x0 + bw * 0.22, base - 8, comp, 4);
      }
      const fe = QC.quantidade(b, 'Fe');
      if (fe > 0) {
        const xa = x0 + bw * 0.18, ya = base - 6, xb = x0 + bw * 0.7, yb = base - Math.min(liq, bh) * 0.85 - 10;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#7d838c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke();
        const cu = QC.quantidade(b, 'Cu');
        if (cu > 0) { ctx.globalAlpha = Math.min(1, cu / 3); ctx.strokeStyle = '#b5653a'; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xa + (xb - xa) * Math.min(1, liq / Math.max(1, ya - yb)), ya + (yb - ya) * Math.min(1, liq / Math.max(1, ya - yb))); ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.strokeStyle = '#6b7079'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(xb, yb); ctx.lineTo(xb + 2, yb - 1); ctx.stroke();
        ctx.lineCap = 'butt';
      }
      // bolhas (paradas, quando o aparelho pede menos movimento)
      ctx.strokeStyle = c.escuro ? 'rgba(255,255,255,0.6)' : 'rgba(55,75,110,0.55)'; ctx.lineWidth = 1.2;
      const desenhar = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); };
      if (reduzir) {
        if (b.taxaGas > 0.05) for (let k = 0; k < Math.min(40, b.taxaGas * 6); k++) desenhar(x0 + 8 + fixo(k) * (bw - 16), base - 8 - fixo(k + 300) * (liq - 14), 1.5 + fixo(k + 600) * 2.5);
      } else bolhas.forEach(q => desenhar(q.x, q.y, q.r));
      // vidro do béquer e marcas de volume
      ctx.strokeStyle = c.bordaForte; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x0 - 8, topo - 4); ctx.lineTo(x0, topo + 6); ctx.lineTo(x0, base - 8);
      ctx.quadraticCurveTo(x0, base, x0 + 8, base); ctx.lineTo(x0 + bw - 8, base); ctx.quadraticCurveTo(x0 + bw, base, x0 + bw, base - 8);
      ctx.lineTo(x0 + bw, topo); ctx.stroke();
      ctx.fillStyle = c.texto2; ctx.strokeStyle = c.texto2; ctx.lineWidth = 1; ctx.font = '400 10px ui-sans-serif, system-ui, sans-serif';
      for (let ml = 50; ml <= QC.VOLUME_MAX; ml += 50) {
        const y = base - (ml / QC.VOLUME_MAX) * (bh - 18);
        ctx.beginPath(); ctx.moveTo(x0 + bw - 16, y); ctx.lineTo(x0 + bw - 3, y); ctx.stroke();
        ctx.fillText(String(ml), x0 + bw - 40, y + 3);
      }
      ctx.fillText('mL', x0 + bw - 22, topo + 14);
      // termômetro (0 a 60 °C)
      const tx = x0 + bw + 34, tTopo = topo + 10, tBase = base - 16, frac = Math.max(0, Math.min(1, b.temperatura / 60));
      ctx.strokeStyle = c.bordaForte; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx - 5, tTopo, 10, tBase - tTopo, 5) : ctx.rect(tx - 5, tTopo, 10, tBase - tTopo); ctx.stroke();
      ctx.fillStyle = c.erro;
      ctx.fillRect(tx - 2.5, tBase - frac * (tBase - tTopo), 5, frac * (tBase - tTopo));
      ctx.beginPath(); ctx.arc(tx, tBase + 5, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.texto2;
      for (const g of [0, 20, 40, 60]) { const y = tBase - (g / 60) * (tBase - tTopo); ctx.fillText(`${g}°`, tx + 9, y + 3); }
      if (b.volume <= 0) {
        ctx.fillStyle = c.texto2; ctx.font = '500 13px ui-sans-serif, system-ui, sans-serif';
        const msg = 'Toque num reagente para começar';
        ctx.fillText(msg, x0 + bw / 2 - ctx.measureText(msg).width / 2, base - bh / 2);
      }
    }

    // prateleira: toque ou arraste
    view.querySelectorAll('.quimica-reagente').forEach(el => {
      el.addEventListener('click', () => { if (!montando) adicionar(el.dataset.r); });
      el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', el.dataset.r); e.dataTransfer.effectAllowed = 'copy'; });
    });
    palco.addEventListener('dragover', e => { e.preventDefault(); palco.classList.add('soltando'); });
    palco.addEventListener('dragleave', () => palco.classList.remove('soltando'));
    palco.addEventListener('drop', e => { e.preventDefault(); palco.classList.remove('soltando'); const id = e.dataTransfer.getData('text/plain'); if (id && !montando) adicionar(id); });

    function esvaziar() {
      clearTimeout(montando); montando = null;
      b = QC.novoBequer(); bolhas = []; acumulado = 0; inicial.Mg = 0; inicial.Fe = 0;
      diario.innerHTML = '<p class="empty-state">As reações que acontecerem aparecem aqui, com a equação e a explicação.</p>';
      atualizarMedidas(true); sim.pintar();
    }
    view.querySelector('[data-b="esvaziar"]').addEventListener('click', esvaziar);
    btnTempo.addEventListener('click', () => {
      velocidade = velocidade === 1 ? 5 : 1;
      btnTempo.setAttribute('aria-pressed', String(velocidade === 5));
      btnTempo.classList.toggle('chip-active', velocidade === 5);
    });
    view.querySelectorAll('.quimica-ideia').forEach(el => el.addEventListener('click', () => {
      const ideia = IDEIAS[Number(el.dataset.i)];
      esvaziar();
      const fila = ideia.passos.slice();
      const proximo = () => {
        if (!document.body.contains(canvas)) return;
        const id = fila.shift();
        if (!id) { montando = null; return; }
        adicionar(id);
        montando = setTimeout(proximo, reduzir ? 0 : 650);
      };
      montando = setTimeout(proximo, 0);
    }));

    atualizarMedidas(true);
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.labQuimica = { IDEIAS, render, get sim() { return simAtual; } };
})();
