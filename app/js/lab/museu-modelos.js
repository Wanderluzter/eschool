// Museu 3D: os modelos de cada peça, montados em código com formas simples do Three.js (sem arquivos
// de modelo de terceiros; as obras e documentos usam a imagem de domínio público como textura).
// Cada função recebe o módulo THREE (e, nas obras, documentos e livros, a ficha e o ctx do palco) e devolve:
//   grupo   o objeto 3D pronto para pôr na cena
//   animar  função (fase de 0 a 1) que posiciona as peças naquele instante do movimento;
//           o mesmo valor de fase dá sempre a mesma pose, por isso o controle deslizante funciona
//   pecas   pontos com nome, para as etiquetas das peças
//   camera  distância e ponto central sugeridos
//   periodo segundos de um ciclo completo da animação
(function (root) {
  const COR = {
    madeira: 0x9a6b43, madeiraEscura: 0x6b4a2e, madeiraClara: 0xc49a6c,
    pedra: 0x8f8a7e, ferro: 0x5f6672, latao: 0xc9a24a, cobre: 0xc2703d, zinco: 0xa9b0b7,
    agua: 0x4f8fd6, papel: 0xf3ecd8, tinta: 0x24262b, vermelho: 0xc0392b, branco: 0xf2f2ee,
    vidro: 0xbfe3ff, luz: 0xf2b90f, vapor: 0xdfe6ee, fogo: 0xff7a1a, papelao: 0xc8b08a, chao: 0xb9ad95,
  };

  function kit(T) {
    const mat = (cor, o = {}) => new T.MeshStandardMaterial({
      color: cor,
      roughness: o.rough != null ? o.rough : 0.72,
      metalness: o.metal || 0,
      flatShading: !!o.flat,
      transparent: o.opacity != null,
      opacity: o.opacity != null ? o.opacity : 1,
      depthWrite: o.opacity == null,
      emissive: o.emissive != null ? o.emissive : 0x000000,
      emissiveIntensity: o.emissiveIntensity != null ? o.emissiveIntensity : 1,
      side: o.dupla ? T.DoubleSide : T.FrontSide,
    });
    const malha = (geo, m, x = 0, y = 0, z = 0) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); return me; };
    const ponto = (pai, x, y, z) => { const o = new T.Object3D(); o.position.set(x, y, z); pai.add(o); return o; };
    // cilindro deitado ao longo do eixo x
    const cilX = (r1, r2, comp, seg = 20, aberto = false) => new T.CylinderGeometry(r1, r2, comp, seg, 1, aberto).rotateZ(Math.PI / 2);
    // cilindro deitado ao longo do eixo z
    const cilZ = (r1, r2, comp, seg = 20) => new T.CylinderGeometry(r1, r2, comp, seg).rotateX(Math.PI / 2);
    return { mat, malha, ponto, cilX, cilZ };
  }

  const suave = t => t * t * (3 - 2 * t);
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const DOIS_PI = Math.PI * 2;

  // ponto ao longo de uma linha quebrada, pela fração do comprimento total
  function aoLongo(pts, frac) {
    const comp = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) { const d = pts[i].distanceTo(pts[i - 1]); comp.push(d); total += d; }
    let alvo = limitar(frac, 0, 1) * total;
    for (let i = 0; i < comp.length; i++) {
      if (alvo <= comp[i] || i === comp.length - 1) return pts[i].clone().lerp(pts[i + 1], comp[i] ? alvo / comp[i] : 0);
      alvo -= comp[i];
    }
    return pts[pts.length - 1].clone();
  }

  /** Escreve um texto em várias linhas num canvas 2D, quebrando nas palavras. */
  function quebrar(c, texto, x, y, largura, altura, alinhamento) {
    if (alinhamento) c.textAlign = alinhamento;
    const linhas = [];
    let atual = '';
    for (const p of String(texto).split(' ')) {
      const teste = atual ? atual + ' ' + p : p;
      if (c.measureText(teste).width > largura && atual) { linhas.push(atual); atual = p; } else atual = teste;
    }
    if (atual) linhas.push(atual);
    const y0 = y - ((linhas.length - 1) * altura) / 2;
    linhas.forEach((l, i) => c.fillText(l, x, y0 + i * altura));
  }

  const MODELOS = {
    biface(T) {
      const { mat, malha, ponto, cilX } = kit(T);
      const g = new T.Group();
      const tronco = malha(cilX(0.28, 0.3, 1.8, 22), mat(COR.madeira), 0, 0.28, 0);
      g.add(tronco);
      const entalhe = malha(new T.BoxGeometry(0.05, 0.04, 0.5), mat(COR.madeiraEscura), 0, 0.555, 0);
      g.add(entalhe);

      // pedra: esfera achatada em gota, com a ponta (gume) para baixo e facetas de lascamento
      const geo = new T.SphereGeometry(0.5, 14, 10);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const ny = y / 0.5;
        const largura = 0.34 + 0.36 * (ny + 1) / 2;
        const ruido = 1 + 0.08 * ((Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1) - 0.5);
        p.setXYZ(i, p.getX(i) * largura * ruido, y, p.getZ(i) * 0.3 * largura * ruido);
      }
      geo.computeVertexNormals();
      const pedra = malha(geo, mat(COR.pedra, { flat: true, rough: 0.95 }), 0, -0.55, 0);
      const braco = new T.Group();
      braco.position.set(0, 1.61, 0);
      braco.add(pedra);
      g.add(braco);

      const seta = new T.ArrowHelper(new T.Vector3(0, -1, 0), new T.Vector3(0.0, 1.25, 0.32), 0.6, 0xd9480f, 0.16, 0.1);
      g.add(seta);

      const lascas = [];
      for (let i = 0; i < 7; i++) {
        const l = malha(new T.BoxGeometry(0.05, 0.02, 0.04), mat(COR.madeiraClara), 0, 0.58, 0);
        l.userData.v = new T.Vector3(Math.cos(i * 0.9) * 0.9, 1.2 + (i % 3) * 0.35, Math.sin(i * 1.7) * 0.6);
        g.add(l); lascas.push(l);
      }

      return {
        grupo: g, periodo: 2.6,
        camera: { raio: 3.3, alvo: [0, 0.85, 0] },
        pecas: [
          { nome: 'Gume: a força se concentra aqui', objeto: ponto(pedra, 0, -0.46, 0) },
          { nome: 'Faces lascadas', objeto: ponto(pedra, 0.16, 0.12, 0.05) },
          { nome: 'Madeira', objeto: ponto(g, -0.65, 0.58, 0) },
        ],
        animar(f) {
          let ang;
          if (f < 0.45) ang = 1.1 * suave(f / 0.45);
          else if (f < 0.55) { const t = (f - 0.45) / 0.1; ang = 1.1 * (1 - t * t); }
          else ang = 0.04 * Math.sin((f - 0.55) * 40) * (1 - (f - 0.55) / 0.45);
          braco.rotation.z = ang;
          const depois = f >= 0.55;
          seta.visible = f > 0.5 && f < 0.78;
          entalhe.visible = depois;
          const t = depois ? (f - 0.55) / 0.4 : 0;
          lascas.forEach(l => {
            l.visible = depois && t < 1;
            const v = l.userData.v;
            l.position.set(v.x * t * 0.5, 0.58 + v.y * t * 0.5 - 1.6 * t * t, v.z * t * 0.5);
            l.rotation.set(t * 8, t * 5, 0);
          });
        },
      };
    },

    roda(T) {
      const { mat, malha, ponto, cilZ } = kit(T);
      const g = new T.Group();
      g.add(malha(new T.BoxGeometry(4.2, 0.04, 1.5), mat(COR.chao, { rough: 1 }), 0, -0.02, 0));
      for (let i = -8; i <= 8; i++) g.add(malha(new T.BoxGeometry(0.03, 0.005, 1.5), mat(COR.madeiraEscura), i * 0.25, 0.002, 0));

      const carroca = new T.Group();
      g.add(carroca);
      carroca.add(malha(new T.BoxGeometry(1.4, 0.1, 0.86), mat(COR.madeira), 0, 0.66, 0));
      for (const z of [-0.42, 0.42]) carroca.add(malha(new T.BoxGeometry(1.4, 0.26, 0.05), mat(COR.madeiraEscura), 0, 0.84, z));
      const puxador = malha(new T.BoxGeometry(0.9, 0.06, 0.06), mat(COR.madeiraEscura), 1.1, 0.6, 0);
      carroca.add(puxador);
      carroca.add(malha(new T.BoxGeometry(0.16, 0.24, 0.2), mat(COR.madeiraEscura), 0, 0.52, 0)); // apoio do eixo
      const eixo = malha(cilZ(0.05, 0.05, 1.24, 12), mat(COR.madeiraEscura), 0, 0.4, 0);
      carroca.add(eixo);

      const rodas = [];
      for (const z of [-0.54, 0.54]) {
        const r = new T.Group();
        r.position.set(0, 0.4, z);
        r.add(malha(cilZ(0.4, 0.4, 0.08, 32), mat(COR.madeira)));
        for (const y of [-0.13, 0.13]) r.add(malha(new T.BoxGeometry(0.8, 0.014, 0.09), mat(COR.madeiraEscura), 0, y, 0));
        r.add(malha(cilZ(0.09, 0.09, 0.14, 16), mat(COR.madeiraEscura)));
        carroca.add(r); rodas.push(r);
      }
      return {
        grupo: g, periodo: 6,
        camera: { raio: 3.8, alvo: [0, 0.45, 0] },
        pecas: [
          { nome: 'Roda maciça de tábuas', objeto: ponto(rodas[1], 0.25, 0.25, 0.05) },
          { nome: 'Eixo', objeto: ponto(carroca, 0, 0.4, 0.3) },
          { nome: 'Ponto de contato: parado no instante', objeto: ponto(carroca, 0, 0.0, 0.54) },
        ],
        animar(f) {
          const x = 1.0 * Math.sin(DOIS_PI * f);
          carroca.position.x = x;
          rodas.forEach(r => { r.rotation.z = -x / 0.4; });
        },
      };
    },

    parafusoArquimedes(T) {
      const { mat, malha, ponto, cilX } = kit(T);
      const g = new T.Group();
      const L = 2.6, ro = 0.32, ri = 0.07, passo = 0.42;
      const inclinacao = 0.55;
      g.add(malha(new T.BoxGeometry(4.2, 0.04, 1.6), mat(COR.chao, { rough: 1 }), 0, -0.27, 0));

      const eixoG = new T.Group();
      eixoG.position.set(-0.2, 0.55, 0);
      eixoG.rotation.z = inclinacao;
      g.add(eixoG);

      const rotor = new T.Group();
      eixoG.add(rotor);
      // hélice: faixa entre o raio interno e o externo, subindo ao longo do eixo x
      const voltas = L / passo;
      const S = Math.ceil(voltas * 48);
      const pos = [];
      const idx = [];
      for (let s = 0; s <= S; s++) {
        const th = (s / S) * voltas * DOIS_PI;
        const x = (th / DOIS_PI) * passo - L / 2;
        for (const r of [ri, ro]) pos.push(x, r * Math.cos(th), r * Math.sin(th));
        if (s < S) { const a = 2 * s; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geoH = new T.BufferGeometry();
      geoH.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geoH.setIndex(idx);
      geoH.computeVertexNormals();
      const helice = new T.Mesh(geoH, mat(COR.madeira, { dupla: true }));
      rotor.add(helice);
      rotor.add(malha(cilX(ri, ri, L + 0.35, 14), mat(COR.madeiraEscura)));
      // manivela no topo, gira junto com o rotor
      const manivela = new T.Group();
      manivela.position.x = L / 2 + 0.22;
      manivela.add(malha(new T.BoxGeometry(0.05, 0.42, 0.06), mat(COR.madeiraEscura), 0, 0.18, 0));
      manivela.add(malha(cilX(0.035, 0.035, 0.22, 10), mat(COR.madeiraEscura), 0.1, 0.36, 0));
      rotor.add(manivela);

      eixoG.add(malha(cilX(ro + 0.03, ro + 0.03, L, 32, true), mat(COR.madeiraClara, { opacity: 0.22, dupla: true })));

      const bolsoes = [];
      for (let i = 0; i < Math.ceil(voltas) + 1; i++) {
        const b = malha(new T.SphereGeometry(0.12, 14, 10), mat(COR.agua, { opacity: 0.88, rough: 0.2 }));
        b.scale.set(1.5, 0.7, 1.4);
        eixoG.add(b); bolsoes.push(b);
      }

      // reservatório embaixo e calha em cima
      g.add(malha(new T.BoxGeometry(1.1, 0.3, 1.1), mat(COR.agua, { opacity: 0.55, rough: 0.2 }), -1.35, -0.1, 0));
      const cos = Math.cos(inclinacao), sin = Math.sin(inclinacao);
      const topo = new T.Vector3(-0.2 + (L / 2) * cos, 0.55 + (L / 2) * sin, 0);
      g.add(malha(new T.BoxGeometry(0.7, 0.16, 0.5), mat(COR.madeiraEscura), topo.x + 0.35, topo.y - 0.32, 0.0));
      const aguaCalha = malha(new T.BoxGeometry(0.62, 0.05, 0.42), mat(COR.agua, { opacity: 0.8 }), topo.x + 0.35, topo.y - 0.25, 0);
      g.add(aguaCalha);
      const queda = malha(new T.CylinderGeometry(0.05, 0.04, 0.22, 10), mat(COR.agua, { opacity: 0.7 }), topo.x + 0.1, topo.y - 0.14, 0);
      g.add(queda);
      // apoios
      for (const t of [-0.6, 0.35]) {
        const x = -0.2 + t * cos, y = 0.55 + t * sin;
        const alt = y - ro + 0.27;
        g.add(malha(new T.BoxGeometry(0.1, alt, 0.1), mat(COR.madeiraEscura), x, -0.27 + alt / 2, 0.36));
        g.add(malha(new T.BoxGeometry(0.1, alt, 0.1), mat(COR.madeiraEscura), x, -0.27 + alt / 2, -0.36));
      }

      return {
        grupo: g, periodo: 4,
        camera: { raio: 4.2, alvo: [0, 0.5, 0] },
        pecas: [
          { nome: 'Hélice', objeto: ponto(eixoG, -0.3, ro, 0.0) },
          { nome: 'Bolsão de água subindo', objeto: ponto(eixoG, 0.2, -0.25, 0.15) },
          { nome: 'Manivela', objeto: ponto(eixoG, L / 2 + 0.3, 0.3, 0) },
          { nome: 'Calha (água no alto)', objeto: ponto(g, topo.x + 0.5, topo.y - 0.2, 0.2) },
          { nome: 'Água embaixo', objeto: ponto(g, -1.6, 0.05, 0.4) },
        ],
        animar(f) {
          rotor.rotation.x = -DOIS_PI * f;
          bolsoes.forEach((b, i) => {
            const x = -L / 2 + passo * (i + f) + passo / 2;
            b.visible = x < L / 2 - 0.05;
            b.position.set(x, -(ro + ri) / 2 - 0.02, 0);
          });
          queda.scale.y = 0.8 + 0.25 * Math.sin(DOIS_PI * f * 2);
        },
      };
    },

    bussola(T) {
      const { mat, malha, ponto } = kit(T);
      const g = new T.Group();
      const caixa = new T.Group();
      g.add(caixa);
      caixa.add(malha(new T.BoxGeometry(1.4, 0.24, 1.4), mat(COR.madeiraEscura), 0, 0.12, 0));
      caixa.add(malha(new T.CylinderGeometry(0.58, 0.58, 0.02, 48), mat(COR.papel), 0, 0.25, 0));
      caixa.add(malha(new T.TorusGeometry(0.6, 0.03, 10, 48).rotateX(Math.PI / 2), mat(COR.latao, { metal: 0.6, rough: 0.35 }), 0, 0.27, 0));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * DOIS_PI;
        const cardinal = i % 4 === 0;
        const comp = cardinal ? 0.14 : 0.07;
        const m = malha(new T.BoxGeometry(0.02, 0.006, comp), mat(i === 0 ? COR.vermelho : COR.tinta), Math.sin(a) * (0.52 - comp / 2), 0.264, -Math.cos(a) * (0.52 - comp / 2));
        m.rotation.y = -a;
        caixa.add(m);
      }
      const marcaN = malha(new T.ConeGeometry(0.05, 0.1, 3).rotateX(-Math.PI / 2), mat(COR.vermelho), 0, 0.27, -0.4);
      caixa.add(marcaN);

      const agulha = new T.Group();
      agulha.position.y = 0.31;
      caixa.add(agulha);
      agulha.add(malha(new T.ConeGeometry(0.055, 0.46, 4).rotateX(-Math.PI / 2), mat(COR.vermelho, { metal: 0.3 }), 0, 0, -0.23));
      agulha.add(malha(new T.ConeGeometry(0.055, 0.46, 4).rotateX(Math.PI / 2), mat(COR.branco, { metal: 0.3 }), 0, 0, 0.23));
      caixa.add(malha(new T.CylinderGeometry(0.03, 0.03, 0.1, 12), mat(COR.latao, { metal: 0.6, rough: 0.35 }), 0, 0.3, 0));

      const campo = new T.ArrowHelper(new T.Vector3(0, 0, -1), new T.Vector3(-1.05, 0.02, 0.9), 1.8, 0xc0392b, 0.18, 0.1);
      g.add(campo);

      return {
        grupo: g, periodo: 6,
        camera: { raio: 3.0, alvo: [0, 0.2, 0], altura: 0.9 },
        pecas: [
          { nome: 'Ponta norte da agulha', objeto: ponto(agulha, 0, 0.03, -0.42) },
          { nome: 'Pino (gira quase sem atrito)', objeto: ponto(caixa, 0.06, 0.35, 0.06) },
          { nome: 'Rosa dos ventos (gira com o barco)', objeto: ponto(caixa, 0.45, 0.27, 0.3) },
          { nome: 'Campo magnético da Terra, para o norte', objeto: ponto(g, -1.05, 0.05, 0.0) },
        ],
        animar(f) {
          caixa.rotation.y = 0.9 * Math.sin(DOIS_PI * f);
          agulha.rotation.y = -caixa.rotation.y + 0.16 * Math.cos(DOIS_PI * f + 0.6);
        },
      };
    },

    prensa(T) {
      const { mat, malha, ponto, cilX } = kit(T);
      const g = new T.Group();
      g.add(malha(new T.BoxGeometry(1.8, 0.5, 1.0), mat(COR.madeiraEscura), 0, 0.25, 0));
      for (const x of [-0.75, 0.75]) g.add(malha(new T.BoxGeometry(0.16, 2.4, 0.18), mat(COR.madeira), x, 1.2, 0));
      g.add(malha(new T.BoxGeometry(1.7, 0.2, 0.3), mat(COR.madeira), 0, 2.3, 0));
      const porca = malha(new T.BoxGeometry(1.7, 0.18, 0.3), mat(COR.madeira), 0, 1.9, 0);
      g.add(porca);

      g.add(malha(new T.BoxGeometry(0.92, 0.06, 0.62), mat(COR.ferro, { metal: 0.5, rough: 0.5 }), 0, 0.53, 0));
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        g.add(malha(new T.BoxGeometry(0.11, 0.03, 0.09), mat(COR.tinta, { metal: 0.4 }), -0.33 + i * 0.132, 0.575, -0.2 + j * 0.135));
      }
      const folha = new T.Group();
      folha.position.y = 0.6;
      g.add(folha);
      folha.add(malha(new T.BoxGeometry(0.86, 0.01, 0.58), mat(COR.papel, { rough: 0.95 })));
      const impressao = new T.Group();
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
        if ((i + j * 2) % 7 === 5) continue;
        impressao.add(malha(new T.BoxGeometry(0.1, 0.003, 0.05), mat(COR.tinta), -0.33 + i * 0.132, 0.007, -0.2 + j * 0.135));
      }
      folha.add(impressao);

      const parafuso = new T.Group();
      g.add(parafuso);
      parafuso.add(malha(new T.CylinderGeometry(0.065, 0.065, 1.35, 16), mat(COR.madeiraEscura), 0, 1.55, 0));
      const hel = [];
      for (let i = 0; i <= 160; i++) { const t = i / 160; const a = t * 10 * DOIS_PI; hel.push(new T.Vector3(0.068 * Math.cos(a), 1.05 + t * 1.0, 0.068 * Math.sin(a))); }
      parafuso.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(hel), 320, 0.016, 6), mat(COR.madeira)));
      const barra = malha(cilX(0.03, 0.03, 1.1, 10), mat(COR.madeiraClara), 0, 1.3, 0);
      parafuso.add(barra);
      const placa = malha(new T.BoxGeometry(0.82, 0.08, 0.56), mat(COR.madeira), 0, 0.9, 0);
      g.add(placa);

      return {
        grupo: g, periodo: 6.5,
        camera: { raio: 4.2, alvo: [0, 1.05, 0] },
        pecas: [
          { nome: 'Parafuso', objeto: ponto(parafuso, 0.08, 1.75, 0) },
          { nome: 'Barra (alavanca)', objeto: ponto(barra, 0.5, 0, 0) },
          { nome: 'Placa que aperta o papel', objeto: ponto(placa, 0.4, 0, 0.2) },
          { nome: 'Tipos móveis com tinta', objeto: ponto(g, -0.46, 0.56, 0.3) },
          { nome: 'Folha', objeto: ponto(folha, 0.43, 0.01, -0.2) },
        ],
        animar(f) {
          let d;
          if (f < 0.4) d = suave(f / 0.4);
          else if (f < 0.55) d = 1;
          else if (f < 0.85) d = 1 - suave((f - 0.55) / 0.3);
          else d = 0;
          placa.position.y = 0.9 - d * 0.255;
          parafuso.position.y = -d * 0.255;
          parafuso.rotation.y = -d * DOIS_PI * 0.75;
          // a folha sai para o lado já impressa e volta como uma folha nova
          let sai = 0;
          if (f > 0.62 && f < 0.78) sai = suave((f - 0.62) / 0.16);
          else if (f >= 0.78 && f < 0.9) sai = 1;
          else if (f >= 0.9) sai = 1 - suave((f - 0.9) / 0.1);
          folha.position.x = sai * 1.15;
          impressao.visible = f > 0.5 && f < 0.95;
        },
      };
    },

    luneta(T) {
      const { mat, malha, ponto, cilX } = kit(T);
      const g = new T.Group();
      const xo = -1.25, fo = 2.75, xe = 1.1, xf = xo + fo;
      g.add(malha(cilX(0.22, 0.18, 2.55, 32, true), mat(0x7a4b2a, { opacity: 0.32, dupla: true }), -0.05, 0, 0));
      for (const [x, r] of [[-1.3, 0.225], [1.2, 0.185]]) g.add(malha(new T.TorusGeometry(r, 0.022, 8, 36).rotateY(Math.PI / 2), mat(COR.latao, { metal: 0.6, rough: 0.35 }), x, 0, 0));
      const objetiva = malha(new T.SphereGeometry(0.5, 28, 18), mat(COR.vidro, { opacity: 0.55, rough: 0.05 }), xo, 0, 0);
      objetiva.scale.set(0.07, 0.4, 0.4);
      g.add(objetiva);
      const perfil = [new T.Vector2(0, -0.012), new T.Vector2(0.13, -0.034), new T.Vector2(0.13, 0.034), new T.Vector2(0, 0.012)];
      g.add(malha(new T.LatheGeometry(perfil, 32).rotateZ(Math.PI / 2), mat(COR.vidro, { opacity: 0.6, rough: 0.05, dupla: true }), xe, 0, 0));
      // tripé
      g.add(malha(new T.CylinderGeometry(0.03, 0.03, 0.6, 10), mat(COR.madeiraEscura), 0, -0.45, 0));
      for (let i = 0; i < 3; i++) {
        const a = i * DOIS_PI / 3;
        const perna = malha(new T.CylinderGeometry(0.022, 0.022, 0.75, 8), mat(COR.madeiraEscura), Math.cos(a) * 0.22, -1.02, Math.sin(a) * 0.22);
        perna.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
        g.add(perna);
      }
      g.add(malha(new T.SphereGeometry(0.06, 12, 8), mat(0xfff3c4, { emissive: 0xffd76a, emissiveIntensity: 1 }), -2.9, 0, 0));

      const raios = [];
      const linhaMat = new T.LineBasicMaterial({ color: COR.luz });
      for (const h of [-0.17, 0, 0.17]) {
        const he = h * (xf - xe) / fo;
        const pts = [new T.Vector3(-2.8, h, 0), new T.Vector3(xo, h, 0), new T.Vector3(xe, he, 0), new T.Vector3(2.4, he, 0)];
        g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), linhaMat));
        const pulsos = [];
        for (let j = 0; j < 3; j++) { const s = malha(new T.SphereGeometry(0.03, 10, 8), mat(0xfff0b0, { emissive: COR.luz, emissiveIntensity: 1.2 })); g.add(s); pulsos.push(s); }
        raios.push({ pts, pulsos });
      }
      // por onde os raios passariam sem a ocular, até o foco
      const tracejado = new T.LineDashedMaterial({ color: COR.luz, dashSize: 0.05, gapSize: 0.05, transparent: true, opacity: 0.5 });
      for (const h of [-0.17, 0.17]) {
        const linha = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(xe, h * (xf - xe) / fo, 0), new T.Vector3(xf, 0, 0)]), tracejado);
        linha.computeLineDistances();
        g.add(linha);
      }

      return {
        grupo: g, periodo: 3,
        camera: { raio: 4.4, alvo: [0, -0.15, 0] },
        pecas: [
          { nome: 'Objetiva (lente convergente)', objeto: ponto(g, xo, 0.42, 0) },
          { nome: 'Ocular (lente divergente)', objeto: ponto(g, xe, 0.16, 0) },
          { nome: 'Foco da objetiva', objeto: ponto(g, xf, 0, 0) },
          { nome: 'Luz de um astro distante', objeto: ponto(g, -2.9, 0.1, 0) },
        ],
        animar(f) {
          raios.forEach(r => r.pulsos.forEach((s, j) => { s.position.copy(aoLongo(r.pts, (f + j / 3) % 1)); }));
        },
      };
    },

    maquinaVapor(T) {
      const { mat, malha, ponto, cilX } = kit(T);
      const g = new T.Group();
      g.add(malha(new T.BoxGeometry(4.0, 0.1, 1.2), mat(COR.madeiraEscura), 0, -0.05, 0));
      g.add(malha(cilX(0.38, 0.38, 1.2, 32), mat(0x8a5a3c, { metal: 0.4, rough: 0.5 }), -1.3, 0.62, 0));
      const fogo = malha(new T.BoxGeometry(0.9, 0.18, 0.5), mat(COR.fogo, { emissive: COR.fogo, emissiveIntensity: 0.9 }), -1.3, 0.12, 0);
      g.add(fogo);
      g.add(malha(new T.BoxGeometry(1.0, 0.06, 0.6), mat(COR.ferro), -1.3, 0.22, 0));
      // cano de vapor da caldeira até o cilindro
      g.add(malha(new T.CylinderGeometry(0.04, 0.04, 0.35, 10), mat(COR.ferro, { metal: 0.5 }), -1.1, 1.13, 0));
      g.add(malha(cilX(0.04, 0.04, 0.9, 10), mat(COR.ferro, { metal: 0.5 }), -0.65, 1.3, 0));
      g.add(malha(new T.CylinderGeometry(0.04, 0.04, 0.45, 10), mat(COR.ferro, { metal: 0.5 }), -0.2, 1.08, 0));

      g.add(malha(cilX(0.23, 0.23, 0.9, 28, true), mat(COR.ferro, { opacity: 0.35, dupla: true, metal: 0.3 }), -0.2, 0.6, 0));
      for (const x of [-0.65, 0.25]) g.add(malha(cilX(0.25, 0.25, 0.04, 28), mat(COR.ferro, { metal: 0.4 }), x, 0.6, 0));
      const valvula = malha(new T.BoxGeometry(0.22, 0.12, 0.22), mat(COR.latao, { metal: 0.6, rough: 0.35 }), -0.2, 0.88, 0);
      g.add(valvula);
      g.add(malha(new T.BoxGeometry(0.55, 0.04, 0.3), mat(COR.ferro), -0.2, 0.82, 0));
      const pistao = malha(cilX(0.205, 0.205, 0.12, 24), mat(COR.latao, { metal: 0.6, rough: 0.35 }), 0, 0.6, 0);
      g.add(pistao);
      const haste = malha(cilX(0.03, 0.03, 0.75, 10), mat(COR.ferro, { metal: 0.6, rough: 0.3 }), 0, 0.6, 0);
      g.add(haste);
      const cruzeta = malha(new T.BoxGeometry(0.1, 0.14, 0.14), mat(COR.ferro, { metal: 0.5 }), 0, 0.6, 0.0);
      g.add(cruzeta);
      g.add(malha(new T.BoxGeometry(0.9, 0.03, 0.2), mat(COR.ferro), 0.55, 0.5, 0)); // guia da cruzeta

      const cx = 1.45, cy = 0.6, r = 0.3, Lb = 0.9, zb = 0.16;
      const volante = new T.Group();
      volante.position.set(cx, cy, 0);
      g.add(volante);
      volante.add(malha(new T.TorusGeometry(0.58, 0.06, 12, 48), mat(COR.ferro, { metal: 0.5, rough: 0.45 })));
      for (let i = 0; i < 6; i++) { const raio = malha(new T.BoxGeometry(0.56, 0.04, 0.04), mat(COR.ferro, { metal: 0.5 }), 0, 0, 0); raio.rotation.z = i * Math.PI / 3; raio.translateX(0.28); volante.add(raio); }
      volante.add(malha(new T.CylinderGeometry(0.06, 0.06, 0.3, 14).rotateX(Math.PI / 2), mat(COR.ferro, { metal: 0.6 })));
      volante.add(malha(new T.BoxGeometry(r, 0.06, 0.05), mat(COR.ferro, { metal: 0.6 }), r / 2, 0, zb - 0.06)); // braço da manivela
      const pino = malha(new T.CylinderGeometry(0.035, 0.035, 0.12, 10).rotateX(Math.PI / 2), mat(COR.latao, { metal: 0.6 }), r, 0, zb);
      volante.add(pino);
      g.add(malha(new T.BoxGeometry(0.12, 0.6, 0.3), mat(COR.madeiraEscura), cx, 0.3, -0.2));
      const biela = malha(new T.BoxGeometry(Lb, 0.06, 0.05), mat(COR.ferro, { metal: 0.6, rough: 0.35 }), 0, cy, zb);
      g.add(biela);

      const puff = malha(new T.SphereGeometry(0.14, 14, 10), mat(COR.vapor, { opacity: 0.6, rough: 1 }), -0.55, 1.05, 0);
      g.add(puff);
      g.add(malha(new T.CylinderGeometry(0.035, 0.035, 0.18, 10), mat(COR.ferro), -0.55, 0.9, 0));

      return {
        grupo: g, periodo: 2.2,
        camera: { raio: 4.6, alvo: [0, 0.55, 0] },
        pecas: [
          { nome: 'Fogo', objeto: ponto(g, -1.6, 0.15, 0.3) },
          { nome: 'Caldeira (ferve a água)', objeto: ponto(g, -1.3, 1.0, 0) },
          { nome: 'Cilindro e pistão', objeto: ponto(g, -0.2, 0.4, 0.22) },
          { nome: 'Biela', objeto: ponto(biela, 0, 0.05, 0.02) },
          { nome: 'Volante', objeto: ponto(volante, 0.45, 0.4, 0) },
        ],
        animar(f) {
          const th = -DOIS_PI * f;
          volante.rotation.z = th;
          const px = cx + r * Math.cos(th), py = cy + r * Math.sin(th);
          const xc = px - Math.sqrt(Lb * Lb - (py - cy) * (py - cy));
          cruzeta.position.x = xc;
          const xp = xc - 0.75;
          pistao.position.x = xp;
          haste.position.x = xp + 0.375;
          biela.position.set((xc + px) / 2, (cy + py) / 2, zb);
          biela.rotation.z = Math.atan2(py - cy, px - xc);
          valvula.position.x = -0.2 + 0.07 * Math.sin(th + Math.PI / 2);
          const s = Math.abs(Math.sin(th * 2));
          puff.scale.setScalar(0.6 + s * 0.8);
          puff.position.y = 1.05 + s * 0.12;
          fogo.material.emissiveIntensity = 0.75 + 0.2 * Math.sin(DOIS_PI * f * 3);
        },
      };
    },

    pilhaVolta(T) {
      const { mat, malha, ponto } = kit(T);
      const g = new T.Group();
      g.add(malha(new T.BoxGeometry(1.7, 0.08, 0.9), mat(COR.madeira), 0, 0.04, 0));
      const px = -0.4;
      let y = 0.08;
      const discos = { zinco: null, cobre: null, papelao: null };
      for (let c = 0; c < 6; c++) {
        for (const [tipo, alt, cor, metal] of [['zinco', 0.035, COR.zinco, 0.6], ['papelao', 0.025, COR.papelao, 0], ['cobre', 0.035, COR.cobre, 0.6]]) {
          const d = malha(new T.CylinderGeometry(0.22, 0.22, alt, 32), mat(cor, { metal, rough: metal ? 0.35 : 0.95 }), px, y + alt / 2, 0);
          g.add(d);
          if (!discos[tipo]) discos[tipo] = d;
          y += alt;
        }
      }
      const topoPilha = y;
      for (let i = 0; i < 3; i++) {
        const a = i * DOIS_PI / 3 + 0.5;
        g.add(malha(new T.CylinderGeometry(0.014, 0.014, topoPilha + 0.1, 8), mat(COR.vidro, { opacity: 0.5, rough: 0.1 }), px + Math.cos(a) * 0.25, (topoPilha + 0.1) / 2, Math.sin(a) * 0.25));
      }
      const lx = 0.5, ly = 0.46;
      g.add(malha(new T.CylinderGeometry(0.07, 0.08, 0.14, 16), mat(COR.latao, { metal: 0.6, rough: 0.35 }), lx, ly - 0.2, 0));
      g.add(malha(new T.CylinderGeometry(0.03, 0.03, ly - 0.27, 10), mat(COR.madeiraEscura), lx, (ly - 0.27) / 2 + 0.08, 0));
      const lampada = malha(new T.SphereGeometry(0.14, 24, 16), mat(0xfff6d8, { emissive: 0xffc94a, emissiveIntensity: 1, opacity: 0.85, rough: 0.2 }), lx, ly, 0);
      g.add(lampada);

      const caminho = new T.CatmullRomCurve3([
        new T.Vector3(px + 0.22, 0.1, 0.0), new T.Vector3(0.0, 0.1, 0.12), new T.Vector3(lx - 0.05, 0.12, 0.08),
        new T.Vector3(lx, ly - 0.13, 0.0), new T.Vector3(lx, ly + 0.15, 0.0),
        new T.Vector3(lx - 0.1, ly + 0.45, 0.0), new T.Vector3(px + 0.15, topoPilha + 0.25, 0.0), new T.Vector3(px, topoPilha + 0.01, 0.0),
      ]);
      g.add(new T.Mesh(new T.TubeGeometry(caminho, 120, 0.012, 6), mat(COR.cobre, { metal: 0.5, rough: 0.4 })));
      const eletrons = [];
      for (let i = 0; i < 16; i++) { const e = malha(new T.SphereGeometry(0.022, 10, 8), mat(0x9cc7ff, { emissive: 0x3b82f6, emissiveIntensity: 1.1 })); g.add(e); eletrons.push(e); }
      const frente = new T.Vector3(0, 0, 0.018);

      return {
        grupo: g, periodo: 4,
        camera: { raio: 2.6, alvo: [0.05, 0.42, 0] },
        pecas: [
          { nome: 'Zinco (polo negativo)', objeto: ponto(g, px - 0.22, 0.1, 0.05) },
          { nome: 'Papelão com água salgada', objeto: ponto(g, px - 0.22, 0.155, 0.05) },
          { nome: 'Cobre (polo positivo)', objeto: ponto(g, px - 0.15, topoPilha, 0.1) },
          { nome: 'Elétrons pelo fio, do zinco ao cobre', objeto: ponto(g, 0.05, 0.13, 0.12) },
          { nome: 'Lâmpada (só para mostrar a corrente; ainda não existia em 1800)', objeto: ponto(g, lx, ly + 0.15, 0) },
        ],
        animar(f) {
          eletrons.forEach((e, i) => { e.position.copy(caminho.getPointAt(((i / eletrons.length) + f) % 1)).add(frente); });
          lampada.material.emissiveIntensity = 1 + 0.12 * Math.sin(DOIS_PI * f * 2);
        },
      };
    },

    // ---------------------------------------------------------------- obras de arte, documentos e livros
    // Estes recebem também o objeto da ficha e "ctx", que o palco fornece:
    //   ctx.textura(largura, altura, desenhar)  textura desenhada num canvas 2D (ou null fora do navegador)
    //   ctx.imagem(urls, aoCarregar, aoFalhar)  baixa a imagem da obra, tentando cada endereço em ordem
    //   ctx.mudou()                              pede um novo quadro depois de trocar uma textura
    //   ctx.urls                                 endereços da imagem da obra, se houver
    quadro(T, obj, ctx) {
      const { mat, malha, ponto } = kit(T);
      const g = new T.Group();
      const dims = p => { let h = 1.7, w = h * p; if (w > 2.8) { w = 2.8; h = w / p; } return { w, h }; };
      let { w, h } = dims(obj.proporcao || 1);
      const painel = malha(new T.BoxGeometry(1, 1, 0.08), mat(0x3d4555, { rough: 0.95 }), 0, 0, -0.1);
      g.add(painel);
      const centro = new T.Group();
      g.add(centro);
      const marcador = (largura, altura, titulo, linha) => ctx.textura(512, Math.round(512 * altura / largura), (c, W, H) => {
        c.fillStyle = '#d8cfbd'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#a89c84'; c.lineWidth = 6; c.strokeRect(14, 14, W - 28, H - 28);
        c.fillStyle = '#4a4236'; c.textAlign = 'center';
        c.font = '600 34px Georgia, serif'; quebrar(c, titulo, W / 2, H / 2 - 20, W - 80, 40);
        c.font = '400 22px Georgia, serif'; c.fillText(linha, W / 2, H / 2 + 50);
      });
      const tela = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, map: marcador(w, h, obj.nome, 'carregando a imagem…') }));
      centro.add(tela);
      const moldura = [0, 1, 2, 3].map(() => { const m = malha(new T.BoxGeometry(1, 1, 1), mat(COR.latao, { metal: 0.55, rough: 0.4 })); centro.add(m); return m; });
      const placa = malha(new T.BoxGeometry(0.9, 0.22, 0.02), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, map: ctx.textura(512, 125, (c, W, H) => {
        c.fillStyle = '#f4efe4'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#2b2a28'; c.font = '600 30px Georgia, serif'; c.fillText(obj.nome, 22, 46);
        c.fillStyle = '#5a554c'; c.font = '400 22px Georgia, serif'; c.fillText(`${obj.autor} · ${obj.quando}`, 22, 86);
      }) }));
      g.add(placa);
      const f = 0.09;
      function ajustar() {
        const base = 0.75;
        centro.position.set(0, base + h / 2, 0);
        tela.scale.set(w, h, 1);
        moldura[0].scale.set(w + 2 * f, f, 0.08); moldura[0].position.set(0, h / 2 + f / 2, 0.01);
        moldura[1].scale.set(w + 2 * f, f, 0.08); moldura[1].position.set(0, -h / 2 - f / 2, 0.01);
        moldura[2].scale.set(f, h, 0.08); moldura[2].position.set(-w / 2 - f / 2, 0, 0.01);
        moldura[3].scale.set(f, h, 0.08); moldura[3].position.set(w / 2 + f / 2, 0, 0.01);
        painel.scale.set(Math.max(3.2, w + 1.0), base + h + 0.6, 1);
        painel.position.y = painel.scale.y / 2;
        placa.position.set(w / 2 - 0.45 + f, base - 0.26, 0.0);
      }
      ajustar();
      const urls = ctx.urls || null;
      if (urls) {
        ctx.imagem(urls, (tex, iw, ih) => {
          if (tela.material.map) tela.material.map.dispose();
          tela.material.map = tex; tela.material.needsUpdate = true;
          ({ w, h } = dims(iw / ih)); ajustar(); ctx.mudou();
        }, () => {
          if (tela.material.map) tela.material.map.dispose();
          tela.material.map = marcador(w, h, obj.nome, 'não consegui carregar a imagem'); tela.material.needsUpdate = true; ctx.mudou();
        });
      }
      return {
        grupo: g, periodo: 1, estatico: true,
        camera: { raio: Math.max(3.2, Math.max(w, h) * 1.85 + 0.7), alvo: [0, 0.75 + h / 2, 0], altura: 1.5, teta: 0.18 },
        pecas: (obj.pontos || []).map(pt => ({ nome: pt.nome, objeto: ponto(tela, pt.x - 0.5, 0.5 - pt.y, 0.02) })),
        animar() {},
      };
    },

    documento(T, obj, ctx) {
      const { mat, malha, ponto } = kit(T);
      const g = new T.Group();
      const pedra = obj.forma === 'pedra';
      const p = obj.proporcao || 0.75;
      g.add(malha(new T.BoxGeometry(1.5, 0.9, 1.0), mat(COR.madeiraEscura), 0, 0.45, 0));
      const pergaminho = (c, W, H) => {
        const gr = c.createRadialGradient(W / 2, H / 2, W * 0.1, W / 2, H / 2, W * 0.75);
        gr.addColorStop(0, '#efe2c2'); gr.addColorStop(1, '#cdb88d');
        c.fillStyle = gr; c.fillRect(0, 0, W, H);
        c.fillStyle = '#3b2f22'; c.textAlign = 'left';
        if (obj.texto) {
          c.font = 'italic 400 30px Georgia, serif';
          obj.texto.forEach((linha, i) => c.fillText(linha, 50, 90 + i * 46));
        } else {
          c.font = '600 32px Georgia, serif'; quebrar(c, obj.nome, W / 2, H / 2, W - 80, 40, 'center');
        }
      };
      let folha;
      if (pedra) {
        const ph = 1.35, pw = ph * p;
        const bloco = malha(new T.BoxGeometry(pw, ph, 0.28), mat(0x45484d, { rough: 0.95, flat: true }), 0, 0.9 + ph / 2, 0);
        g.add(bloco);
        folha = new T.Mesh(new T.PlaneGeometry(pw * 0.96, ph * 0.97), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: ctx.textura(400, Math.round(400 / p), pergaminho) }));
        folha.position.set(0, 0.9 + ph / 2, 0.141);
        g.add(folha);
      } else {
        const fh = 0.8, fw = fh * p;
        const apoio = new T.Group();
        apoio.position.set(0, 0.92, 0.3);
        apoio.rotation.x = -0.75;
        g.add(apoio);
        apoio.add(malha(new T.BoxGeometry(fw + 0.16, fh + 0.16, 0.05), mat(COR.madeira), 0, fh / 2 + 0.08, 0));
        folha = new T.Mesh(new T.PlaneGeometry(fw, fh), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: ctx.textura(Math.round(560 * p), 560, pergaminho) }));
        folha.position.set(0, fh / 2 + 0.08, 0.027);
        apoio.add(folha);
        // vitrine de vidro
        g.add(malha(new T.BoxGeometry(1.4, 0.8, 0.95), mat(COR.vidro, { opacity: 0.12, rough: 0.05, dupla: true }), 0, 1.3, 0));
        for (const [x, z] of [[-0.7, -0.475], [0.7, -0.475], [-0.7, 0.475], [0.7, 0.475]]) g.add(malha(new T.BoxGeometry(0.03, 0.8, 0.03), mat(COR.latao, { metal: 0.6, rough: 0.35 }), x, 1.3, z));
      }
      const urls = ctx.urls || null;
      if (urls) {
        ctx.imagem(urls, (tex, iw, ih) => {
          if (folha.material.map) folha.material.map.dispose();
          folha.material.map = tex; folha.material.needsUpdate = true;
          // mantém a altura e ajusta a largura à imagem
          const prop = iw / ih, alt = folha.geometry.parameters.height;
          folha.scale.x = (alt * prop) / folha.geometry.parameters.width;
          ctx.mudou();
        }, () => {});
      }
      return {
        grupo: g, periodo: 1, estatico: true,
        camera: { raio: 3.4, alvo: [0, pedra ? 1.5 : 1.05, 0], altura: pedra ? 1.4 : 1.1, teta: 0.3 },
        pecas: (obj.pontos || []).map(pt => ({ nome: pt.nome, objeto: ponto(folha, (pt.x - 0.5) * folha.geometry.parameters.width, (0.5 - pt.y) * folha.geometry.parameters.height, 0.02) })),
        animar() {},
      };
    },

    livro(T, obj, ctx) {
      const { mat, malha, ponto } = kit(T);
      const g = new T.Group();
      const W = 0.72, H = 1.0, E = 0.13, capa = 0.018;
      // mesa
      g.add(malha(new T.BoxGeometry(2.4, 0.08, 1.6), mat(COR.madeira), 0, 0.76, 0));
      for (const [x, z] of [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]]) g.add(malha(new T.BoxGeometry(0.08, 0.76, 0.08), mat(COR.madeiraEscura), x, 0.38, z));
      const livro = new T.Group();
      livro.position.set(0, 0.8, 0);
      g.add(livro);
      const corCapa = new T.Color(obj.cor || '#5b4a3a');
      const capaTex = ctx.textura(400, 560, (c, Wc, Hc) => {
        c.fillStyle = obj.cor || '#5b4a3a'; c.fillRect(0, 0, Wc, Hc);
        c.strokeStyle = 'rgba(240, 210, 140, 0.85)'; c.lineWidth = 5; c.strokeRect(22, 22, Wc - 44, Hc - 44);
        c.lineWidth = 2; c.strokeRect(34, 34, Wc - 68, Hc - 68);
        c.fillStyle = '#f3dfa8'; c.textAlign = 'center';
        c.font = '600 40px Georgia, serif'; quebrar(c, obj.nome, Wc / 2, 190, Wc - 90, 48);
        c.font = 'italic 400 26px Georgia, serif'; c.fillText(obj.autor, Wc / 2, Hc - 120);
        c.font = '400 20px Georgia, serif'; c.fillText(obj.quando, Wc / 2, Hc - 80);
      });
      const rostoTex = ctx.textura(400, 560, (c, Wc, Hc) => {
        c.fillStyle = '#f5efe0'; c.fillRect(0, 0, Wc, Hc);
        c.fillStyle = '#2d2a26'; c.textAlign = 'center';
        c.font = '600 34px Georgia, serif'; quebrar(c, obj.nome, Wc / 2, 110, Wc - 80, 42);
        c.font = 'italic 400 22px Georgia, serif'; c.fillText(obj.autor, Wc / 2, 230);
        if (obj.trecho) {
          c.textAlign = 'left'; c.font = '400 17px Georgia, serif'; c.fillStyle = '#4a453d';
          obj.trecho.forEach((l, i) => c.fillText(l, 36, 300 + i * 28));
        }
        c.textAlign = 'center'; c.font = '400 18px Georgia, serif'; c.fillStyle = '#6a6458'; c.fillText(obj.quando, Wc / 2, Hc - 40);
      });
      const linhasTex = ctx.textura(256, 356, (c, Wc, Hc) => {
        c.fillStyle = '#f7f1e3'; c.fillRect(0, 0, Wc, Hc);
        c.fillStyle = 'rgba(60, 55, 48, 0.55)';
        for (let y = 30; y < Hc - 24; y += 14) c.fillRect(22, y, (Wc - 44) * (0.7 + 0.3 * Math.abs(Math.sin(y))), 4);
      });
      const papel = mat(0xf5efe0, { rough: 0.95 });
      // miolo (páginas) com a folha de rosto em cima
      const faceRosto = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: rostoTex });
      const miolo = new T.Mesh(new T.BoxGeometry(W - 0.03, E, H - 0.03), [papel, papel, faceRosto, papel, papel, papel]);
      miolo.position.set(W / 2, capa + E / 2, 0);
      livro.add(miolo);
      const matCapa = mat(corCapa, { rough: 0.6 });
      livro.add(malha(new T.BoxGeometry(W, capa, H), matCapa, W / 2, capa / 2, 0)); // contracapa
      livro.add(malha(new T.BoxGeometry(capa * 2, E + 2 * capa, H), matCapa, 0, (E + 2 * capa) / 2, 0)); // lombada
      // capa: gira em torno da lombada
      const dobra = new T.Group();
      dobra.position.set(0, E + capa * 1.5, 0);
      livro.add(dobra);
      const faceCapa = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, map: capaTex });
      const tampa = new T.Mesh(new T.BoxGeometry(W, capa, H), [matCapa, matCapa, faceCapa, mat(0xefe6d2), matCapa, matCapa]);
      tampa.position.x = W / 2;
      dobra.add(tampa);
      // folhas que viram
      const folhas = [];
      for (let i = 0; i < 5; i++) {
        const piv = new T.Group();
        piv.position.set(0, E + capa * 0.5 + i * 0.002, 0);
        const fo = new T.Mesh(new T.PlaneGeometry(W - 0.04, H - 0.04).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: linhasTex, side: T.DoubleSide }));
        fo.position.x = (W - 0.04) / 2;
        piv.add(fo);
        livro.add(piv);
        folhas.push(piv);
      }
      return {
        grupo: g, periodo: 7,
        camera: { raio: 2.6, alvo: [0, 0.85, 0], altura: 0.75, teta: 0.25 },
        pecas: [
          { nome: 'Capa', objeto: ponto(tampa, 0.15, capa, 0.3) },
          { nome: 'Lombada', objeto: ponto(livro, 0, E + 0.03, H / 2 - 0.05) },
          { nome: 'Folha de rosto', objeto: ponto(miolo, 0.1, E / 2 + 0.001, -0.25) },
        ],
        animar(f) {
          // abre a capa, vira as folhas e fecha tudo no fim do ciclo
          const abre = f < 0.2 ? suave(f / 0.2) : f < 0.88 ? 1 : 1 - suave((f - 0.88) / 0.12);
          dobra.rotation.z = abre * Math.PI * 0.995;
          folhas.forEach((fo, i) => {
            const ini = 0.28 + i * 0.1;
            const vira = f < ini ? 0 : f < ini + 0.12 ? suave((f - ini) / 0.12) : f < 0.88 ? 1 : 1 - suave((f - 0.88) / 0.12);
            fo.rotation.z = vira * Math.PI * (0.985 - i * 0.003);
          });
        },
      };
    },
  };

  const api = { MODELOS, COR, aoLongo, quebrar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.museuModelos = api; }
})(typeof window !== 'undefined' ? window : globalThis);
