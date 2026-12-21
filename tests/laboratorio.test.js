// Testes do Laboratório: textos e modelos do Museu 3D, contas da bancada de física e reações da de química.
// Rode com: node tests/laboratorio.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const MD = require('../app/js/lab/museu-dados.js');
const MM = require('../app/js/lab/museu-modelos.js');
const F = require('../app/js/lab/fisica-core.js');
const Q = require('../app/js/lab/quimica-core.js');

let ok = 0;
async function teste(nome, fn) { await fn(); ok++; console.log('ok -', nome); }
const catalogo = JSON.parse(fs.readFileSync(path.join(__dirname, '../app/data/catalogo.json'), 'utf8'));
const temas = new Set();
catalogo.materias.forEach(m => m.areas.forEach(a => a.temas.forEach(t => temas.add(t.id))));
const perto = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} longe de ${b}`);

(async () => {
  // ---------------------------------------------------------------- Museu 3D
  await teste('cada objeto do museu tem texto completo, era conhecida, modelo e temas que existem', () => {
    const ids = new Set();
    for (const o of MD.OBJETOS) {
      assert.ok(!ids.has(o.id), 'id repetido: ' + o.id); ids.add(o.id);
      assert.ok(MD.ERAS.some(e => e.id === o.era), 'era desconhecida: ' + o.era);
      assert.ok(MM.MODELOS[o.modelo], 'sem modelo 3D: ' + o.id);
      assert.ok(MD.TIPOS.some(t => t.id === o.tipo), 'tipo desconhecido: ' + o.id);
      const campos = ['nome', 'quando', 'lugar', 'resumo', 'principio', 'curiosidade'];
      if (o.tipo === 'objeto' || o.tipo === 'livro') campos.push('movimento'); if (o.tipo !== 'objeto') campos.push('autor', 'acervo', 'tecnica');
      for (const campo of campos) assert.ok(o[campo] && o[campo].length > 2, `${o.id} sem ${campo}`);
      assert.ok(o.comoFunciona.length >= 3, o.id + ' precisa de passos');
      assert.ok(o.temas.length >= 1, o.id + ' sem temas');
      for (const t of o.temas) assert.ok(temas.has(t), `${o.id} liga a um tema que não existe: ${t}`);
    }
  });

  await teste('obras e documentos com imagem apontam para o arquivo certo do Wikimedia Commons', () => {
    const crypto = require('crypto');
    for (const o of MD.OBJETOS) {
      if (o.tipo === 'arte') assert.ok(o.imagem, o.id + ': obra de arte sem imagem');
      if (o.imagem) {
        const nome = o.imagem.arquivo.replace(/ /g, '_');
        assert.strictEqual(o.imagem.h, crypto.createHash('md5').update(nome, 'utf8').digest('hex').slice(0, 2), o.id + ': hash do endereço');
        assert.ok(o.imagem.licenca, o.id + ': sem licença');
        const img = MD.imagem(o.imagem);
        assert.strictEqual(img.urls.length, 2);
        for (const u of img.urls) assert.ok(u.startsWith(`https://upload.wikimedia.org/wikipedia/commons/thumb/${o.imagem.h[0]}/${o.imagem.h}/`), u);
        assert.ok(img.urls[0].includes('/960px-') && img.urls[1].includes('/500px-'));
        assert.ok(img.pagina.startsWith('https://commons.wikimedia.org/wiki/File:'));
      } else if (o.tipo === 'documento') assert.ok(o.texto && o.texto.length >= 2, o.id + ': documento sem imagem precisa do texto');
      for (const p of o.pontos || []) assert.ok(p.nome && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, o.id + ': ponto fora da imagem');
      for (const l of o.ler || []) assert.ok(l.rotulo && /^https:\/\/(www\.gutenberg\.org|pt\.wikisource\.org)\//.test(l.url), o.id + ': link de leitura');
      if (o.tipo === 'livro') assert.ok(/^#[0-9a-f]{6}$/i.test(o.cor), o.id + ': cor da capa');
    }
    assert.strictEqual(MD.imagem(null), null);
    for (const t of MD.TIPOS) assert.ok(MD.emOrdem(t.id).length >= 7, 'poucos itens em ' + t.id);
  });

  await teste('os objetos ficam em ordem do tempo e as eras seguem a mesma ordem', () => {
    const ordem = MD.emOrdem();
    for (let i = 1; i < ordem.length; i++) assert.ok(ordem[i].ano >= ordem[i - 1].ano);
    const eras = ordem.map(o => MD.ERAS.findIndex(e => e.id === o.era));
    for (let i = 1; i < eras.length; i++) assert.ok(eras[i] >= eras[i - 1], 'objeto fora da era: ' + ordem[i].id);
  });

  await teste('cada modelo 3D monta, anima sem números inválidos e tem as peças dentro dele', async () => {
    const T = await import(pathToFileURL(path.join(__dirname, '../app/vendor/three/three.module.min.js')).href);
    const falso = new Proxy({}, { get(t, k) { if (k === 'measureText') return s => ({ width: String(s).length * 14 }); if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} }); if (k in t) return t[k]; return () => {}; }, set(t, k, v) { t[k] = v; return true; } });
    for (const o of MD.OBJETOS) {
      let trocou = 0;
      const img = MD.imagem(o.imagem);
      const ctx = {
        urls: img ? img.urls : null,
        textura(w, h, desenhar) { assert.ok(w > 0 && h > 0); desenhar(falso, w, h); return new T.Texture(); },
        imagem(urls, ok, falhou) { assert.deepStrictEqual(urls, img.urls); ok(new T.Texture(), 800, 600); falhou(); },
        mudou() { trocou++; },
      };
      const m = MM.MODELOS[o.modelo](T, o, ctx);
      if (img) assert.ok(trocou >= 1, o.id + ': não pediu novo quadro ao trocar a imagem');
      assert.ok(m.grupo instanceof T.Group, o.id);
      assert.ok(m.periodo > 0 && m.camera.raio > 0 && m.camera.alvo.length === 3, o.id + ' sem câmera ou período');
      assert.ok(m.pecas.length >= (o.tipo === 'objeto' || o.tipo === 'livro' ? 2 : 1), o.id + ' precisa nomear peças');
      for (let f = 0; f < 1; f += 0.05) {
        m.animar(f);
        m.grupo.updateMatrixWorld(true);
        m.grupo.traverse(n => {
          for (const v of [n.position, n.scale]) assert.ok([v.x, v.y, v.z].every(Number.isFinite), `${o.id}: número inválido na fase ${f}`);
          assert.ok([n.rotation.x, n.rotation.y, n.rotation.z].every(Number.isFinite), `${o.id}: rotação inválida`);
        });
      }
      for (const p of m.pecas) {
        let n = p.objeto; while (n && n !== m.grupo) n = n.parent;
        assert.ok(n === m.grupo, `${o.id}: a peça "${p.nome}" não está no modelo`);
      }
      const caixa = new T.Box3().setFromObject(m.grupo);
      assert.ok(caixa.getSize(new T.Vector3()).length() < 8, o.id + ' grande demais para o palco');
      // a mesma fase dá a mesma pose (a barra de etapas depende disso)
      m.animar(0.37); const a = []; m.grupo.traverse(n => a.push(n.position.x, n.rotation.z));
      m.animar(0.81); m.animar(0.37); const b = []; m.grupo.traverse(n => b.push(n.position.x, n.rotation.z));
      assert.deepStrictEqual(a, b, o.id + ' não volta à mesma pose');
    }
  });

  await teste('pontos ao longo de uma linha quebrada', async () => {
    const T = await import(pathToFileURL(path.join(__dirname, '../app/vendor/three/three.module.min.js')).href);
    const pts = [new T.Vector3(0, 0, 0), new T.Vector3(1, 0, 0), new T.Vector3(1, 1, 0)];
    assert.deepStrictEqual(MM.aoLongo(pts, 0.25).toArray(), [0.5, 0, 0]);
    assert.deepStrictEqual(MM.aoLongo(pts, 0.75).toArray(), [1, 0.5, 0]);
    assert.deepStrictEqual(MM.aoLongo(pts, 1).toArray(), [1, 1, 0]);
  });

  // ---------------------------------------------------------------- física
  await teste('o pêndulo simulado tem o período da fórmula para ângulo pequeno e conserva a energia', () => {
    const L = 1.2, g = 9.81;
    let est = { theta: 0.05, omega: 0 }, t = 0, cruzou = null, periodo = null;
    const e0 = F.energiasPendulo(est, L, g).total;
    while (t < 10) {
      const antes = est.theta;
      est = F.passoPendulo(est, L, g, 0, 0.001); t += 0.001;
      if (antes < 0 && est.theta >= 0) { if (cruzou != null) periodo = t - cruzou; cruzou = t; }
    }
    perto(periodo, F.periodoPequeno(L, g), 0.003, 'período');
    perto(F.energiasPendulo(est, L, g).total, e0, e0 * 1e-6, 'energia');
    perto(F.periodoPequeno(1, 9.81), 2.006, 0.001, '1 m na Terra');
  });

  await teste('para ângulo grande o período cresce, como diz a correção', () => {
    const L = 1, g = 9.81, th0 = 70 * Math.PI / 180;
    let est = { theta: th0, omega: 0 }, t = 0;
    // tempo até voltar a passar pelo ponto mais baixo pela primeira vez = um quarto do período
    while (est.theta > 0) { est = F.passoPendulo(est, L, g, 0, 0.0005); t += 0.0005; }
    perto(4 * t, F.periodoAmplitude(L, g, th0), 0.01, 'período em 70°');
    assert.ok(F.periodoAmplitude(L, g, th0) > F.periodoPequeno(L, g) * 1.08);
  });

  await teste('com resistência do ar o pêndulo perde energia', () => {
    let est = { theta: 0.5, omega: 0 };
    const e0 = F.energiasPendulo(est, 1, 9.81).total;
    for (let i = 0; i < 5000; i++) est = F.passoPendulo(est, 1, 9.81, 0.18, 0.002);
    assert.ok(F.energiasPendulo(est, 1, 9.81).total < e0 * 0.5);
  });

  await teste('no lançamento, 45° dá o maior alcance saindo do chão, e 30° e 60° caem juntos', () => {
    const g = 9.81, v = 20;
    perto(F.lancamento(v, 45, 0, g).alcance, v * v / g, 1e-9, 'alcance a 45°');
    perto(F.lancamento(v, 30, 0, g).alcance, F.lancamento(v, 60, 0, g).alcance, 1e-9, '30° e 60°');
    for (const a of [20, 40, 50, 70]) assert.ok(F.lancamento(v, a, 0, g).alcance < F.lancamento(v, 45, 0, g).alcance);
    perto(F.lancamento(v, 90 - 1e-9, 0, g).alturaMax, v * v / (2 * g), 1e-6, 'altura máxima na vertical');
    const r = F.lancamento(15, 35, 10, g);
    perto(r.posicao(r.tVoo).y, 0, 1e-9, 'cai no chão no fim do voo');
    perto(F.lancamento(v, 45, 0, 1.62).alcance / F.lancamento(v, 45, 0, 9.81).alcance, 9.81 / 1.62, 1e-9, 'Lua');
  });

  await teste('nas colisões a quantidade de movimento se conserva; a energia, só na elástica', () => {
    for (const e of [0, 0.3, 0.7, 1]) {
      const r = F.colisao(2, 3, 1, -1, e);
      perto(r.momentoDepois, r.momentoAntes, 1e-12, 'momento com e=' + e);
      if (e === 1) perto(r.energiaDepois, r.energiaAntes, 1e-12, 'energia elástica');
      else assert.ok(r.energiaDepois < r.energiaAntes);
      perto(r.v2 - r.v1, e * (3 - -1), 1e-12, 'restituição');
    }
    const troca = F.colisao(1, 4, 1, 0, 1);
    perto(troca.v1, 0, 1e-12, 'massas iguais trocam'); perto(troca.v2, 4, 1e-12, 'massas iguais trocam');
    const gruda = F.colisao(3, 2, 1, -2, 0);
    perto(gruda.v1, gruda.v2, 1e-12, 'grudam');
  });

  await teste('o gás ideal: 0,1 mol a 300 K em 2,5 L dá perto de 1 atm', () => {
    perto(F.pressaoGas(0.1, 300, 2.5), 99.77, 0.05, 'pressão');
    perto(F.pressaoGas(0.1, 300, 1.25), 2 * F.pressaoGas(0.1, 300, 2.5), 1e-9, 'Boyle');
    perto(F.pressaoGas(0.1, 600, 2.5), 2 * F.pressaoGas(0.1, 300, 2.5), 1e-9, 'Gay-Lussac');
  });

  // ---------------------------------------------------------------- química
  await teste('todo reagente tem dose, descrição e espécies conhecidas; toda reação tem equação e temas que existem', () => {
    const especies = new Set(['H', 'OH', 'Cl', 'Na', 'HAc', 'Ac', 'HCO3', 'CO3', 'Cu2', 'SO4', 'Ag', 'NO3', 'Mg', 'Mg2', 'Fe', 'Fe2', 'Cu']);
    for (const r of Q.REAGENTES) {
      assert.ok(r.nome && r.dose && r.descricao && r.rotulo, r.id);
      for (const k of Object.keys(r.especies)) assert.ok(especies.has(k), `${r.id}: espécie ${k}`);
    }
    for (const [id, r] of Object.entries(Q.REACOES)) {
      assert.ok(r.nome && r.equacao.includes('→') && r.explicacao.length > 30, id);
      for (const t of r.temas) assert.ok(temas.has(t), `${id}: tema ${t}`);
    }
  });

  const novo = (...ids) => { const b = Q.novoBequer(); const ev = []; for (const id of ids) { const r = Q.adicionar(b, id); assert.ok(r.ok, `${id}: ${r.motivo}`); ev.push(...r.eventos); } return { b, ev }; };
  const correr = (b, max = 600) => { let t = 0; while (Q.emAndamento(b) && t < max) { Q.avancar(b, 0.2); t += 0.2; } return t; };

  await teste('ácido forte e base forte: pH, neutralização com calor e fenolftaleína', () => {
    const { b, ev } = novo('agua', 'hcl', 'fenolftaleina');
    perto(Q.ph(b), -Math.log10(10 / 60.15), 1e-9, 'pH do HCl diluído');
    assert.strictEqual(ev.length, 0);
    assert.ok(Q.observacoes(b).some(o => o.includes('incolor')));
    const r = Q.adicionar(b, 'naoh');
    assert.deepStrictEqual(r.eventos.map(e => e.id), ['neutralizacao']);
    perto(Q.ph(b), 7, 1e-9, 'neutro');
    // 10 mmol × 55,8 kJ/mol = 558 J em 70,15 mL de água
    perto(b.temperatura, 25 + 558 / (70.15 * 4.18), 1e-6, 'aquecimento');
    Q.adicionar(b, 'naoh');
    assert.ok(Q.ph(b) > 12.5);
    assert.ok(Q.observacoes(b).some(o => o.includes('rosa')));
    const cor = Q.corLiquido(b).rgb;
    assert.ok(cor[0] > 180 && cor[1] < 100, 'rosa');
  });

  await teste('vinagre com bicarbonato solta gás carbônico e esfria', () => {
    const { b, ev } = novo('vinagre', 'vinagre', 'bicarbonato');
    assert.deepStrictEqual(ev.map(e => e.id), ['bicarbonato_vinagre']);
    perto(b.gasLiberado.CO2, 16, 1e-9, 'CO₂ igual ao ácido');
    assert.ok(b.temperatura < 25);
    Q.avancar(b, 0.5);
    assert.ok(b.taxaGas > 0.5, 'borbulha');
    assert.ok(Q.observacoes(b).some(o => o.includes('gás carbônico')));
    correr(b);
    assert.ok(b.gasPendente.CO2 < 0.01, 'o gás acaba de sair');
    perto(Q.ph(b), 8.3, 1e-9, 'sobra bicarbonato');
  });

  await teste('vinagre sozinho é ácido fraco, e com um pouco de base vira tampão', () => {
    const { b } = novo('vinagre', 'agua');
    perto(Q.ph(b), 0.5 * (4.76 - Math.log10(8 / 60)), 1e-9, 'ácido fraco');
    const b2 = Q.novoBequer(); Q.adicionar(b2, 'vinagre'); Q.adicionar(b2, 'vinagre');
    b2.especies.OH = 8; Q.adicionar(b2, 'agua');
    perto(Q.ph(b2), 4.76, 1e-9, 'metade neutralizada: pH = pKa');
  });

  await teste('o repolho roxo fica vermelho no ácido, roxo no neutro e amarelo na base forte', () => {
    const v = Q.corRepolho(1), r = Q.corRepolho(7), a = Q.corRepolho(14);
    assert.ok(v[0] > 180 && v[2] < 100, 'vermelho');
    assert.ok(r[2] > r[0] && r[2] > 150, 'roxo azulado');
    assert.ok(a[0] > 200 && a[1] > 180 && a[2] < 100, 'amarelo');
    const meio = Q.corRepolho(4);
    assert.ok(meio.every(Number.isInteger));
  });

  await teste('magnésio no ácido: some aos poucos, solta hidrogênio e esquenta', () => {
    const { b } = novo('agua', 'hcl', 'magnesio');
    assert.ok(Q.emAndamento(b));
    Q.avancar(b, 1);
    assert.ok(Q.quantidade(b, 'Mg') > 0 && Q.quantidade(b, 'Mg') < 4.1, 'ainda reagindo');
    const t = correr(b);
    assert.ok(t > 3 && t < 60, 'leva alguns segundos: ' + t);
    assert.strictEqual(Q.quantidade(b, 'Mg'), 0);
    perto(b.gasLiberado.H2, 4.1, 1e-6, 'um H₂ por Mg');
    perto(Q.quantidade(b, 'H'), 10 - 8.2, 1e-6, 'gasta dois H⁺ por Mg');
    assert.ok(b.temperatura > 28, 'esquenta: ' + b.temperatura);
  });

  await teste('prego no sulfato de cobre: o cobre se deposita e o azul some', () => {
    const { b } = novo('agua', 'cuso4', 'ferro');
    const azul = Q.corLiquido(b).rgb;
    assert.ok(azul[2] > azul[0] + 80, 'começa azul');
    const t = correr(b, 2000);
    assert.ok(t < 2000, 'termina');
    perto(Q.quantidade(b, 'Cu'), 5, 1e-6, 'todo o cobre no prego');
    assert.strictEqual(Q.quantidade(b, 'Cu2'), 0);
    const depois = Q.corLiquido(b).rgb;
    assert.ok(depois[2] - depois[0] < azul[2] - azul[0], 'menos azul');
    assert.ok(Q.observacoes(b).some(o => o.includes('cobre')));
  });

  await teste('nitrato de prata com sal forma o precipitado branco, e o hidróxido de cobre se dissolve no ácido', () => {
    const { b, ev } = novo('agua', 'sal', 'agno3');
    assert.ok(ev.some(e => e.id === 'cloreto_prata' && e.nova));
    assert.deepStrictEqual(Q.precipitados(b).map(p => p.id), ['AgCl']);
    const { b: b2 } = novo('cuso4', 'naoh');
    assert.deepStrictEqual(Q.precipitados(b2).map(p => p.id), ['CuOH2']);
    const r = Q.adicionar(b2, 'hcl');
    assert.ok(r.eventos.some(e => e.id === 'dissolve_cobre'));
    assert.strictEqual(Q.precipitados(b2).length, 0);
  });

  await teste('o béquer recusa sólido sem líquido e não passa de 250 mL', () => {
    const b = Q.novoBequer();
    assert.strictEqual(Q.adicionar(b, 'bicarbonato').ok, false);
    assert.strictEqual(Q.ph(b), null);
    for (let i = 0; i < 5; i++) assert.ok(Q.adicionar(b, 'agua').ok);
    const r = Q.adicionar(b, 'agua');
    assert.strictEqual(r.ok, false);
    assert.ok(b.volume <= Q.VOLUME_MAX);
  });

  await teste('o pH sempre fica entre 0 e 14 em qualquer mistura de duas doses', () => {
    const ids = Q.REAGENTES.map(r => r.id);
    for (const a of ids) for (const c of ids) {
      const b = Q.novoBequer(); Q.adicionar(b, 'agua'); Q.adicionar(b, a); Q.adicionar(b, c); correr(b, 50);
      const p = Q.ph(b);
      assert.ok(p >= 0 && p <= 14, `${a}+${c}: ${p}`);
      const { rgb, alfa } = Q.corLiquido(b);
      assert.ok(rgb.every(v => v >= 0 && v <= 255) && alfa > 0 && alfa <= 1, `${a}+${c}: cor`);
      for (const v of Object.values(b.especies)) assert.ok(v >= 0, `${a}+${c}: quantidade negativa`);
    }
  });

  console.log(`\n${ok} testes passaram.`);
})().catch(e => { console.error(e); process.exit(1); });
