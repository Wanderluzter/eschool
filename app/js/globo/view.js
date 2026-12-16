// Aba "Globo": o planeta em 3D (projeção ortográfica em canvas, com d3-geo) e uma linha do tempo
// arrastável, da formação da Terra até hoje. Para cada ano mostra, do macro ao micro: a era do planeta,
// o panorama de cada continente, as entidades políticas com fronteiras (Cliopatria, de 3400 a.C. a 2024)
// e os eventos com lugar no mapa. Onde não há registro, a IA (OpenRouter) pode descrever o lugar e a época.
(function () {
  const E = () => window.Eschool;
  const esc = s => E().md.esc(s);
  const LS_IA = 'eschool.globo.ia';
  const LS_ANO = 'eschool.globo.ano';

  let dadosPromise = null;
  function carregarDados() {
    if (!dadosPromise) {
      dadosPromise = Promise.all([
        fetch('data/historia/fronteiras.json').then(r => r.json()),
        fetch('data/historia/eras.json').then(r => r.json()),
        fetch('data/historia/eventos.json').then(r => r.json()),
        fetch('data/historia/land-110m.json').then(r => r.json()),
        fetch('data/historia/countries-110m.json').then(r => r.json()),
      ]).then(([fronteiras, eras, eventos, land, paises]) => {
        const topojson = window.topojson;
        const acervo = E().globoFronteiras.criar(fronteiras, topojson);
        const terra = topojson.feature(land, land.objects.land);
        const paisesGeo = topojson.feature(paises, paises.objects.countries).features;
        const lista = (E().data.countries || []);
        const infoPais = {};
        lista.forEach(c => { infoPais[c.id] = c; });
        paisesGeo.forEach(f => { f.info = infoPais['c' + f.id] || { name: f.properties.name }; });
        eventos.eventos.forEach((ev, i) => { ev.id = i; });
        let regioes = null;
        try { regioes = new Intl.DisplayNames(['pt-BR'], { type: 'region' }); } catch (e) { regioes = null; }
        nomes = E().globoNomes.criar(lista, regioes);
        return { acervo, eras, eventos: eventos.eventos, terra, paisesGeo };
      });
      dadosPromise.catch(() => { dadosPromise = null; });
    }
    return dadosPromise;
  }

  // ---------- utilidades ----------
  function cor(nome) {
    let h = 0;
    for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0;
    return `hsl(${h % 360}, ${45 + (h >> 9) % 25}%, ${52 + (h >> 17) % 14}%)`;
  }
  let nomes = { nome: n => String(n || '').replace(/^\((.*)\)$/, '$1'), paisPt: p => (p && p.name) || '' };
  const limparNome = n => nomes.nome(n);
  function anoCurto(y) { return y < 0 ? `${-y} a.C.` : String(y); }
  function lerCacheIA() { try { return JSON.parse(localStorage.getItem(LS_IA) || '{}'); } catch (e) { return {}; } }
  function salvarCacheIA(c) { try { localStorage.setItem(LS_IA, JSON.stringify(c)); } catch (e) { /* cheio */ } }

  // ---------- tela ----------
  async function render(view, anoRota) {
    const T = E().globoTempo;
    const anoSalvo = Number(localStorage.getItem(LS_ANO));
    const estado = {
      ano: Number.isFinite(anoRota) ? T.arredondar(anoRota) : (Number.isFinite(anoSalvo) && anoSalvo ? anoSalvo : 1500),
      rot: [-15, -20], escala: 1, continente: null, selecao: null, ativas: [], eventosJanela: [], tocando: false,
      girando: false, hover: null,
    };

    view.innerHTML = `
      <div class="page-header globo-header">
        <h1>🌍 Globo da história</h1>
        <p class="page-subtitle">Arraste a linha do tempo para ver o planeta em cada época, da formação da Terra até hoje. Gire o globo arrastando, use a roda do mouse para aproximar e clique num lugar para saber o que acontecia ali.</p>
      </div>
      <div class="globo-wrap">
        <div class="globo-palco">
          <canvas id="globo-canvas" aria-label="Globo terrestre interativo"></canvas>
          <div class="globo-controles">
            <button class="icon-btn" data-zoom="1.25" title="Aproximar">＋</button>
            <button class="icon-btn" data-zoom="0.8" title="Afastar">－</button>
            <button class="icon-btn" id="globo-girar" title="Girar sozinho">⟳</button>
          </div>
          <div id="globo-aviso" class="globo-aviso hidden"></div>
          <div id="globo-tooltip" class="globo-tooltip hidden"></div>
          <div id="globo-carregando" class="globo-carregando">Carregando mapas históricos…</div>
        </div>
        <aside class="globo-painel" id="globo-painel"></aside>
      </div>
      <div class="globo-tempo">
        <div class="globo-tempo-topo">
          <button class="primary-btn globo-play" id="globo-play" title="Tocar a linha do tempo">▶</button>
          <div class="globo-ano" id="globo-ano"></div>
          <form id="globo-ir" class="globo-ir">
            <input id="globo-ir-input" type="text" inputmode="numeric" placeholder="Ir para o ano (ex.: -753 ou 1822)" />
            <button class="secondary-btn" type="submit">Ir</button>
          </form>
        </div>
        <div class="globo-trilho">
          <input type="range" id="globo-slider" min="0" max="10000" step="1" aria-label="Linha do tempo" />
          <div class="globo-marcas" id="globo-marcas"></div>
        </div>
        <div class="globo-atalhos" id="globo-atalhos"></div>
      </div>
      <p class="globo-fontes">Fronteiras: <a href="https://github.com/Seshat-Global-History-Databank/cliopatria" target="_blank" rel="noopener">Cliopatria</a> (Seshat Global History Databank, CC BY 4.0), simplificado. Litoral e países atuais: Natural Earth (domínio público) via world-atlas. Eras, panoramas e eventos: texto do Eschool, com datas aproximadas para os tempos antigos. Fronteiras antigas são aproximadas e há lacunas: nem todo povo deixou Estado ou registro.</p>
    `;

    const canvas = view.querySelector('#globo-canvas');
    const ctx = canvas.getContext('2d');
    const slider = view.querySelector('#globo-slider');
    const painel = view.querySelector('#globo-painel');
    const tooltip = view.querySelector('#globo-tooltip');

    // Marcas da barra
    view.querySelector('#globo-marcas').innerHTML = T.SEGMENTOS.map(s =>
      `<span class="globo-marca" style="left:${s.p0 * 100}%"><i></i>${esc(s.rotulo)}</span>`).join('');
    const ATALHOS = [
      ['Formação da Terra', T.ANO_MIN], ['Primeira vida', -3480000000], ['Dinossauros', -150000000], ['Fim dos dinossauros', -66000000],
      ['Homo sapiens', -300000], ['Agricultura', -9500], ['Escrita', -3300], ['Roma e Han', 100], ['Islã e Tang', 750],
      ['Mongóis', 1279], ['Navegações', 1500], ['Revoluções', 1800], ['Guerras mundiais', 1942], ['Hoje', T.ANO_MAX],
    ];
    view.querySelector('#globo-atalhos').innerHTML = ATALHOS.map(([n, a]) =>
      `<button class="chip" data-ano="${a}">${esc(n)}</button>`).join('');

    let dados;
    try {
      dados = await carregarDados();
    } catch (e) {
      view.querySelector('#globo-carregando').textContent = 'Não consegui carregar os mapas. Confira se o app está sendo servido por um servidor local (veja o README).';
      return;
    }
    if (!document.body.contains(canvas)) return; // usuário saiu da página
    view.querySelector('#globo-carregando').remove();
    const d3 = window.d3;
    const projecao = d3.geoOrthographic().clipAngle(90).precision(0.6);
    const caminho = d3.geoPath(projecao, ctx);
    const graticula = d3.geoGraticule10();
    let largura = 0, altura = 0, raioBase = 0;

    function medir() {
      const r = canvas.parentElement.getBoundingClientRect();
      largura = Math.max(280, r.width);
      altura = Math.min(largura, Math.max(320, window.innerHeight * 0.66));
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(largura * dpr); canvas.height = Math.round(altura * dpr);
      canvas.style.width = largura + 'px'; canvas.style.height = altura + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      raioBase = Math.min(largura, altura) / 2 - 12;
    }

    // ---------- desenho ----------
    let pedidoDesenho = false;
    function pedirDesenho() {
      if (pedidoDesenho) return;
      pedidoDesenho = true;
      requestAnimationFrame(() => { pedidoDesenho = false; desenhar(); });
    }

    function desenhar() {
      const r = raioBase * estado.escala;
      projecao.scale(r).translate([largura / 2, altura / 2]).rotate([estado.rot[0], estado.rot[1]]);
      ctx.clearRect(0, 0, largura, altura);
      const cx = largura / 2, cy = altura / 2;
      const profundo = estado.ano < -10000;
      const semEstados = estado.ano < dados.acervo.primeiroAno;

      // oceano
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, profundo ? '#3b6f8f' : '#5b9bd5');
      g.addColorStop(1, profundo ? '#13324a' : '#1e4f86');
      ctx.beginPath(); caminho({ type: 'Sphere' }); ctx.fillStyle = g; ctx.fill();

      // graticula
      ctx.beginPath(); caminho(graticula); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.6; ctx.stroke();

      // terra (litoral atual como referência)
      ctx.beginPath(); caminho(dados.terra);
      ctx.fillStyle = profundo ? 'rgba(196,178,140,0.55)' : (semEstados ? '#cdbf9c' : '#d9d2bd');
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,50,30,0.35)'; ctx.lineWidth = 0.5; ctx.stroke();

      // entidades políticas do ano
      for (const e of estado.ativas) {
        const f = dados.acervo.feature(e);
        if (!f.geometry) continue;
        ctx.beginPath(); caminho(f);
        ctx.globalAlpha = estado.continente && e.continente !== estado.continente ? 0.25 : 0.78;
        ctx.fillStyle = cor(e.nome); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.6; ctx.stroke();
      }
      // destaque do selecionado / hover
      const destacar = (e, largura, corLinha) => {
        if (!e) return;
        ctx.beginPath(); caminho(dados.acervo.feature(e));
        ctx.strokeStyle = corLinha; ctx.lineWidth = largura; ctx.stroke();
      };
      if (estado.hover && estado.hover !== estado.selecao?.entidade) destacar(estado.hover, 1.6, 'rgba(15,23,42,0.6)');
      if (estado.selecao?.entidade) destacar(estado.selecao.entidade, 2.6, '#0f172a');
      if (estado.selecao?.pais) {
        ctx.beginPath(); caminho(estado.selecao.pais);
        ctx.setLineDash([4, 3]); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]);
      }

      // sombra de volume (luz vindo de cima à esquerda)
      const s = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.2, cx, cy, r * 1.02);
      s.addColorStop(0, 'rgba(255,255,255,0.10)');
      s.addColorStop(0.7, 'rgba(0,0,0,0)');
      s.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.beginPath(); caminho({ type: 'Sphere' }); ctx.fillStyle = s; ctx.fill();

      // rótulos das maiores entidades visíveis
      if (estado.ativas.length) desenharRotulos(r);

      // eventos (pontos)
      const centro = [-estado.rot[0], -estado.rot[1]];
      for (const ev of estado.eventosJanela) {
        if (ev.la == null) continue;
        const pos = [ev.lo, ev.la];
        if (d3.geoDistance(pos, centro) > Math.PI / 2 - 0.02) continue;
        const [x, y] = projecao(pos);
        const sel = estado.selecao?.evento === ev;
        ctx.beginPath(); ctx.arc(x, y, sel ? 7 : 5, 0, 2 * Math.PI);
        ctx.fillStyle = sel ? '#f59e0b' : '#ef4444'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      }

      // borda
      ctx.beginPath(); caminho({ type: 'Sphere' }); ctx.strokeStyle = 'rgba(15,23,42,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }

    function desenharRotulos(r) {
      const centro = [-estado.rot[0], -estado.rot[1]];
      const candidatos = [];
      for (const e of estado.ativas) {
        if (d3.geoDistance(e.centro, centro) > Math.PI / 2 - 0.15) continue;
        const f = dados.acervo.feature(e);
        const a = caminho.area(f);
        if (a > 900) candidatos.push([a, e]);
      }
      candidatos.sort((a, b) => b[0] - a[0]);
      const usados = [];
      ctx.font = '600 11px -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [, e] of candidatos.slice(0, 40)) {
        const p = projecao(e.centro); if (!p) continue;
        const texto = limparNome(e.nome);
        const w = ctx.measureText(texto).width;
        const caixa = [p[0] - w / 2 - 2, p[1] - 8, p[0] + w / 2 + 2, p[1] + 8];
        if (usados.some(u => !(caixa[2] < u[0] || caixa[0] > u[2] || caixa[3] < u[1] || caixa[1] > u[3]))) continue;
        usados.push(caixa);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.strokeText(texto, p[0], p[1]);
        ctx.fillStyle = '#0f172a'; ctx.fillText(texto, p[0], p[1]);
      }
    }

    // ---------- ano ----------
    function eraDoAno(y) {
      return dados.eras.eras.find(e => y >= e.de && y < e.ate) || dados.eras.eras[dados.eras.eras.length - 1];
    }

    function definirAno(y, { mover = true } = {}) {
      y = Math.min(T.ANO_MAX, Math.max(T.ANO_MIN, T.arredondar(y)));
      estado.ano = y;
      if (mover) slider.value = Math.round(T.posicaoDe(y) * 10000);
      estado.ativas = dados.acervo.ativas(y);
      const j = T.janela(y);
      estado.eventosJanela = dados.eventos.filter(ev => ev.a >= j.de && ev.a <= j.ate)
        .sort((a, b) => Math.abs(a.a - y) - Math.abs(b.a - y));
      // a entidade selecionada pode ter mudado de forma ou deixado de existir
      if (estado.selecao?.entidade) {
        const nome = estado.selecao.entidade.nome;
        const nova = estado.ativas.find(e => e.nome === nome);
        estado.selecao = nova ? { entidade: nova } : null;
      }
      if (estado.selecao?.evento && !estado.eventosJanela.includes(estado.selecao.evento)) estado.selecao = null;
      view.querySelector('#globo-ano').innerHTML = `<strong>${esc(T.formatar(y))}</strong><span>${esc(eraDoAno(y).nome)}</span>`;
      const aviso = view.querySelector('#globo-aviso');
      if (y < -200000000) { aviso.textContent = 'Os continentes estavam em outras posições (até a Pangeia, por volta de 335 a 200 milhões de anos atrás). O litoral mostrado é o de hoje, só como referência.'; aviso.classList.remove('hidden'); }
      else if (y < -10000) { aviso.textContent = 'O litoral mostrado é o de hoje, só como referência. Ainda não havia Estados: os pontos vermelhos são achados e eventos.'; aviso.classList.remove('hidden'); }
      else if (y < dados.acervo.primeiroAno) { aviso.textContent = 'Os registros de Estados e fronteiras começam em 3400 a.C. Antes disso, os pontos vermelhos mostram aldeias, achados e eventos.'; aviso.classList.remove('hidden'); }
      else aviso.classList.add('hidden');
      salvarAnoDepois();
      renderPainel();
      pedirDesenho();
    }

    let timerSalvar = null;
    function salvarAnoDepois() {
      clearTimeout(timerSalvar);
      timerSalvar = setTimeout(() => {
        try { localStorage.setItem(LS_ANO, String(estado.ano)); } catch (e) { /* ignora */ }
        if (location.hash.startsWith('#/globo')) history.replaceState(null, '', `#/globo/${estado.ano}`);
      }, 250);
    }

    // ---------- painel (macro → micro) ----------
    function renderPainel() {
      const y = estado.ano;
      const era = eraDoAno(y);
      const conts = dados.eras.continentes;
      const panorama = estado.continente && dados.eras.panoramas.find(p => p.continente === estado.continente && y >= p.de && y < p.ate);
      const ativasCont = estado.continente ? estado.ativas.filter(e => e.continente === estado.continente) : [];
      const eventos = estado.eventosJanela.filter(ev => !estado.continente || ev.c === estado.continente || ev.c === 'Global');
      painel.innerHTML = `
        <section class="globo-bloco">
          <div class="globo-rotulo">O planeta nesta época</div>
          <h2>${esc(era.nome)}</h2>
          <p>${esc(era.texto)}</p>
        </section>
        <section class="globo-bloco">
          <div class="globo-rotulo">Continentes</div>
          <div class="globo-chips">
            <button class="chip ${!estado.continente ? 'chip-active' : ''}" data-cont="">Mundo</button>
            ${conts.map(c => `<button class="chip ${estado.continente === c ? 'chip-active' : ''}" data-cont="${esc(c)}">${esc(c)}</button>`).join('')}
          </div>
          ${estado.continente ? `
            ${panorama ? `<p>${esc(panorama.texto)}</p>` : `<p class="hint">${y < -9700 ? 'Nesta época ainda não há sociedades com registros por continente; veja o texto do planeta acima e os eventos abaixo.' : 'Sem panorama escrito para este continente nesta época.'}</p>`}
            ${ativasCont.length ? `<div class="globo-sub">Estados e povos com fronteira registrada (${ativasCont.length})</div>
              <div class="globo-lista-entidades">${ativasCont.slice().sort((a, b) => limparNome(a.nome).localeCompare(limparNome(b.nome))).map(e =>
                `<button class="globo-entidade" data-ent="${e.i}"><i style="background:${cor(e.nome)}"></i>${esc(limparNome(e.nome))}</button>`).join('')}</div>` : ''}
            <button class="secondary-btn globo-ia-btn" data-ia="continente">✨ Panorama da IA: ${esc(estado.continente)} em ${esc(T.formatar(y))}</button>
            <div class="globo-ia" data-ia-saida="continente"></div>
          ` : `<p class="hint">${estado.ativas.length ? `${estado.ativas.length} Estados e povos com fronteira registrada neste ano.` : ''} Escolha um continente para ver o panorama da época.</p>`}
        </section>
        <section class="globo-bloco" id="globo-selecao">${renderSelecao()}</section>
        <section class="globo-bloco">
          <div class="globo-rotulo">Eventos perto desta data${estado.continente ? ` · ${esc(estado.continente)}` : ''}</div>
          ${eventos.length ? `<div class="globo-eventos">${eventos.slice(0, 25).map(ev => `
            <button class="globo-evento ${estado.selecao?.evento === ev ? 'ativo' : ''}" data-ev="${ev.id}">
              <span class="globo-evento-ano">${esc(T.formatar(ev.a))}</span>
              <strong>${esc(ev.t)}</strong><small>${esc(ev.l)}</small>
            </button>`).join('')}</div>` : '<p class="hint">Nenhum evento do acervo nesta faixa de tempo. Clique num lugar do globo para perguntar à IA.</p>'}
        </section>`;
      ligarPainel();
    }

    function renderSelecao() {
      const s = estado.selecao;
      const y = estado.ano;
      if (!s) return `<div class="globo-rotulo">Lugar</div><p class="hint">Clique em um país, reino ou ponto vermelho no globo para ver os detalhes.</p>`;
      if (s.evento) {
        const ev = s.evento;
        return `<div class="globo-rotulo">Evento · ${esc(T.formatar(ev.a))}</div>
          <h3>${esc(ev.t)}</h3><p class="globo-lugar">${esc(ev.l)}</p><p>${esc(ev.d)}</p>
          <button class="secondary-btn" data-chat="evento">💬 Conversar sobre isso</button>`;
      }
      if (s.entidade) {
        const e = s.entidade;
        const hist = dados.acervo.historico(e.nome);
        const de = hist[0].de, ate = hist[hist.length - 1].ate;
        return `<div class="globo-rotulo">Estado ou povo em ${esc(T.formatar(y))}</div>
          <h3><i class="globo-cor" style="background:${cor(e.nome)}"></i>${esc(limparNome(e.nome))}</h3>
          <p class="globo-lugar">${esc(e.continente || '')} · com registro de ${esc(anoCurto(de))} a ${esc(anoCurto(ate))}${hist.length > 1 ? ` · ${hist.length} mudanças de fronteira` : ''}</p>
          ${s.pais && nomes.paisPt(s.pais.info) !== limparNome(e.nome) ? `<p class="hint">Hoje esta região fica em ${esc(nomes.paisPt(s.pais.info))}.</p>` : ''}
          <div class="globo-acoes">
            <button class="primary-btn" data-ia="lugar">✨ O que acontecia aqui em ${esc(T.formatar(y))}?</button>
            <button class="secondary-btn" data-chat="lugar">💬 Conversar</button>
            ${e.wikipedia ? `<a class="secondary-btn" href="https://en.wikipedia.org/wiki/${encodeURIComponent(e.wikipedia.replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipedia (inglês)</a>` : ''}
          </div>
          <div class="globo-ia" data-ia-saida="lugar"></div>`;
      }
      if (s.pais) {
        return `<div class="globo-rotulo">Lugar em ${esc(T.formatar(y))}</div>
          <h3>Onde hoje fica ${esc(nomes.paisPt(s.pais.info))}</h3>
          <p class="hint">${y < dados.acervo.primeiroAno ? 'Ainda não há registros de Estados nesta época.' : 'Nenhum Estado com fronteira registrada aqui neste ano no acervo. Isso não quer dizer que não havia gente: muitos povos não deixaram Estado ou não têm mapa conhecido.'}</p>
          <div class="globo-acoes">
            <button class="primary-btn" data-ia="lugar">✨ O que havia aqui em ${esc(T.formatar(y))}?</button>
            <button class="secondary-btn" data-chat="lugar">💬 Conversar</button>
          </div>
          <div class="globo-ia" data-ia-saida="lugar"></div>`;
      }
      return '';
    }

    function ligarPainel() {
      painel.querySelectorAll('[data-cont]').forEach(b => b.addEventListener('click', () => {
        estado.continente = b.dataset.cont || null;
        if (estado.continente) girarPara(centroContinente(estado.continente));
        renderPainel(); pedirDesenho();
      }));
      painel.querySelectorAll('[data-ent]').forEach(b => b.addEventListener('click', () => {
        const e = dados.acervo.entidades[Number(b.dataset.ent)];
        estado.selecao = { entidade: e, pais: paisEm(e.centro) };
        girarPara(e.centro); renderPainel(); pedirDesenho();
        painel.querySelector('#globo-selecao').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }));
      painel.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => {
        const ev = dados.eventos[Number(b.dataset.ev)];
        estado.selecao = { evento: ev };
        if (ev.la != null) girarPara([ev.lo, ev.la]);
        renderPainel(); pedirDesenho();
        painel.querySelector('#globo-selecao').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }));
      painel.querySelectorAll('[data-ia]').forEach(b => b.addEventListener('click', () => perguntarIA(b.dataset.ia, b)));
      painel.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', () => abrirChat()));
      // respostas da IA já guardadas aparecem sem novo pedido
      ['lugar', 'continente'].forEach(tipo => {
        const alvo = painel.querySelector(`[data-ia-saida="${tipo}"]`);
        const chave = chaveIA(tipo);
        const cache = chave && lerCacheIA()[chave];
        if (alvo && cache) mostrarIA(alvo, cache);
      });
    }

    function centroContinente(c) {
      return ({ 'África': [20, 3], 'Europa': [15, 50], 'Ásia': [90, 35], 'América do Norte': [-95, 35], 'América do Sul': [-60, -15], 'Oceania': [140, -25] })[c] || [0, 0];
    }

    // ---------- IA ----------
    function descreverLugar() {
      const s = estado.selecao;
      if (!s) return null;
      if (s.entidade) return `${limparNome(s.entidade.nome)} (continente: ${s.entidade.continente || '?'}${s.pais ? `, na região onde hoje fica ${nomes.paisPt(s.pais.info)}` : ''})`;
      if (s.pais) return `a região onde hoje fica ${nomes.paisPt(s.pais.info)} (${s.pais.info.continent || 'continente não identificado'})`;
      return null;
    }

    // a resposta fica guardada por lugar e por faixa de tempo (anos próximos usam a mesma resposta)
    function faixa(y) {
      const ya = T.PRESENTE - y;
      if (ya > 20000) return T.arredondar(y);
      if (y < 1500) return Math.round(y / 25) * 25;
      return Math.round(y / 5) * 5;
    }

    function chaveIA(tipo) {
      if (tipo === 'continente') return estado.continente ? `cont|${estado.continente}|${faixa(estado.ano)}` : null;
      const lugar = descreverLugar();
      return lugar ? `lugar|${lugar}|${faixa(estado.ano)}` : null;
    }

    function mostrarIA(alvo, texto) {
      alvo.innerHTML = `<div class="globo-ia-texto">${E().md.render(texto)}</div><p class="globo-ia-nota">Texto gerado por IA. Pode conter erros; confira em fontes confiáveis.</p>`;
    }

    async function perguntarIA(tipo, botao) {
      const alvo = painel.querySelector(`[data-ia-saida="${tipo}"]`);
      if (!alvo) return;
      if (!E().ui.temChave()) {
        alvo.innerHTML = E().ui.avisoChave('Para a IA descrever lugares e épocas, configure sua chave da OpenRouter.');
        E().ui.ligarAvisos(alvo);
        return;
      }
      const chave = chaveIA(tipo);
      const quando = T.formatar(estado.ano);
      const era = eraDoAno(estado.ano).nome;
      let pedido;
      if (tipo === 'continente') {
        const nomes = estado.ativas.filter(e => e.continente === estado.continente).map(e => limparNome(e.nome)).slice(0, 40);
        pedido = `Época: ${quando} (${era}). Continente (fronteiras de hoje): ${estado.continente}.
${nomes.length ? `Estados e povos registrados no mapa neste ano: ${nomes.join(', ')}.` : 'Não há Estados registrados no mapa neste ano.'}
Faça um panorama do que acontecia nesse continente nessa época: principais povos, Estados ou culturas, modo de vida, economia, conflitos e acontecimentos marcantes próximos dessa data. Em até 220 palavras, em Markdown simples, com 3 a 5 tópicos curtos.`;
      } else {
        pedido = `Época: ${quando} (${era}). Lugar: ${descreverLugar()}.
Explique o que acontecia nesse lugar nessa época: quem vivia ou governava ali, como as pessoas viviam, e fatos importantes perto dessa data (diga o ano de cada fato).${estado.ano < -10000 ? ' Se for tempo geológico ou pré-histórico, descreva o ambiente, o clima, a vida e os achados fósseis ou arqueológicos da região, lembrando que os continentes podiam estar em outra posição.' : ''} Em até 200 palavras, em Markdown simples.`;
      }
      botao.disabled = true;
      alvo.innerHTML = '<p class="hint">Gerando…</p>';
      try {
        const texto = await E().openrouter.chatCompletion([
          { role: 'system', content: 'Você é o historiador da enciclopédia Eschool. Escreva em português do Brasil, para um adulto curioso. Seja rigoroso: não invente datas, nomes ou fatos; quando os registros forem escassos ou houver debate entre historiadores, diga isso. Não inclua links.' },
          { role: 'user', content: pedido },
        ], { temperature: 0.3, maxTokens: 700 });
        if (!texto.trim()) throw new Error('resposta vazia');
        const cache = lerCacheIA(); cache[chave] = texto; salvarCacheIA(cache);
        if (document.body.contains(alvo)) mostrarIA(alvo, texto);
      } catch (e) {
        alvo.innerHTML = `<p class="erro">Não consegui gerar agora (${esc(String(e.message || e).slice(0, 120))}). Tente de novo ou troque o modelo em Configurações.</p>`;
      } finally {
        botao.disabled = false;
      }
    }

    function abrirChat() {
      const s = estado.selecao;
      const quando = T.formatar(estado.ano);
      let contexto = `O usuário está no Globo da história, no ano ${quando}.`;
      if (s?.evento) contexto += ` Selecionou o evento "${s.evento.t}" (${T.formatar(s.evento.a)}, ${s.evento.l}): ${s.evento.d}`;
      else if (descreverLugar()) contexto += ` Selecionou ${descreverLugar()}.`;
      E().chat.openChat({ agentId: 'historia', context: contexto });
    }

    // ---------- interação com o globo ----------
    function paisEm(ponto) { return dados.paisesGeo.find(f => d3.geoContains(f, ponto)) || null; }
    function entidadeEm(ponto) {
      // a menor que contém o ponto (entidades pequenas por cima das grandes)
      let melhor = null, area = Infinity;
      for (const e of estado.ativas) {
        const f = dados.acervo.feature(e);
        if (!f.geometry || !d3.geoContains(f, ponto)) continue;
        const a = d3.geoArea(f);
        if (a < area) { area = a; melhor = e; }
      }
      return melhor;
    }
    function eventoEm(x, y) {
      const centro = [-estado.rot[0], -estado.rot[1]];
      for (const ev of estado.eventosJanela) {
        if (ev.la == null || d3.geoDistance([ev.lo, ev.la], centro) > Math.PI / 2) continue;
        const p = projecao([ev.lo, ev.la]);
        if (p && Math.hypot(p[0] - x, p[1] - y) < 9) return ev;
      }
      return null;
    }
    function pontoNoGlobo(x, y) {
      const r = raioBase * estado.escala;
      if (Math.hypot(x - largura / 2, y - altura / 2) > r) return null;
      return projecao.invert([x, y]);
    }

    let animacao = null;
    function girarPara([lon, lat]) {
      cancelAnimationFrame(animacao);
      const de = estado.rot.slice();
      let alvoLon = -lon;
      while (alvoLon - de[0] > 180) alvoLon -= 360;
      while (alvoLon - de[0] < -180) alvoLon += 360;
      const para = [alvoLon, Math.max(-60, Math.min(60, -lat))];
      const t0 = performance.now();
      const passo = agora => {
        const t = Math.min(1, (agora - t0) / 700);
        const k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        estado.rot = [de[0] + (para[0] - de[0]) * k, de[1] + (para[1] - de[1]) * k];
        desenhar();
        if (t < 1) animacao = requestAnimationFrame(passo);
      };
      animacao = requestAnimationFrame(passo);
    }

    let arrasto = null;
    canvas.addEventListener('pointerdown', ev => {
      canvas.setPointerCapture(ev.pointerId);
      arrasto = { x: ev.offsetX, y: ev.offsetY, rot: estado.rot.slice(), moveu: false };
      cancelAnimationFrame(animacao);
    });
    canvas.addEventListener('pointermove', ev => {
      if (arrasto) {
        const dx = ev.offsetX - arrasto.x, dy = ev.offsetY - arrasto.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) arrasto.moveu = true;
        const k = 0.25 / estado.escala;
        estado.rot = [arrasto.rot[0] + dx * k, Math.max(-85, Math.min(85, arrasto.rot[1] - dy * k))];
        tooltip.classList.add('hidden');
        pedirDesenho();
        return;
      }
      atualizarHover(ev.offsetX, ev.offsetY);
    });
    canvas.addEventListener('pointerup', ev => {
      const a = arrasto; arrasto = null;
      if (!a || a.moveu) return;
      const evento = eventoEm(ev.offsetX, ev.offsetY);
      if (evento) { estado.selecao = { evento }; renderPainel(); pedirDesenho(); return; }
      const p = pontoNoGlobo(ev.offsetX, ev.offsetY);
      if (!p) return;
      const entidade = entidadeEm(p);
      const pais = paisEm(p);
      estado.selecao = entidade || pais ? { entidade, pais } : null;
      renderPainel(); pedirDesenho();
      if (window.innerWidth < 900) painel.querySelector('#globo-selecao').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    canvas.addEventListener('pointerleave', () => { tooltip.classList.add('hidden'); if (estado.hover) { estado.hover = null; pedirDesenho(); } });
    canvas.addEventListener('wheel', ev => {
      ev.preventDefault();
      estado.escala = Math.max(0.6, Math.min(12, estado.escala * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
      pedirDesenho();
    }, { passive: false });

    let ultimoHover = 0;
    function atualizarHover(x, y) {
      const agora = performance.now();
      if (agora - ultimoHover < 60) return;
      ultimoHover = agora;
      const evento = eventoEm(x, y);
      const p = evento ? null : pontoNoGlobo(x, y);
      const e = p ? entidadeEm(p) : null;
      const texto = evento ? `${evento.t} · ${T.formatar(evento.a)}` : e ? limparNome(e.nome) : '';
      if (texto) {
        tooltip.textContent = texto;
        tooltip.style.left = (x + 14) + 'px'; tooltip.style.top = (y + 10) + 'px';
        tooltip.classList.remove('hidden');
      } else tooltip.classList.add('hidden');
      canvas.style.cursor = evento || e ? 'pointer' : 'grab';
      if (e !== estado.hover) { estado.hover = e; pedirDesenho(); }
    }

    view.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
      estado.escala = Math.max(0.6, Math.min(12, estado.escala * Number(b.dataset.zoom))); pedirDesenho();
    }));
    let ultimoGiro = 0;
    function girarSozinho(agora) {
      if (!estado.girando || !document.body.contains(canvas)) return;
      if (!arrasto) { estado.rot = [estado.rot[0] + (agora - ultimoGiro) * 0.006, estado.rot[1]]; desenhar(); }
      ultimoGiro = agora;
      requestAnimationFrame(girarSozinho);
    }
    view.querySelector('#globo-girar').addEventListener('click', ev => {
      estado.girando = !estado.girando;
      ev.currentTarget.classList.toggle('ativo', estado.girando);
      if (estado.girando) { ultimoGiro = performance.now(); requestAnimationFrame(girarSozinho); }
    });

    // ---------- linha do tempo ----------
    slider.addEventListener('input', () => definirAno(T.anoEm(Number(slider.value) / 10000), { mover: false }));
    slider.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        definirAno(T.proximo(estado.ano, ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : -1));
      }
    });
    view.querySelector('#globo-atalhos').addEventListener('click', ev => {
      const b = ev.target.closest('[data-ano]'); if (b) definirAno(Number(b.dataset.ano));
    });
    view.querySelector('#globo-ir').addEventListener('submit', ev => {
      ev.preventDefault();
      const txt = view.querySelector('#globo-ir-input').value.trim().toLowerCase();
      const n = parseInt(txt.replace(/[^\d-]/g, ''), 10);
      if (!Number.isFinite(n)) return;
      definirAno(/a\.?\s?c/.test(txt) && n > 0 ? -n : n);
    });
    let timerPlay = null;
    const play = view.querySelector('#globo-play');
    function pararPlay() { clearInterval(timerPlay); timerPlay = null; play.textContent = '▶'; }
    play.addEventListener('click', () => {
      if (timerPlay) return pararPlay();
      if (estado.ano >= T.ANO_MAX) definirAno(T.ANO_MIN);
      play.textContent = '❚❚';
      timerPlay = setInterval(() => {
        if (!document.body.contains(canvas) || estado.ano >= T.ANO_MAX) return pararPlay();
        definirAno(T.proximo(estado.ano, 1));
      }, 120);
    });

    const aoRedimensionar = () => { if (!document.body.contains(canvas)) return window.removeEventListener('resize', aoRedimensionar); medir(); pedirDesenho(); };
    window.addEventListener('resize', aoRedimensionar);
    medir();
    definirAno(estado.ano);
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.globo = { render, carregarDados };
})();
