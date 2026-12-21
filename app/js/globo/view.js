// Aba "Globo": a página inteira é o render 3D (o planeta, ou o Sistema Solar), com a linha do tempo
// flutuando embaixo e um bloco de texto à direita. Clicar num Estado, país, oceano, continente, evento ou
// planeta abre uma ficha com dados (Banco Mundial, NASA, textos do Eschool) e, com a chave da OpenRouter,
// clima, população, fauna, flora, economia, governo e política daquele lugar naquela época, gerados por IA.
(function () {
  const E = () => window.Eschool;
  const esc = s => E().md.esc(s);
  const LS_IA = 'eschool.globo.ia';
  const LS_ANO = 'eschool.globo.ano';
  const LS_OCEANOS = 'eschool.globo.oceanos';
  const LS_LIGACOES = 'eschool.globo.ligacoes';
  const LS_CORRENTES = 'eschool.globo.correntes';
  const LS_GRUPOS = 'eschool.globo.ligacoes.desligadas'; // categorias de ligação desligadas no filtro
  function lerGruposDesligados() { try { const v = JSON.parse(localStorage.getItem(LS_GRUPOS) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  const RAIO_TERRA_KM = 6371;

  let nomes = { nome: n => String(n || '').replace(/^\((.*)\)$/, '$1'), paisPt: p => (p && p.name) || '' };
  const limparNome = n => nomes.nome(n);

  let dadosPromise = null;
  function carregarDados() {
    if (!dadosPromise) {
      const json = url => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.json(); });
      dadosPromise = Promise.all([
        json('data/historia/fronteiras.json'), json('data/historia/eras.json'), json('data/historia/eventos.json'),
        json('data/historia/land-110m.json'), json('data/historia/countries-110m.json'),
        json('data/historia/oceanos-continentes.json'), json('data/historia/paises-dados.json'), json('data/historia/sistema-solar.json'),
        json('data/historia/paleo-merdith2021.json').catch(() => null),
        json('data/historia/ligacoes.json').catch(() => null),
      ]).then(([fronteiras, eras, eventos, land, paises, oc, paisesDados, solar, paleoDados, ligacoesDados]) => {
        const topojson = window.topojson;
        const acervo = E().globoFronteiras.criar(fronteiras, topojson);
        const terra = topojson.feature(land, land.objects.land);
        const paisesGeo = topojson.feature(paises, paises.objects.countries).features;
        const lista = E().data.countries || [];
        const infoPais = {};
        lista.forEach(c => { infoPais[c.id] = c; });
        paisesGeo.forEach(f => {
          f.info = infoPais['c' + f.id] || { name: f.properties.name };
          f.extra = paisesDados.paises['c' + f.id] || {};
        });
        eventos.eventos.forEach((ev, i) => { ev.id = i; });
        let regioes = null;
        try { regioes = new Intl.DisplayNames(['pt-BR'], { type: 'region' }); } catch (e) { regioes = null; }
        nomes = E().globoNomes.criar(lista, regioes);
        const d3 = window.d3;
        const paleo = paleoDados ? E().globoPaleo.criar(paleoDados, { geoArea: d3.geoArea, geoContains: d3.geoContains }) : null;
        const ligacoes = ligacoesDados && E().globoLigacoes ? E().globoLigacoes.criar(ligacoesDados, { geoDistance: d3.geoDistance, geoInterpolate: d3.geoInterpolate }) : null;
        return {
          paleo, ligacoes, regioesOceanos: E().globoOceanos.regioes(2),
          acervo, eras, eventos: eventos.eventos, terra, paisesGeo, oceanos: oc.oceanos, continentes: oc.continentes,
          corpos: solar.corpos, notaSolar: solar.nota,
        };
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
  const anoCurto = y => (y < 0 ? `${-y} a.C.` : String(y));
  const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  function grande(n) {
    if (n >= 1e12) return `${nf.format(n / 1e12)} trilhões`;
    if (n >= 1e9) return `${nf.format(n / 1e9)} bilhões`;
    if (n >= 1e6) return `${nf.format(n / 1e6)} milhões`;
    if (n >= 1e3) return `${nf.format(n / 1e3)} mil`;
    return nf.format(n);
  }
  function arredondar3(n) { const m = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 2)); return Math.round(n / m) * m; }
  function valorNoAno(serie, ano) {
    if (!serie) return null;
    const i = 1 + Math.round(ano) - serie[0];
    if (i < 1) return null;
    if (i >= serie.length) {
      for (let k = serie.length - 1; k >= 1; k--) if (serie[k] != null) return { valor: serie[k], ano: serie[0] + k - 1 };
      return null;
    }
    return serie[i] == null ? null : { valor: serie[i], ano: Math.round(ano) };
  }
  function lerCacheIA() { try { return JSON.parse(localStorage.getItem(LS_IA) || '{}'); } catch (e) { return {}; } }
  function salvarCacheIA(c) { try { localStorage.setItem(LS_IA, JSON.stringify(c)); } catch (e) { /* cheio */ } }
  const bandeiraUrl = info => (info && info.iso2 ? `assets/bandeiras/${info.iso2.toLowerCase()}.svg` : null);
  const dataPt = d => d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  // ---------- tela ----------
  async function render(view, anoRota) {
    const T = E().globoTempo;
    const anoSalvo = Number(localStorage.getItem(LS_ANO));
    const estado = {
      modo: 'terra',
      ano: Number.isFinite(anoRota) ? T.arredondar(anoRota) : (Number.isFinite(anoSalvo) && anoSalvo ? anoSalvo : 1500),
      rot: [-15, -20], escala: 1, continente: null, ativas: [], eventosJanela: [], hover: null, destaque: null,
      selecao: null, // ponto escolhido (lugar, evento, oceano, continente ou astro): fica até fechar ou escolher outro
      faixa: null,   // trecho da linha do tempo do ponto escolhido ({ id, rotulo, de, ate }), ou null para a história toda
      maMostrado: null, // milhões de anos atrás que os continentes estão mostrando (anima até o ano escolhido)
      girando: false, oceanos: localStorage.getItem(LS_OCEANOS) !== '0',
      // ligações e trajetos (rotas, viagens, migrações, clima) e, à parte, as correntes e os ventos
      ligacoes: localStorage.getItem(LS_LIGACOES) !== '0', correntes: localStorage.getItem(LS_CORRENTES) === '1',
      gruposDesligados: lerGruposDesligados(), // categorias do filtro de ligações que a pessoa desligou
      ligacoesJanela: [], hoverLigacao: null,
      // sistema solar
      data: new Date(), velocidade: 7, solarAz: -30, solarElev: 55, solarZoom: 1, tocandoSolar: true, hoverCorpo: null,
    };

    view.innerHTML = `
      <div class="globo-pagina" id="globo-pagina">
        <canvas id="globo-canvas" aria-label="Globo terrestre interativo"></canvas>
        <div class="globo-topo">
          <div class="globo-titulo-linha">
            <div class="globo-titulo">Globo da história</div>
            <div class="globo-modos" role="tablist">
              <button class="globo-modo ativo" data-modo="terra">🌍 Terra</button>
              <button class="globo-modo" data-modo="solar">☀️ Sistema solar</button>
            </div>
          </div>
          <div class="globo-filtros-barra" id="globo-filtros-barra">
            <button class="globo-filtros-botao" id="globo-filtros-botao" aria-expanded="false" aria-controls="globo-filtros" aria-haspopup="dialog"></button>
            <div class="globo-filtros-resumo" id="globo-filtros-resumo" aria-live="polite"></div>
          </div>
          <div class="globo-filtros-painel hidden" id="globo-filtros" role="dialog" aria-label="Filtros do globo"></div>
        </div>
        <div class="globo-controles">
          <button class="icon-btn" data-zoom="1.25" title="Aproximar">＋</button>
          <button class="icon-btn" data-zoom="0.8" title="Afastar">－</button>
          <button class="icon-btn" id="globo-girar" title="Girar sozinho">⟳</button>
        </div>
        <aside class="globo-painel" id="globo-painel"></aside>
        <div class="globo-tempo" id="globo-tempo">
          <div class="globo-tempo-topo">
            <button class="primary-btn globo-play" id="globo-play" title="Tocar a linha do tempo">▶</button>
            <div class="globo-ano" id="globo-ano"></div>
            <form id="globo-ir" class="globo-ir">
              <input id="globo-ir-input" type="text" inputmode="numeric" placeholder="Ir para o ano (ex.: -753 ou 1822)" />
              <button class="secondary-btn" type="submit">Ir</button>
            </form>
          </div>
          <div class="globo-faixa hidden" id="globo-faixa"></div>
          <div class="globo-trilho">
            <input type="range" id="globo-slider" min="0" max="10000" step="1" aria-label="Linha do tempo" />
            <div class="globo-marcas" id="globo-marcas"></div>
          </div>
          <div class="globo-atalhos" id="globo-atalhos"></div>
        </div>
        <div class="globo-tempo globo-solar-tempo hidden" id="globo-solar-tempo">
          <div class="globo-tempo-topo">
            <button class="primary-btn globo-play" id="solar-play" title="Pausar ou continuar">❚❚</button>
            <div class="globo-ano"><strong id="solar-data"></strong><span id="solar-nota"></span></div>
            <div class="globo-velocidades" id="solar-velocidades">
              ${[[1, '1 dia/s'], [7, '1 semana/s'], [30, '1 mês/s'], [365, '1 ano/s'], [3650, '10 anos/s']].map(([v, r]) =>
                `<button class="chip ${v === 7 ? 'chip-active' : ''}" data-vel="${v}">${r}</button>`).join('')}
              <button class="secondary-btn" id="solar-hoje">Hoje</button>
            </div>
          </div>
        </div>
        <div id="globo-aviso" class="globo-aviso hidden"></div>
        <div id="globo-tooltip" class="globo-tooltip hidden"></div>
        <div id="globo-carregando" class="globo-carregando">Carregando mapas históricos…</div>
      </div>
    `;

    const pagina = view.querySelector('#globo-pagina');
    const canvas = view.querySelector('#globo-canvas');
    const ctx = canvas.getContext('2d');
    const slider = view.querySelector('#globo-slider');
    const painel = view.querySelector('#globo-painel');
    const tooltip = view.querySelector('#globo-tooltip');
    const vivo = () => document.body.contains(canvas);

    const ATALHOS = [
      ['Formação da Terra', T.ANO_MIN], ['Primeira vida', -3480000000], ['Dinossauros', -150000000], ['Fim dos dinossauros', -66000000],
      ['Homo sapiens', -300000], ['Agricultura', -9500], ['Escrita', -3300], ['Roma e Han', 100], ['Islã e Tang', 750],
      ['Mongóis', 1279], ['Navegações', 1500], ['Revoluções', 1800], ['Guerras mundiais', 1942], ['Hoje', T.ANO_MAX],
    ];
    view.querySelector('#globo-atalhos').innerHTML = ATALHOS.map(([n, a]) => `<button class="chip" data-ano="${a}">${esc(n)}</button>`).join('');

    let dados;
    try {
      dados = await carregarDados();
    } catch (e) {
      view.querySelector('#globo-carregando').textContent = 'Não consegui carregar os mapas. Confira se o app está sendo servido por um servidor local (veja o README).';
      return;
    }
    if (!vivo()) return;
    view.querySelector('#globo-carregando').remove();
    const d3 = window.d3;
    const S = E().globoSolar;
    const oceanoEm = E().globoOceanos.oceanoEm;
    const CONTINENTES = [...dados.eras.continentes, 'Antártida'];
    const projecao = d3.geoOrthographic().clipAngle(90).precision(0.6);
    const caminho = d3.geoPath(projecao, ctx);
    const graticula = d3.geoGraticule10();
    let largura = 0, altura = 0, raioBase = 0, centroX = 0, centroY = 0, estrelas = [], largo = true, dprAtual = 1;
    // cópia do globo sem as ligações: os quadros da animação das ligações só redesenham a camada de cima
    const base = document.createElement('canvas');
    const bctx = base.getContext('2d');

    // ---------- filtros: um botão "Filtros" abre um painel com chaves de ligar e desligar ----------
    // Em cima do globo fica só o botão (com quantos filtros estão mudados) e, ao lado, o resumo do que
    // está filtrado, com um ✕ para desfazer cada coisa. O painel tem o continente, as camadas do mapa
    // e as sete categorias das ligações, cada uma com quantas aparecem perto da data.
    let filtrosAbertos = false, timerFiltros = null;
    // ao arrastar a linha do tempo, as contagens do painel aberto se atualizam sem redesenhar a cada ano
    function agendarFiltros() { clearTimeout(timerFiltros); timerFiltros = setTimeout(() => { if (vivo() && filtrosAbertos) renderFiltros(); }, 150); }
    const grupoIds = () => (dados.ligacoes ? Object.keys(dados.ligacoes.grupos) : []);
    function filtrosMudados() {
      let n = 0;
      if (estado.continente) n++;
      if (!estado.oceanos) n++;
      if (dados.ligacoes) {
        if (!estado.ligacoes) n++;
        if (estado.correntes) n++;
        if (estado.gruposDesligados.length) n++;
      }
      return n;
    }
    /** Quantas ligações de cada categoria aparecem perto da data (com o continente escolhido). */
    function contagemGrupos() {
      const conta = {};
      if (!dados.ligacoes) return conta;
      const itens = dados.ligacoes.noAno(estado.ano, T.janela(estado.ano), { padroes: estado.correntes, historicas: true, continente: estado.continente });
      for (const { lig } of itens) for (const g of lig.g) conta[g] = (conta[g] || 0) + 1;
      return conta;
    }
    const chave = ({ attr, ligado, titulo, texto, extra = '', desabilitado = false }) => `
      <button class="globo-switch${ligado ? ' ligado' : ''}" role="switch" aria-checked="${ligado}" ${attr}${desabilitado ? ' disabled' : ''}>
        <span class="globo-switch-texto"><strong>${titulo}</strong>${texto ? `<small>${texto}</small>` : ''}</span>
        ${extra}<span class="globo-switch-trilho" aria-hidden="true"><span></span></span>
      </button>`;
    function renderFiltros() {
      // guarda o foco do teclado para devolver depois de redesenhar o painel
      const foco = document.activeElement && view.contains(document.activeElement) ? document.activeElement : null;
      const marca = foco && ['data-filtro', 'data-oceanos', 'data-camada', 'data-grupo', 'data-grupos-todas', 'data-grupos-nenhuma', 'data-filtros-fechar', 'data-filtros-padrao']
        .map(a => (foco.hasAttribute(a) ? `[${a}${foco.getAttribute(a) ? `="${(window.CSS && CSS.escape) ? CSS.escape(foco.getAttribute(a)) : foco.getAttribute(a).replace(/["\\]/g, '\\$&')}"` : ''}]` : '')).find(Boolean);
      const n = filtrosMudados();
      view.querySelector('#globo-filtros-botao').innerHTML = `<span aria-hidden="true">☰</span> Filtros${n ? ` <span class="globo-filtros-conta" aria-label="${n} filtro${n > 1 ? 's' : ''} mudado${n > 1 ? 's' : ''}">${n}</span>` : ''}`;
      view.querySelector('#globo-filtros-botao').setAttribute('aria-expanded', String(filtrosAbertos));
      view.querySelector('#globo-filtros-botao').classList.toggle('ativo', filtrosAbertos);
      // resumo do que está filtrado, ao lado do botão
      const resumo = [];
      if (estado.continente) resumo.push(`<button class="globo-resumo-chip" data-filtro="" title="Voltar a todos os continentes">${esc(estado.continente)} <span aria-hidden="true">✕</span></button>`);
      if (dados.ligacoes && !estado.ligacoes) resumo.push(`<button class="globo-resumo-chip" data-camada="ligacoes" title="Mostrar as ligações de novo">Ligações escondidas <span aria-hidden="true">✕</span></button>`);
      else if (dados.ligacoes && estado.gruposDesligados.length) {
        const ligadas = grupoIds().filter(id => !estado.gruposDesligados.includes(id));
        const nomes = ligadas.length <= 2 ? ligadas.map(id => `${dados.ligacoes.grupos[id].icone} ${dados.ligacoes.grupos[id].nome}`).join(' e ') : `${ligadas.length} de ${grupoIds().length} categorias`;
        resumo.push(`<button class="globo-resumo-chip" data-grupos-todas title="Mostrar todas as categorias">${ligadas.length ? esc(nomes) : 'Nenhuma categoria'} <span aria-hidden="true">✕</span></button>`);
      }
      if (dados.ligacoes && estado.correntes) resumo.push(`<button class="globo-resumo-chip" data-camada="correntes" title="Esconder as correntes e os ventos">🌀 Correntes e ventos <span aria-hidden="true">✕</span></button>`);
      if (!estado.oceanos) resumo.push(`<button class="globo-resumo-chip" data-oceanos title="Mostrar os oceanos de novo">Oceanos escondidos <span aria-hidden="true">✕</span></button>`);
      view.querySelector('#globo-filtros-resumo').innerHTML = resumo.join('');

      const el = view.querySelector('#globo-filtros');
      el.classList.toggle('hidden', !filtrosAbertos);
      if (!filtrosAbertos) { el.innerHTML = ''; return; }
      const conta = contagemGrupos();
      const L = dados.ligacoes;
      const todasLigadas = !estado.gruposDesligados.length, nenhuma = L && estado.gruposDesligados.length >= grupoIds().length;
      el.innerHTML = `
        <div class="globo-filtros-cabeca">
          <strong>Filtros do globo</strong>
          <button class="globo-ficha-fechar" data-filtros-fechar title="Fechar (Esc)" aria-label="Fechar os filtros">✕</button>
        </div>
        <section class="globo-filtros-secao">
          <div class="globo-rotulo">Continente</div>
          <div class="globo-segmentos" role="radiogroup" aria-label="Continente">
            ${['', ...CONTINENTES].map(c => `<button class="globo-segmento${(estado.continente || '') === c ? ' ativo' : ''}" role="radio" aria-checked="${(estado.continente || '') === c}" data-filtro="${esc(c)}">${esc(c || 'Todos')}</button>`).join('')}
          </div>
        </section>
        <section class="globo-filtros-secao">
          <div class="globo-rotulo">No mapa</div>
          ${chave({ attr: 'data-oceanos', ligado: estado.oceanos, titulo: '🌊 Oceanos', texto: 'Nomes, cores e limites de cada oceano' })}
          ${L ? chave({ attr: 'data-camada="ligacoes"', ligado: estado.ligacoes, titulo: '↗ Ligações e trajetos', texto: 'Rotas, viagens, migrações, guerras, difusões e clima, com setas' }) : ''}
          ${L ? chave({ attr: 'data-camada="correntes"', ligado: estado.correntes, titulo: '🌀 Correntes e ventos', texto: 'As grandes correntes oceânicas e os ventos constantes' }) : ''}
        </section>
        ${L ? `<section class="globo-filtros-secao${estado.ligacoes ? '' : ' desligada'}">
          <div class="globo-filtros-linha">
            <div class="globo-rotulo">Categorias das ligações</div>
            <span class="globo-filtros-atalhos">
              <button class="link-btn" data-grupos-todas${todasLigadas || !estado.ligacoes ? ' disabled' : ''}>Todas</button>
              <button class="link-btn" data-grupos-nenhuma${nenhuma || !estado.ligacoes ? ' disabled' : ''}>Nenhuma</button>
            </span>
          </div>
          ${!estado.ligacoes ? '<p class="hint">Ligue "Ligações e trajetos" para escolher as categorias.</p>' : ''}
          ${Object.entries(L.grupos).map(([id, g]) => {
            const q = conta[id] || 0;
            return chave({ attr: `data-grupo="${esc(id)}"`, ligado: !estado.gruposDesligados.includes(id), titulo: `${esc(g.icone)} ${esc(g.nome)}`, texto: esc(g.texto),
              extra: `<span class="globo-switch-conta${q ? '' : ' zero'}" title="${q} perto desta data">${q}</span>`, desabilitado: !estado.ligacoes });
          }).join('')}
          <p class="globo-filtros-nota">O número diz quantas ligações de cada categoria aparecem perto de ${esc(T.formatar(estado.ano))}. Uma ligação pode estar em mais de uma categoria.</p>
        </section>` : ''}
        ${filtrosMudados() ? '<button class="secondary-btn globo-filtros-padrao" data-filtros-padrao>Voltar ao padrão</button>' : ''}`;
      if (marca) { const alvo = view.querySelector(marca); if (alvo) alvo.focus(); }
    }
    function abrirFiltros(abrir) {
      filtrosAbertos = abrir;
      renderFiltros();
      if (abrir) { const b = view.querySelector('#globo-filtros [data-filtro][aria-checked="true"]'); if (b) b.focus(); }
      else view.querySelector('#globo-filtros-botao').focus();
    }

    function medir() {
      largo = window.innerWidth > 900;
      const barra = document.querySelector('.topbar');
      if (barra) pagina.style.setProperty('--globo-topo', Math.max(0, Math.round(barra.getBoundingClientRect().bottom)) + 'px');
      const r = pagina.getBoundingClientRect();
      largura = Math.max(300, r.width || 0);
      altura = largo ? Math.max(420, r.height || 0) : Math.max(420, Math.round(window.innerHeight * 0.7));
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(largura * dpr); canvas.height = Math.round(altura * dpr);
      canvas.style.width = largura + 'px'; canvas.style.height = altura + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dprAtual = dpr;
      base.width = canvas.width; base.height = canvas.height;
      // área livre: à esquerda do painel de texto, entre o topo e a linha do tempo
      const larguraLivre = largo ? largura - 400 : largura;
      const topo = largo ? 96 : 110;
      const baixo = largo ? 200 : 10;
      centroX = larguraLivre / 2;
      centroY = topo + (altura - topo - baixo) / 2;
      raioBase = Math.max(110, Math.min(larguraLivre / 2, (altura - topo - baixo) / 2) - 14);
      let semente = 7;
      const aleatorio = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
      estrelas = Array.from({ length: Math.round(largura * altura / 3500) }, () =>
        [aleatorio() * largura, aleatorio() * altura, aleatorio() * 1.2 + 0.3, aleatorio() * 0.6 + 0.2]);
    }

    function desenharFundo() {
      const g = ctx.createRadialGradient(centroX, centroY, 0, centroX, centroY, Math.max(largura, altura));
      g.addColorStop(0, '#111a33'); g.addColorStop(1, '#03060f');
      ctx.fillStyle = g; ctx.fillRect(0, 0, largura, altura);
      ctx.fillStyle = '#fff';
      for (const [x, y, r, a] of estrelas) { ctx.globalAlpha = a; ctx.fillRect(x, y, r, r); }
      ctx.globalAlpha = 1;
    }

    let pedidoDesenho = false;
    function pedirDesenho() {
      if (pedidoDesenho) return;
      pedidoDesenho = true;
      requestAnimationFrame(() => { pedidoDesenho = false; desenhar(); });
    }
    let ultimoDesenho = 0;
    function desenhar() {
      if (!vivo()) return;
      desenharFundo();
      if (estado.modo === 'solar') return desenharSolar();
      desenharTerra();
      bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, base.width, base.height); bctx.drawImage(canvas, 0, 0);
      const agora = performance.now();
      desenharLigacoes(agora);
      desenharTerraTopo();
      ultimoDesenho = agora;
      animarLigacoes();
    }
    /** Quadro da animação das ligações: o globo guardado mais a camada de cima, sem refazer o mapa. */
    function redesenharCamada(agora) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(dprAtual, 0, 0, dprAtual, 0, 0);
      desenharLigacoes(agora);
      desenharTerraTopo();
    }

    // ---------- Terra ----------
    function entidadeVisivel(e) { return !estado.continente || e.continente === estado.continente; }
    function eventoVisivel(ev) { return !estado.continente || ev.c === estado.continente || ev.c === 'Global'; }

    function desenharTerra() {
      const r = raioBase * estado.escala;
      projecao.scale(r).translate([centroX, centroY]).rotate([estado.rot[0], estado.rot[1]]);
      const cx = centroX, cy = centroY;
      const profundo = estado.ano < -10000;
      const semEstados = estado.ano < dados.acervo.primeiroAno;

      const halo = ctx.createRadialGradient(cx, cy, r * 0.98, cx, cy, r * 1.09);
      halo.addColorStop(0, 'rgba(120,170,255,0.45)'); halo.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.09, 0, 2 * Math.PI); ctx.fillStyle = halo; ctx.fill();

      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, profundo ? '#3b6f8f' : '#4f8fcf');
      g.addColorStop(1, profundo ? '#13324a' : '#173f72');
      ctx.beginPath(); caminho({ type: 'Sphere' }); ctx.fillStyle = g; ctx.fill();
      desenharOceanos();
      ctx.beginPath(); caminho(graticula); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 0.6; ctx.stroke();

      // terra: o litoral de hoje e, no tempo profundo, os continentes na posição da época (deriva)
      const ma = maAtual();
      const w = pesoPaleo(ma);
      if (w < 1) {
        ctx.globalAlpha = 1 - w;
        ctx.beginPath(); caminho(dados.terra);
        ctx.fillStyle = profundo ? 'rgba(196,178,140,0.6)' : (semEstados ? '#cdbf9c' : '#d9d2bd');
        ctx.fill();
        ctx.strokeStyle = 'rgba(60,50,30,0.35)'; ctx.lineWidth = 0.5; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (w > 0) {
        ctx.globalAlpha = w * dados.paleo.opacidade(ma);
        ctx.beginPath(); caminho(dados.paleo.geometria(ma));
        ctx.fillStyle = 'rgba(196,178,140,0.72)'; ctx.fill();
        ctx.strokeStyle = 'rgba(60,50,30,0.16)'; ctx.lineWidth = 0.4; ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // filtro de continente: escurece a terra dos outros continentes
      if (estado.continente) {
        if (w < 0.5) {
          ctx.beginPath();
          for (const f of dados.paisesGeo) if (f.info.continent !== estado.continente) caminho(f);
        } else {
          ctx.beginPath();
          for (const x of dados.paleo.pecasEm(ma)) if (continenteDaPeca(x.peca) !== estado.continente) caminho(x.feature);
          ctx.globalAlpha = dados.paleo.opacidade(ma);
        }
        ctx.fillStyle = 'rgba(15,23,42,0.5)'; ctx.fill(); ctx.globalAlpha = 1;
      }

      for (const e of estado.ativas) {
        if (!entidadeVisivel(e)) continue;
        const f = dados.acervo.feature(e);
        if (!f.geometry) continue;
        ctx.beginPath(); caminho(f);
        ctx.globalAlpha = 0.8; ctx.fillStyle = cor(e.nome); ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.6; ctx.stroke();
      }
      const contorno = (f, w, c, tracejado) => {
        if (!f) return;
        ctx.beginPath(); caminho(f);
        if (tracejado) ctx.setLineDash([4, 3]);
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([]);
      };
      if (estado.hover) contorno(dados.acervo.feature(estado.hover), 1.6, 'rgba(15,23,42,0.7)');
      if (estado.destaque?.entidade) contorno(dados.acervo.feature(estado.destaque.entidade), 2.6, '#0f172a');
      if (estado.destaque?.peca) {
        const x = dados.paleo.pecasEm(ma).find(p => p.peca === estado.destaque.peca);
        if (x) contorno(x.feature, 1.6, '#0f172a', true);
      } else if (estado.destaque?.pais) contorno(estado.destaque.pais, 1.6, '#0f172a', true);

      const s = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.2, cx, cy, r * 1.02);
      s.addColorStop(0, 'rgba(255,255,255,0.10)'); s.addColorStop(0.7, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.38)');
      ctx.beginPath(); caminho({ type: 'Sphere' }); ctx.fillStyle = s; ctx.fill();

      const centro = [-estado.rot[0], -estado.rot[1]];
      const visivel = p => d3.geoDistance(p, centro) < Math.PI / 2 - 0.12;
      if (estado.oceanos) {
        ctx.font = 'italic 500 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const o of dados.oceanos) for (const p of o.rotulos) {
          if (!visivel(p)) continue;
          const [x, y] = projecao(p);
          ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.fillText(o.nome.replace(/^Oceano /, ''), x, y);
        }
      }
      if (estado.ativas.length) desenharRotulos(centro);
    }

    /** O que fica por cima de tudo: os pontos dos eventos, o ponto escolhido e a borda do globo. */
    function desenharTerraTopo() {
      const centro = [-estado.rot[0], -estado.rot[1]];
      for (const ev of estado.eventosJanela) {
        if (ev.la == null || !eventoVisivel(ev)) continue;
        const pos = posEvento(ev);
        if (d3.geoDistance(pos, centro) > Math.PI / 2 - 0.02) continue;
        const [x, y] = projecao(pos);
        const sel = estado.destaque?.evento === ev;
        ctx.beginPath(); ctx.arc(x, y, sel ? 7 : 5, 0, 2 * Math.PI);
        ctx.fillStyle = sel ? '#f59e0b' : '#ef4444'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      const marca = posSelecao();
      if (marca && d3.geoDistance(marca, centro) < Math.PI / 2 - 0.02) {
        const [x, y] = projecao(marca);
        ctx.beginPath(); ctx.arc(x, y, 11, 0, 2 * Math.PI);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,23,42,0.55)'; ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = '#f59e0b'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 2 * Math.PI); ctx.fillStyle = '#f59e0b'; ctx.fill();
        ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      ctx.beginPath(); caminho({ type: 'Sphere' }); ctx.strokeStyle = 'rgba(15,23,42,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }

    // cada oceano com sua cor quando o filtro Oceanos está ligado, e o oceano escolhido em destaque
    // (no tempo profundo os oceanos de hoje não existiam, então não pinta)
    const CORES_OCEANOS = { pacifico: '96,165,250', atlantico: '34,211,238', indico: '52,211,153', artico: '224,242,254', austral: '165,180,252', caspio: '252,211,77' };
    function desenharOceanos() {
      const w = pesoPaleo(maAtual());
      if (w >= 0.5 || !dados.regioesOceanos) return;
      const escolhido = estado.destaque?.oceano;
      if (!estado.oceanos && !escolhido) return;
      const k = 1 - 2 * w;
      for (const [id, coords] of Object.entries(dados.regioesOceanos.regioes)) {
        const sel = escolhido && escolhido.id === id;
        if (!estado.oceanos && !sel) continue;
        ctx.beginPath(); caminho({ type: 'MultiPolygon', coordinates: coords });
        ctx.fillStyle = `rgba(${CORES_OCEANOS[id] || '125,211,252'},${(sel ? 0.34 : escolhido ? 0.1 : 0.18) * k})`; ctx.fill();
      }
      if (estado.oceanos) {
        ctx.beginPath(); caminho({ type: 'MultiLineString', coordinates: dados.regioesOceanos.limites });
        ctx.setLineDash([3, 3]); ctx.strokeStyle = `rgba(255,255,255,${0.45 * k})`; ctx.lineWidth = 0.8; ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // ---------- ligações e trajetos (rotas, viagens, migrações, clima, correntes e ventos) ----------
    // Cada ligação é um traço com casca escura (para aparecer no mar e na terra), seta no fim de cada
    // trecho e um ícone. As que acontecem no ano mostrado ganham movimento discreto: um ponto que anda
    // pelo trajeto, o traço das correntes correndo no sentido da água, o furacão andando pela trilha e
    // um pulso no lugar de origem. Com "menos movimento" ligado no aparelho, fica tudo parado.
    const CASCA = 'rgba(8,13,28,0.62)';
    const TRACOS = { migracao: [1, 6], 'corrente-quente': [9, 6], 'corrente-fria': [9, 6], vento: [3, 7] };
    let telaLigacoes = []; // onde cada ligação ficou na tela, para o hover e o clique
    function atualizarLigacoes() {
      estado.ligacoesJanela = dados.ligacoes
        ? dados.ligacoes.noAno(estado.ano, T.janela(estado.ano), { padroes: estado.correntes, historicas: estado.ligacoes, continente: estado.continente, grupos: gruposLigados() })
        : [];
    }
    /** Categorias ligadas no filtro, ou null quando estão todas (mostra tudo). */
    function gruposLigados() {
      if (!dados.ligacoes || !estado.gruposDesligados.length) return null;
      return Object.keys(dados.ligacoes.grupos).filter(id => !estado.gruposDesligados.includes(id));
    }
    /** Ligações em destaque: a escolhida, ou as ligadas ao evento escolhido. */
    function ligacoesFoco() {
      const sel = estado.selecao;
      if (!sel || !dados.ligacoes) return [];
      if (sel.tipo === 'ligacao') return [sel.lig];
      if (sel.tipo === 'evento') return dados.ligacoes.porEvento(sel.ev.t);
      return [];
    }
    function ligacoesParaDesenhar() {
      // no tempo profundo os continentes estavam em outro lugar: os trajetos de hoje não fazem sentido
      if (!dados.ligacoes || estado.modo !== 'terra' || pesoPaleo(maAtual()) > 0) return [];
      const lista = estado.ligacoesJanela.slice();
      for (const l of ligacoesFoco()) if (!lista.some(x => x.lig === l)) lista.push({ lig: l, ativa: estado.ano >= l.de && estado.ano <= l.ate });
      return lista;
    }
    function seta(x, y, ang, tam, corSeta) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(tam * 0.55, 0); ctx.lineTo(-tam * 0.6, tam * 0.55); ctx.lineTo(-tam * 0.3, 0); ctx.lineTo(-tam * 0.6, -tam * 0.55); ctx.closePath();
      ctx.setLineDash([]); ctx.lineWidth = 2.2; ctx.strokeStyle = CASCA; ctx.stroke();
      ctx.fillStyle = corSeta; ctx.fill();
      ctx.restore();
    }
    function emojiEm(x, y, emoji, corBorda, raio = 11, giro = 0) {
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, raio, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(8,13,28,0.78)'; ctx.fill();
      ctx.setLineDash([]); ctx.lineWidth = 1.5; ctx.strokeStyle = corBorda; ctx.stroke();
      ctx.translate(x, y); if (giro) ctx.rotate(giro);
      ctx.font = `${Math.round(raio * 1.15)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = Math.min(1, ctx.globalAlpha + 0.2);
      ctx.fillText(emoji, 0, 1);
      ctx.restore();
    }
    function desenharLigacoes(agora) {
      telaLigacoes = [];
      const itens = ligacoesParaDesenhar();
      if (!itens.length) return;
      const L = dados.ligacoes;
      const centro = [-estado.rot[0], -estado.rot[1]];
      const ve = p => d3.geoDistance(p, centro) < Math.PI / 2 - 0.03;
      const foco = ligacoesFoco();
      const anim = !reduzirMovimento;
      const t = agora / 1000;
      // as apagadas por baixo; a escolhida e a do mouse por cima
      const peso = x => (foco.includes(x.lig) ? 3 : estado.hoverLigacao === x.lig ? 2 : x.ativa && !x.lig.padrao ? 1 : 0);
      const ordem = itens.slice().sort((a, b) => peso(a) - peso(b));
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const rotulos = [];
      for (const { lig, ativa } of ordem) {
        const emFoco = foco.includes(lig), hover = estado.hoverLigacao === lig;
        let alfa = lig.padrao ? 0.7 : ativa ? 0.95 : 0.42;
        if (foco.length && !emFoco) alfa *= 0.35;
        if (emFoco || hover) alfa = 1;
        const w = emFoco ? 3.2 : hover ? 2.8 : lig.padrao ? 1.7 : ativa ? 2.2 : 1.5;
        const vivoAgora = anim && (ativa || emFoco);
        ctx.globalAlpha = alfa;
        const traco = TRACOS[lig.k] || null;
        const somaTraco = traco ? traco[0] + traco[1] : 1;
        ctx.setLineDash(traco || []);
        ctx.lineDashOffset = traco && vivoAgora ? -((t * (lig.padrao ? 9 : 14)) % somaTraco) : 0;
        ctx.beginPath(); caminho({ type: 'MultiLineString', coordinates: lig.amostras.map(a => a.pontos) });
        ctx.strokeStyle = CASCA; ctx.lineWidth = w + 2.4; ctx.stroke();
        ctx.strokeStyle = lig.cor; ctx.lineWidth = w; ctx.stroke();
        ctx.setLineDash([]);

        const info = { lig, linhas: [], icone: null };
        lig.amostras.forEach((am, k) => {
          // a linha na tela (só a parte da frente do globo), para o mouse
          let linha = [];
          for (const p of am.pontos) {
            if (ve(p)) linha.push(projecao(p));
            else if (linha.length) { info.linhas.push(linha); linha = []; }
          }
          if (linha.length) info.linhas.push(linha);
          // setas: no fim de cada trecho (e no começo, se é de ida e volta); nas correntes e ventos, e com
          // menos movimento, também no meio, para mostrar o sentido
          const d = Math.min(0.08, 0.05 / Math.max(0.05, am.total));
          const pontas = [[1, 1 - d]];
          if (lig.sentido === 'ida-volta') pontas.push([0, d]);
          if (lig.padrao) pontas.push([0.5, 0.5 - d], [0.25, 0.25 - d], [0.75, 0.75 - d]);
          else if (!anim && am.total > 0.2) pontas.push([0.5, 0.5 - d]);
          for (const [f, f0] of pontas) {
            const p1 = L.pontoEm(am, f), p0 = L.pontoEm(am, f0);
            if (!ve(p1) || !ve(p0)) continue;
            const [x1, y1] = projecao(p1), [x0, y0] = projecao(p0);
            if (Math.hypot(x1 - x0, y1 - y0) < 0.5) continue;
            seta(x1, y1, Math.atan2(y1 - y0, x1 - x0), 7 + w * 1.6, lig.cor);
          }
          // o que anda pelo trajeto
          if (vivoAgora && !lig.padrao && !lig.movel && am.total > 0) {
            const dur = 3 + am.total * 2.2;
            let f = ((t / dur) + k * 0.37 + lig.n * 0.11) % 1;
            if (lig.sentido === 'ida-volta') f = f < 0.5 ? f * 2 : 2 - f * 2;
            const p = L.pontoEm(am, f);
            if (ve(p)) {
              const [x, y] = projecao(p);
              ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 2 * Math.PI);
              ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = lig.cor; ctx.stroke();
            }
          }
        });

        // ícone: no meio do trajeto; o furacão anda pela trilha (e gira devagar)
        if (!lig.padrao && (ativa || emFoco || hover)) {
          let pos = lig.meio, giro = 0;
          if (lig.movel && vivoAgora) {
            const am = lig.amostras[0];
            pos = L.pontoEm(am, (t / (4 + am.total * 6)) % 1);
            giro = -t * 2.2;
          }
          if (ve(pos)) {
            const [x, y] = projecao(pos);
            emojiEm(x, y, lig.i || '•', lig.cor, emFoco ? 13 : 11, giro);
            info.icone = [x, y];
          }
        }
        // pulso no lugar de onde o efeito se espalha (vulcão, acidente, foco de doença)
        if (lig.foco && (ativa || emFoco) && ve(lig.foco)) {
          const [x, y] = projecao(lig.foco);
          ctx.setLineDash([]);
          if (anim) {
            for (const fase of [0, 0.5]) {
              const ph = ((t / 2.4) + fase) % 1;
              ctx.globalAlpha = alfa * (1 - ph) * 0.9;
              ctx.beginPath(); ctx.arc(x, y, 5 + ph * 22, 0, 2 * Math.PI);
              ctx.lineWidth = 2; ctx.strokeStyle = lig.cor; ctx.stroke();
            }
          } else {
            ctx.globalAlpha = alfa * 0.8;
            for (const r of [7, 13]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.lineWidth = 1.6; ctx.strokeStyle = lig.cor; ctx.stroke(); }
          }
          ctx.globalAlpha = alfa;
        }
        // trajeto escolhido: os pontos do caminho com os nomes
        if (emFoco) for (const pa of lig.paradas) if (ve(pa.pos)) rotulos.push({ ...pa, cor: lig.cor });
        telaLigacoes.push(info);
      }
      ctx.globalAlpha = 1;
      if (rotulos.length) {
        ctx.font = '600 11px -apple-system, Segoe UI, Roboto, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        const usados = [];
        for (const r of rotulos) {
          const [x, y] = projecao(r.pos);
          ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 2 * Math.PI);
          ctx.fillStyle = r.cor; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#0f172a'; ctx.stroke();
          const wTexto = ctx.measureText(r.nome).width;
          const caixa = [x + 6, y - 8, x + 10 + wTexto, y + 8];
          if (usados.some(u => !(caixa[2] < u[0] || caixa[0] > u[2] || caixa[3] < u[1] || caixa[1] > u[3]))) continue;
          usados.push(caixa);
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,13,28,0.85)'; ctx.strokeText(r.nome, x + 8, y);
          ctx.fillStyle = '#f8fafc'; ctx.fillText(r.nome, x + 8, y);
        }
      }
      ctx.restore();
    }
    /** A ligação embaixo do mouse (ícone primeiro, depois o traço), ou null. */
    function ligacaoEm(x, y) {
      for (let i = telaLigacoes.length - 1; i >= 0; i--) {
        const c = telaLigacoes[i].icone;
        if (c && Math.hypot(c[0] - x, c[1] - y) < 13) return telaLigacoes[i].lig;
      }
      let melhor = null, menor = 6;
      for (let i = telaLigacoes.length - 1; i >= 0; i--) {
        for (const linha of telaLigacoes[i].linhas) for (let k = 1; k < linha.length; k++) {
          const [ax, ay] = linha[k - 1], [bx, by] = linha[k];
          const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
          const u = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
          const d = Math.hypot(x - (ax + u * dx), y - (ay + u * dy));
          if (d < menor) { menor = d; melhor = telaLigacoes[i].lig; }
        }
      }
      return melhor;
    }
    // laço da animação: ~30 quadros por segundo, só enquanto há algo com movimento na tela
    let quadroLigacoes = null, ultimoQuadroLigacoes = 0;
    function precisaAnimar() {
      if (reduzirMovimento || !vivo() || estado.modo !== 'terra') return false;
      const foco = ligacoesFoco();
      return ligacoesParaDesenhar().some(x => x.ativa || foco.includes(x.lig));
    }
    function animarLigacoes() {
      if (quadroLigacoes || !precisaAnimar()) return;
      const passo = agora => {
        quadroLigacoes = null;
        if (!precisaAnimar()) return;
        // se o globo acabou de ser desenhado inteiro (girando, arrastando), este quadro já está feito
        if (agora - ultimoQuadroLigacoes >= 33 && agora - ultimoDesenho > 25) { ultimoQuadroLigacoes = agora; redesenharCamada(agora); }
        quadroLigacoes = requestAnimationFrame(passo);
      };
      quadroLigacoes = requestAnimationFrame(passo);
    }
    const periodoLigacao = l => (l.padrao ? 'Padrão do clima' : l.de === l.ate ? anoCurto(l.de) : `${anoCurto(l.de)} a ${anoCurto(l.ate)}`);

    // ---------- deriva dos continentes ----------
    const reduzirMovimento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maDoAno = y => Math.max(0, (T.PRESENTE - y) / 1e6);
    /** Milhões de anos atrás que o globo mostra agora (corre atrás do ano escolhido, para a transição ser suave). */
    function maAtual() { return estado.maMostrado == null ? maDoAno(estado.ano) : estado.maMostrado; }
    function pesoPaleo(ma) { return dados.paleo ? E().globoPaleo.peso(ma) : 0; }
    const modoPaleo = () => pesoPaleo(maAtual()) >= 0.5;
    /** Onde o evento estava na época mostrada (os eventos antigos andam junto com o continente). */
    function posEvento(ev) {
      const ma = maAtual();
      return pesoPaleo(ma) > 0 ? dados.paleo.posicaoEvento(ev, ma) : [ev.lo, ev.la];
    }
    let animacaoDeriva = null, ultimoQuadroDeriva = 0;
    function acompanharAno() {
      const alvo = maDoAno(estado.ano);
      const atual = estado.maMostrado;
      // sem animação quando não há deriva visível nos dois lados, ou se a pessoa pediu menos movimento
      if (atual == null || reduzirMovimento || (pesoPaleo(alvo) === 0 && pesoPaleo(atual) === 0)) {
        estado.maMostrado = alvo; cancelAnimationFrame(animacaoDeriva); animacaoDeriva = null; return;
      }
      if (animacaoDeriva) return;
      ultimoQuadroDeriva = performance.now();
      const passo = agora => {
        if (!vivo()) return;
        const alvoAgora = maDoAno(estado.ano);
        const dt = Math.min(100, agora - ultimoQuadroDeriva); ultimoQuadroDeriva = agora;
        // aproxima em escala logarítmica, como a linha do tempo: um salto de 1 bilhão de anos leva ~0,8 s
        const de = Math.log(1 + estado.maMostrado), para = Math.log(1 + alvoAgora);
        const k = 1 - Math.exp(-dt / 160);
        const novo = de + (para - de) * k;
        estado.maMostrado = Math.abs(para - novo) < 0.0005 ? alvoAgora : Math.exp(novo) - 1;
        desenhar();
        if (estado.maMostrado !== alvoAgora) animacaoDeriva = requestAnimationFrame(passo);
        else animacaoDeriva = null;
      };
      animacaoDeriva = requestAnimationFrame(passo);
    }
    // continente (de hoje) de cada pedaço, para o filtro: calculado só quando o filtro é usado no tempo profundo
    const continentes = new Map();
    let caixasPaises = null;
    function continenteDaPeca(peca) {
      if (continentes.has(peca)) return continentes.get(peca);
      if (!caixasPaises) caixasPaises = dados.paisesGeo.map(f => [f, d3.geoBounds(f)]);
      const c = d3.geoCentroid({ type: 'Polygon', coordinates: [peca.hoje] });
      const dentro = ([lon, lat], [[x0, y0], [x1, y1]]) => lat >= y0 - 1 && lat <= y1 + 1 && (x0 <= x1 ? lon >= x0 - 1 && lon <= x1 + 1 : lon >= x0 - 1 || lon <= x1 + 1);
      let pais = null;
      for (const [f, b] of caixasPaises) if (dentro(c, b) && d3.geoContains(f, c)) { pais = f; break; }
      // pedaço fora de qualquer país (ilha pequena, terreno que hoje está no mar): o país mais perto
      if (!pais) {
        let menor = Infinity;
        for (const [f, b] of caixasPaises) {
          const dist = d3.geoDistance(c, [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2]);
          if (dist < menor) { menor = dist; pais = f; }
        }
      }
      const nome = pais ? pais.info.continent : null;
      continentes.set(peca, nome);
      return nome;
    }
    /** O que há num ponto do globo na época mostrada: pedaço de continente (e onde fica hoje) ou mar. */
    function lugarAntigo(p) {
      const achado = dados.paleo.noPonto(p, maAtual());
      if (!achado) return null;
      return { ...achado, pais: paisEm(achado.hoje) };
    }
    const latitudeTexto = lat => `cerca de ${Math.round(Math.abs(lat))}° ${lat >= 0 ? 'N' : 'S'}`;

    function desenharRotulos(centro) {
      const candidatos = [];
      for (const e of estado.ativas) {
        if (!entidadeVisivel(e) || d3.geoDistance(e.centro, centro) > Math.PI / 2 - 0.15) continue;
        const a = caminho.area(dados.acervo.feature(e));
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

    // ---------- Sistema Solar ----------
    const corpos = dados.corpos;
    const planetas = corpos.filter(c => c.orbita);
    // distâncias comprimidas (raiz quadrada da distância em UA) para caber de Mercúrio a Netuno na tela
    function comprimir(p) {
      const r = Math.hypot(p.x, p.y, p.z);
      if (!r) return p;
      const k = Math.sqrt(r) / r;
      return { x: p.x * k, y: p.y * k, z: p.z * k };
    }
    function projetarSolar(p) {
      const q = comprimir(p);
      const az = estado.solarAz * Math.PI / 180, el = estado.solarElev * Math.PI / 180;
      const x1 = q.x * Math.cos(az) - q.y * Math.sin(az);
      const y1 = q.x * Math.sin(az) + q.y * Math.cos(az);
      const meia = Math.min(largo ? largura - 400 : largura, altura - (largo ? 180 : 40)) / 2 - 20;
      const escala = meia / Math.sqrt(30.5) * estado.solarZoom;
      return { x: centroX + x1 * escala, y: centroY + (y1 * Math.sin(el) - q.z * Math.cos(el)) * escala, profundidade: y1 * Math.cos(el) + q.z * Math.sin(el) };
    }
    const raioTela = c => (c.id === 'sol' ? 16 : 2.5 + 2.3 * Math.log2(c.raio_km / 1800)) * Math.sqrt(estado.solarZoom);
    let posicoesSolares = [];

    function desenharSolar() {
      const data = estado.data;
      for (const c of planetas) {
        const pts = S.orbitaCompleta(c.orbita, data, 160).map(projetarSolar);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        const sel = estado.destaque?.corpo === c;
        ctx.strokeStyle = sel ? 'rgba(250,204,21,0.85)' : 'rgba(148,163,184,0.35)';
        ctx.lineWidth = sel ? 1.6 : 1; ctx.stroke();
      }
      const sol = corpos.find(c => c.id === 'sol');
      posicoesSolares = [{ corpo: sol, ...projetarSolar({ x: 0, y: 0, z: 0 }), r: raioTela(sol) }];
      for (const c of planetas) posicoesSolares.push({ corpo: c, ...projetarSolar(S.posicao(c.orbita, data)), r: raioTela(c) });
      posicoesSolares.sort((a, b) => a.profundidade - b.profundidade);
      ctx.font = '600 12px -apple-system, Segoe UI, Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const p of posicoesSolares) {
        const c = p.corpo;
        if (c.id === 'sol') {
          const brilho = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
          brilho.addColorStop(0, 'rgba(253,224,71,0.9)'); brilho.addColorStop(0.35, 'rgba(251,191,36,0.35)'); brilho.addColorStop(1, 'rgba(251,191,36,0)');
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, 2 * Math.PI); ctx.fillStyle = brilho; ctx.fill();
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 2 * Math.PI); ctx.fillStyle = c.cor; ctx.fill();
        } else {
          if (c.aneis) {
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, p.r * 2.2, p.r * 2.2 * Math.max(0.15, Math.sin(estado.solarElev * Math.PI / 180) * 0.45), -0.35, 0, 2 * Math.PI);
            ctx.strokeStyle = c.id === 'saturno' ? 'rgba(232,210,154,0.85)' : 'rgba(200,220,230,0.35)';
            ctx.lineWidth = c.id === 'saturno' ? Math.max(1.5, p.r * 0.45) : 1; ctx.stroke();
          }
          const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, c.cor); g.addColorStop(1, '#0b1020');
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 2 * Math.PI); ctx.fillStyle = g; ctx.fill();
        }
        if (estado.destaque?.corpo === c || estado.hoverCorpo === c) {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 4, 0, 2 * Math.PI); ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.fillStyle = 'rgba(226,232,240,0.95)'; ctx.fillText(c.nome, p.x, p.y + p.r + 5);
      }
      view.querySelector('#solar-data').textContent = dataPt(data);
      const ano = data.getUTCFullYear();
      view.querySelector('#solar-nota').textContent = ano < 1800 || ano > 2050
        ? 'Fora de 1800–2050 as posições são aproximadas'
        : 'Posições nesta data · distâncias e tamanhos fora de escala';
    }

    let ultimoQuadro = 0;
    function animarSolar(agora) {
      if (!vivo() || estado.modo !== 'solar') return;
      if (estado.tocandoSolar && ultimoQuadro) {
        const dt = Math.min(0.1, (agora - ultimoQuadro) / 1000);
        estado.data = new Date(estado.data.getTime() + dt * estado.velocidade * 86400000);
      }
      ultimoQuadro = agora;
      desenhar();
      requestAnimationFrame(animarSolar);
    }

    function trocarModo(modo) {
      estado.modo = modo;
      estado.selecao = null; estado.faixa = null; fichaAtual = null;
      estado.destaque = null;
      renderMarcas();
      pararPlay();
      pagina.classList.toggle('modo-solar', modo === 'solar');
      view.querySelectorAll('[data-modo]').forEach(b => b.classList.toggle('ativo', b.dataset.modo === modo));
      view.querySelector('#globo-tempo').classList.toggle('hidden', modo === 'solar');
      view.querySelector('#globo-solar-tempo').classList.toggle('hidden', modo !== 'solar');
      view.querySelector('#globo-filtros-barra').classList.toggle('hidden', modo === 'solar');
      if (modo === 'solar' && filtrosAbertos) { filtrosAbertos = false; renderFiltros(); }
      view.querySelector('#globo-girar').classList.toggle('hidden', modo === 'solar');
      if (modo === 'solar') {
        view.querySelector('#globo-aviso').classList.add('hidden');
        ultimoQuadro = 0; requestAnimationFrame(animarSolar); renderPainelSolar();
      } else definirAno(estado.ano);
    }

    // ---------- linha do tempo (inteira ou só o trecho do ponto escolhido) ----------
    function limitesFaixa() {
      if (!estado.faixa) return [0, 1];
      return [T.posicaoDe(estado.faixa.de), T.posicaoDe(estado.faixa.ate)];
    }
    /** Ano numa posição v (0 a 1) do controle deslizante. */
    function anoDaPos(v) {
      const [p0, p1] = limitesFaixa();
      return T.anoEm(p0 + Math.min(1, Math.max(0, v)) * (p1 - p0));
    }
    /** Posição (0 a 1) de um ano no controle deslizante. */
    function posDoAno(y) {
      const [p0, p1] = limitesFaixa();
      return Math.min(1, Math.max(0, (T.posicaoDe(y) - p0) / Math.max(1e-9, p1 - p0)));
    }
    const anoMin = () => (estado.faixa ? estado.faixa.de : T.ANO_MIN);
    const anoMax = () => (estado.faixa ? estado.faixa.ate : T.ANO_MAX);
    /** Próximo ano ao tocar ou usar as setas: cerca de 0,2% da barra (ou 0,4% do trecho do ponto). */
    function proximoAno(y, sentido = 1) {
      if (!estado.faixa) return T.proximo(y, sentido);
      let n = anoDaPos(posDoAno(y) + sentido * 0.004);
      if (n === y) n = T.arredondar(y + sentido);
      return Math.min(anoMax(), Math.max(anoMin(), n));
    }
    function renderMarcas() {
      const marcas = view.querySelector('#globo-marcas');
      const f = estado.faixa;
      let lista;
      if (!f) lista = T.SEGMENTOS.map(s => ({ pos: s.p0, rotulo: s.rotulo }));
      else {
        lista = [{ pos: 0, rotulo: T.formatar(f.de) }];
        const hist = estado.selecao?.historia?.trechos || [];
        if (f.id !== 'terra') for (const t of hist) if (t.de > f.de && t.de < f.ate) lista.push({ pos: posDoAno(t.de), rotulo: t.nome, dica: `${t.nome}: ${anoCurto(t.de)} a ${anoCurto(t.ate)}` });
        if (['terra', 'origem', 'evento', 'ligacao'].includes(f.id)) for (const s of T.SEGMENTOS) { const y = s.y0; if (y > f.de && y < f.ate) lista.push({ pos: posDoAno(y), rotulo: s.rotulo }); }
        lista.push({ pos: 1, rotulo: f.ate >= T.ANO_MAX ? 'Hoje' : T.formatar(f.ate), fim: true });
      }
      // rótulos só onde há espaço; os outros ficam como tracinho (com o nome ao passar o mouse)
      let ultimo = -1;
      marcas.innerHTML = lista.map(m => {
        const cabe = m.fim ? m.pos - ultimo > 0.12 : m.pos - ultimo > 0.1;
        if (cabe) ultimo = m.pos;
        const estilo = m.fim ? `right:0;left:auto` : `left:${m.pos * 100}%`;
        return `<span class="globo-marca${m.fim ? ' globo-marca-fim' : ''}" style="${estilo}"${m.dica ? ` title="${esc(m.dica)}"` : ''}><i></i>${cabe ? esc(m.rotulo) : ''}</span>`;
      }).join('');
      const ind = view.querySelector('#globo-faixa');
      ind.classList.toggle('hidden', !f);
      if (f) {
        ind.innerHTML = `<span>🔍 ${esc(tituloSelecao())}: ${esc(f.rotulo)}</span><button class="link-btn" data-faixa-sair>Ver a história toda</button>`;
        ind.querySelector('[data-faixa-sair]').addEventListener('click', () => usarFaixa(null));
      }
    }
    function usarFaixa(f) {
      estado.faixa = f;
      renderMarcas();
      const y = f ? Math.min(f.ate, Math.max(f.de, estado.ano)) : estado.ano;
      definirAno(y);
      if (estado.selecao) renderTempoPonto();
    }

    // ---------- ano ----------
    function eraDoAno(y) {
      return dados.eras.eras.find(e => y >= e.de && y < e.ate) || dados.eras.eras[dados.eras.eras.length - 1];
    }
    function definirAno(y, { mover = true } = {}) {
      y = Math.min(T.ANO_MAX, Math.max(T.ANO_MIN, T.arredondar(y)));
      // um ano fora do trecho do ponto (atalho, "ir para o ano") volta para a história toda
      if (estado.faixa && (y < estado.faixa.de || y > estado.faixa.ate)) { estado.faixa = null; renderMarcas(); if (estado.selecao) renderTempoPonto(); }
      estado.ano = y;
      if (mover) slider.value = Math.round(posDoAno(y) * 10000);
      estado.ativas = dados.acervo.ativas(y);
      const j = T.janela(y);
      estado.eventosJanela = dados.eventos.filter(ev => ev.a >= j.de && ev.a <= j.ate).sort((a, b) => Math.abs(a.a - y) - Math.abs(b.a - y));
      atualizarLigacoes();
      if (filtrosAbertos) agendarFiltros();
      if (estado.destaque?.entidade && !estado.ativas.includes(estado.destaque.entidade)) estado.destaque = null;
      view.querySelector('#globo-ano').innerHTML = `<strong>${esc(T.formatar(y))}</strong><span>${esc(eraDoAno(y).nome)}</span>`;
      const aviso = view.querySelector('#globo-aviso');
      let txt = '';
      const maAno = maDoAno(y);
      if (dados.paleo && maAno > dados.paleo.MAX_MA) txt = 'Antes de 1 bilhão de anos atrás não há reconstrução aceita das placas. O mapa apagado mostra os continentes de 1 bilhão de anos atrás, só como referência.';
      else if (pesoPaleo(maAno) > 0) txt = 'Continentes na posição da época, pelo modelo de placas de Merdith et al. (2021). Cada pedaço tem o litoral de hoje, levado para onde estava, então a forma é aproximada.';
      else if (y < -200000000) txt = 'Os continentes estavam em outras posições (a Pangeia existiu de cerca de 335 a 200 milhões de anos atrás). O litoral mostrado é o de hoje, só como referência.';
      else if (y < -10000) txt = 'O litoral mostrado é o de hoje, só como referência. Ainda não havia Estados: os pontos vermelhos são achados e eventos.';
      else if (y < dados.acervo.primeiroAno) txt = 'Os registros de Estados e fronteiras começam em 3400 a.C. Antes disso, os pontos vermelhos mostram aldeias, achados e eventos.';
      aviso.textContent = txt; aviso.classList.toggle('hidden', !txt || estado.modo !== 'terra');
      salvarAnoDepois();
      if (estado.selecao) agendarSelecao(); else renderPainel();
      acompanharAno();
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

    // ---------- bloco de texto à direita (do macro ao micro) ----------
    function renderPainel() {
      if (estado.modo !== 'terra') return;
      const y = estado.ano;
      const era = eraDoAno(y);
      const c = estado.continente;
      const panorama = c && dados.eras.panoramas.find(p => p.continente === c && y >= p.de && y < p.ate);
      const ativasCont = estado.ativas.filter(entidadeVisivel);
      const eventos = estado.eventosJanela.filter(eventoVisivel);
      painel.innerHTML = `
        <section class="globo-bloco">
          <div class="globo-rotulo">O planeta em ${esc(T.formatar(y))}</div>
          <h2>${esc(era.nome)}</h2>
          <p>${esc(era.texto)}</p>
        </section>
        ${c ? `<section class="globo-bloco">
          <div class="globo-rotulo">${esc(c)} nesta época</div>
          ${panorama ? `<p>${esc(panorama.texto)}</p>` : `<p class="hint">${y < -9700 ? 'Ainda não há sociedades com registros por continente nesta época.' : 'Sem panorama escrito para este continente nesta época.'}</p>`}
          <button class="link-btn" data-ficha-continente="${esc(c)}">Abrir a ficha de ${esc(c)} →</button>
        </section>` : ''}
        <section class="globo-bloco">
          <div class="globo-rotulo">Estados e povos no mapa${c ? ` · ${esc(c)}` : ''}</div>
          ${ativasCont.length ? `<p>${ativasCont.length} com fronteira registrada neste ano. Clique num deles, no globo ou aqui, para abrir a ficha.</p>
            <div class="globo-lista-entidades">${ativasCont.slice().sort((a, b) => limparNome(a.nome).localeCompare(limparNome(b.nome))).slice(0, 80).map(e =>
              `<button class="globo-entidade" data-ent="${e.i}"><i style="background:${cor(e.nome)}"></i>${esc(limparNome(e.nome))}</button>`).join('')}</div>`
            : `<p class="hint">${y < dados.acervo.primeiroAno ? 'Ainda não há registros de Estados.' : 'Nenhum Estado com fronteira registrada aqui neste ano.'} Clique em qualquer lugar do globo, terra ou mar, para abrir a ficha da região.</p>`}
        </section>
        <section class="globo-bloco">
          <div class="globo-rotulo">Eventos perto desta data${c ? ` · ${esc(c)}` : ''}</div>
          ${eventos.length ? `<div class="globo-eventos">${eventos.slice(0, 20).map(ev => `
            <button class="globo-evento" data-ev="${ev.id}">
              <span class="globo-evento-ano">${esc(T.formatar(ev.a))}</span>
              <strong>${esc(ev.t)}</strong><small>${esc(ev.l)}</small>
            </button>`).join('')}</div>` : '<p class="hint">Nenhum evento do acervo nesta faixa de tempo.</p>'}
        </section>
        ${dados.ligacoes ? blocoLigacoes(c) : ''}
        <p class="globo-fontes">Fronteiras: Cliopatria (Seshat, CC BY 4.0), aproximadas e com lacunas. População e PIB: Banco Mundial (CC BY 4.0). Bandeiras: flag-icons (MIT). Litoral: Natural Earth. Deriva dos continentes: modelo de placas de Merdith et al. 2021 (CC BY 4.0). Eras, eventos e fichas de oceanos e continentes: Eschool. Ligações, trajetos, correntes e ventos: Eschool, com trajetos aproximados.</p>`;
      painel.querySelectorAll('[data-ent]').forEach(b => b.addEventListener('click', () => {
        const e = dados.acervo.entidades[Number(b.dataset.ent)];
        selecionar({ tipo: 'lugar', hoje: e.centro, preferida: e });
      }));
      painel.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => {
        selecionar({ tipo: 'evento', ev: dados.eventos[Number(b.dataset.ev)] });
      }));
      painel.querySelectorAll('[data-ficha-continente]').forEach(b => b.addEventListener('click', () => selecionar({ tipo: 'continente', nome: b.dataset.fichaContinente })));
      ligarBotoesLigacao(painel);
    }
    function ligarBotoesLigacao(alvo) {
      alvo.querySelectorAll('[data-lig]').forEach(b => b.addEventListener('click', () => {
        const lig = dados.ligacoes.porId(b.dataset.lig);
        if (lig) selecionar({ tipo: 'ligacao', lig });
      }));
    }
    function botaoLigacao({ lig, ativa }) {
      return `<button class="globo-evento globo-ligacao${ativa ? ' ativa' : ''}" data-lig="${esc(lig.id)}">
        <span class="globo-evento-ano">${esc(periodoLigacao(lig))}${ativa && !lig.padrao ? ' · acontecendo' : ''}</span>
        <strong><i class="globo-cor" style="background:${lig.cor}"></i>${lig.i ? `${esc(lig.i)} ` : ''}${esc(lig.t)}</strong><small>${esc(lig.tipo.nome)}</small>
      </button>`;
    }
    /** Bloco do painel com as ligações e trajetos perto da data (e as correntes e ventos, se ligados). */
    function blocoLigacoes(c) {
      const historicas = estado.ligacoesJanela.filter(x => !x.lig.padrao);
      const padroes = estado.ligacoesJanela.filter(x => x.lig.padrao);
      const profundo = pesoPaleo(maDoAno(estado.ano)) > 0;
      let corpo;
      if (profundo) corpo = '<p class="hint">Nesta época os continentes estavam em outro lugar, então o globo não mostra rotas nem correntes de hoje.</p>';
      else if (!estado.ligacoes && !estado.correntes) corpo = '<p class="hint">Em ☰ Filtros, em cima do globo, ligue "Ligações e trajetos" para ver rotas, viagens, migrações, guerras e fenômenos do clima desenhados no mapa.</p>';
      else {
        corpo = '';
        const nenhuma = dados.ligacoes && estado.gruposDesligados.length >= Object.keys(dados.ligacoes.grupos).length;
        if (estado.ligacoes && nenhuma) corpo += '<p class="hint">Todas as categorias estão desligadas. Ligue uma delas em ☰ Filtros, em cima do globo.</p>';
        else if (estado.ligacoes) corpo += historicas.length
          ? `<p class="hint">Com seta no sentido do trajeto. As que acontecem neste ano aparecem mais fortes e com movimento. Clique numa delas, aqui ou no globo, para ver o caminho com os nomes.</p>
            <div class="globo-eventos">${historicas.slice(0, 14).map(botaoLigacao).join('')}</div>`
          : `<p class="hint">Nenhuma ligação ${gruposLigados() ? 'das categorias escolhidas ' : 'do acervo '}nesta faixa de tempo.</p>`;
        if (estado.correntes && padroes.length) corpo += `<div class="globo-rotulo globo-rotulo-sub">Correntes e ventos no mapa</div><div class="globo-eventos">${padroes.map(botaoLigacao).join('')}</div>`;
      }
      return `<section class="globo-bloco">
          <div class="globo-rotulo">Ligações e trajetos${c ? ` · ${esc(c)}` : ''}${gruposLigados() ? ` · ${gruposLigados().map(id => esc(dados.ligacoes.grupos[id].nome)).join(', ')}` : ''}</div>
          ${corpo}
          <div class="globo-legenda">${Object.entries(dados.ligacoes.tipos).filter(([, ti]) => ti.padrao ? estado.correntes : estado.ligacoes)
            .map(([, ti]) => `<span><i class="globo-cor" style="background:${ti.cor}"></i>${esc(ti.nome)}</span>`).join('')}</div>
        </section>`;
    }

    function renderPainelSolar() {
      painel.innerHTML = `
        <section class="globo-bloco">
          <div class="globo-rotulo">Sistema Solar</div>
          <h2>O Sol e os oito planetas</h2>
          <p>Visão heliocêntrica: os planetas giram em volta do Sol em órbitas elípticas, calculadas para a data mostrada embaixo. Arraste para inclinar e girar a vista, e use a roda do mouse para aproximar.</p>
          <p class="hint">Para caber na tela, as distâncias estão comprimidas e os planetas aparecem muito maiores do que seriam em escala. A ordem, o formato e a inclinação das órbitas e a posição de cada planeta na data são reais.</p>
        </section>
        <section class="globo-bloco">
          <div class="globo-rotulo">Clique num astro para abrir a ficha</div>
          <div class="globo-eventos">${corpos.map(c => `
            <button class="globo-evento" data-corpo="${c.id}">
              <span class="globo-evento-ano">${esc(c.tipo)}</span>
              <strong><i class="globo-cor" style="background:${c.cor}"></i>${esc(c.nome)}</strong>
              <small>Gravidade: ${esc(c.dados['Gravidade'] || c.dados['Gravidade na superfície'] || '—')}</small>
            </button>`).join('')}</div>
        </section>
        <p class="globo-fontes">${esc(dados.notaSolar)}</p>`;
      painel.querySelectorAll('[data-corpo]').forEach(b => b.addEventListener('click', () => selecionar({ tipo: 'corpo', corpo: corpos.find(c => c.id === b.dataset.corpo) })));
    }

    // ---------- ponto escolhido: a ficha fica no painel lateral e acompanha a linha do tempo ----------
    let fichaAtual = null, fichaLugarAtual = null, fichaEventoAtual = null;
    let opcoesFicha = { auto: true, nova: true };

    /** Escolhe um ponto: foca nele, mostra a ficha no painel e mantém até fechar ou escolher outro. */
    function selecionar(sel) {
      estado.selecao = sel;
      estado.faixa = null;
      if (sel.tipo === 'lugar') {
        const e = sel.preferida || entidadeEm(sel.hoje);
        if (e) sel.entidadeNome = e.nome;
        calcularHistoria(sel, sel.hoje);
      } else if (sel.tipo === 'evento' && sel.ev.la != null) calcularHistoria(sel, [sel.ev.lo, sel.ev.la]);
      renderMarcas();
      if (estado.modo === 'terra') slider.value = Math.round(posDoAno(estado.ano) * 10000);
      renderSelecao({ auto: true, nova: true });
      const foco = posSelecao() || (sel.tipo === 'continente' && dados.continentes[sel.nome]?.centro) || (sel.tipo === 'ligacao' && sel.lig.meio) || null;
      if (foco && estado.modo === 'terra') girarPara(foco);
      if (!largo) painel.scrollIntoView({ behavior: reduzirMovimento ? 'auto' : 'smooth', block: 'start' });
    }
    function limparSelecao() {
      if (!estado.selecao && !estado.faixa) return;
      estado.selecao = null; estado.destaque = null; fichaAtual = null;
      estado.faixa = null; renderMarcas();
      slider.value = Math.round(posDoAno(estado.ano) * 10000);
      if (estado.modo === 'solar') renderPainelSolar(); else renderPainel();
      pedirDesenho();
    }
    const aoTeclar = ev => {
      if (!vivo()) return document.removeEventListener('keydown', aoTeclar);
      if (ev.key === 'Escape' && filtrosAbertos) return abrirFiltros(false);
      if (ev.key === 'Escape' && estado.selecao && !(ev.target.closest && ev.target.closest('input, textarea'))) limparSelecao();
    };
    document.addEventListener('keydown', aoTeclar);

    let timerSelecao = null;
    /** Ao arrastar a linha do tempo, refaz a ficha do ponto (sem pedir texto novo à IA sozinho). */
    function agendarSelecao() {
      clearTimeout(timerSelecao);
      timerSelecao = setTimeout(() => { if (vivo() && estado.selecao) renderSelecao({ auto: false, nova: false }); }, 110);
    }

    /** Onde o ponto escolhido está no globo na época mostrada (anda com o continente no tempo profundo). */
    function posSelecao() {
      const sel = estado.selecao;
      if (!sel) return null;
      if (sel.tipo === 'evento') return sel.ev.la != null ? posEvento(sel.ev) : null;
      if (sel.tipo !== 'lugar') return null;
      const ma = maAtual();
      if (pesoPaleo(ma) < 0.5) return sel.hoje;
      const r = dados.paleo.pontoDeHojeEm(sel.hoje, ma);
      return r ? r.posicao : null;
    }

    function tituloSelecao() {
      const sel = estado.selecao;
      if (!sel) return '';
      if (sel.tipo === 'evento') return sel.ev.t;
      if (sel.tipo === 'oceano') return sel.oceano.nome;
      if (sel.tipo === 'continente') return sel.nome;
      if (sel.tipo === 'corpo') return sel.corpo.nome;
      if (sel.tipo === 'ligacao') return sel.lig.t;
      const pais = paisEm(sel.hoje);
      return pais ? nomes.paisPt(pais.info) : 'este ponto';
    }

    /** Refaz a ficha do ponto escolhido para o ano atual. */
    function renderSelecao(opcoes) {
      const sel = estado.selecao;
      if (!sel) return;
      opcoesFicha = opcoes;
      if (sel.tipo === 'corpo') return abrirFichaCorpo(sel.corpo);
      if (sel.tipo === 'oceano') return abrirFichaOceano(sel.oceano);
      if (sel.tipo === 'continente') return abrirFichaContinente(sel.nome);
      if (sel.tipo === 'evento') return abrirFichaEvento(sel.ev);
      if (sel.tipo === 'ligacao') return abrirFichaLigacao(sel.lig);
      // lugar: quem estava ali neste ano e, no tempo profundo, onde aquela terra estava
      const maAno = maDoAno(estado.ano);
      const pais = paisEm(sel.hoje);
      let entidade = null, antigo = null;
      if (pesoPaleo(maAno) >= 0.5) {
        const r = dados.paleo.pontoDeHojeEm(sel.hoje, maAno);
        antigo = r ? { peca: r.peca, latitude: r.latitude } : { ausente: true };
      } else {
        entidade = entidadeEm(sel.hoje);
        if (!entidade && sel.preferida && estado.ativas.includes(sel.preferida) && entidadeVisivel(sel.preferida)) entidade = sel.preferida;
      }
      abrirFichaLugar(entidade, pais, antigo);
    }

    // Quem esteve neste ponto ao longo da história (fronteiras do Cliopatria), calculado aos poucos
    // para não travar a tela. Usa uma caixa e um teste no plano (lon, lat), rápidos; polígonos que
    // atravessam a linha de data usam o teste esférico do d3.
    function caixaDe(e) {
      if (e._caixa !== undefined) return e._caixa;
      const f = dados.acervo.feature(e);
      if (!f.geometry) return (e._caixa = null);
      let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
      const polis = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      for (const pol of polis) for (const [lo, la] of pol[0]) { if (lo < x0) x0 = lo; if (lo > x1) x1 = lo; if (la < y0) y0 = la; if (la > y1) y1 = la; }
      return (e._caixa = [x0, y0, x1, y1]);
    }
    function contemNoPlano(geometria, [x, y]) {
      const polis = geometria.type === 'Polygon' ? [geometria.coordinates] : geometria.coordinates;
      let dentro = false;
      for (const pol of polis) for (const anel of pol) {
        for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
          const [xi, yi] = anel[i], [xj, yj] = anel[j];
          if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) dentro = !dentro;
        }
      }
      return dentro;
    }
    function calcularHistoria(sel, ponto) {
      sel.historia = { carregando: true, trechos: [] };
      const ents = dados.acervo.entidades;
      const achados = [];
      let i = 0;
      const lote = () => {
        if (estado.selecao !== sel || !vivo()) return;
        const fim = Math.min(ents.length, i + 1500);
        for (; i < fim; i++) {
          const e = ents[i], c = caixaDe(e);
          if (!c || ponto[1] < c[1] || ponto[1] > c[3]) continue;
          const largo180 = c[2] - c[0] > 180;
          if (!largo180 && (ponto[0] < c[0] || ponto[0] > c[2])) continue;
          const g = dados.acervo.feature(e).geometry;
          if (largo180 ? d3.geoContains(dados.acervo.feature(e), ponto) : contemNoPlano(g, ponto)) achados.push(e);
        }
        if (i < ents.length) return setTimeout(lote, 0);
        // junta os registros seguidos de uma mesma entidade em um trecho só
        const porNome = new Map();
        for (const e of achados.sort((a, b) => a.de - b.de)) {
          const lista = porNome.get(e.nome) || [];
          const ult = lista[lista.length - 1];
          if (ult && e.de <= ult.ate + 1) ult.ate = Math.max(ult.ate, e.ate);
          else lista.push({ nome: limparNome(e.nome), de: e.de, ate: e.ate });
          porNome.set(e.nome, lista);
        }
        sel.historia = { carregando: false, trechos: [...porNome.values()].flat().sort((a, b) => a.de - b.de) };
        if (estado.selecao === sel) { renderTempoPonto(); renderMarcas(); }
      };
      setTimeout(lote, 0);
    }

    /** Trechos da linha do tempo que fazem sentido para o ponto escolhido. */
    function faixasDaSelecao() {
      const sel = estado.selecao;
      if (!sel) return [];
      const out = [];
      const ate = T.ANO_MAX;
      const lugar = sel.tipo === 'lugar' ? sel.hoje : (sel.tipo === 'evento' && sel.ev.la != null ? [sel.ev.lo, sel.ev.la] : null);
      if (sel.tipo === 'evento') {
        const p = T.posicaoDe(sel.ev.a);
        out.push({ id: 'evento', rotulo: 'Perto do evento', de: T.anoEm(Math.max(0, p - 0.04)), ate: T.anoEm(Math.min(1, p + 0.04)) });
      }
      if (lugar && dados.paleo) {
        const desde = dados.paleo.desdeQuando(lugar);
        if (desde) {
          const de = T.arredondar(T.PRESENTE - desde * 1e6);
          out.push({ id: 'terra', de, ate, rotulo: desde >= dados.paleo.MAX_MA ? 'Desde 1 bilhão de anos atrás (início do modelo de placas)' : `Desde que esta terra aparece no modelo de placas (${T.formatar(de)})` });
        }
      }
      const trechos = sel.historia?.trechos || [];
      if (lugar && trechos.length) {
        out.push({ id: 'estados', de: trechos[0].de, ate, rotulo: `Estados neste lugar (de ${anoCurto(trechos[0].de)} a hoje)` });
      }
      if (sel.tipo === 'lugar' && sel.entidadeNome) {
        const hist = dados.acervo.historico(sel.entidadeNome);
        if (hist.length) {
          let de = hist[0].de, fim = hist[hist.length - 1].ate;
          if (fim - de < 20) { de -= 10; fim += 10; }
          out.push({ id: 'entidade', de, ate: Math.min(T.ANO_MAX, fim), rotulo: `${limparNome(sel.entidadeNome)} (de ${anoCurto(hist[0].de)} a ${anoCurto(hist[hist.length - 1].ate)})` });
        }
      }
      if (sel.tipo === 'oceano' && sel.oceano.origem) {
        out.push({ id: 'origem', de: sel.oceano.origem.ano, ate, rotulo: `Desde que o oceano se forma (${T.formatar(sel.oceano.origem.ano)}, aproximado)` });
      }
      if (sel.tipo === 'ligacao') {
        const l = sel.lig;
        if (l.padrao) out.push({ id: 'ligacao', de: l.de, ate, rotulo: 'Nos últimos 2 milhões de anos' });
        else {
          let de = l.de, fim = l.ate;
          if (fim - de < 20) { de -= 10; fim += 10; }
          out.push({ id: 'ligacao', de: Math.max(T.ANO_MIN, de), ate: Math.min(T.ANO_MAX, fim), rotulo: `Durante o trajeto (${periodoLigacao(l)})` });
        }
      }
      if (sel.tipo === 'continente') {
        const primeiro = dados.acervo.entidades.reduce((m, e) => (e.continente === sel.nome && e.de < m ? e.de : m), Infinity);
        if (Number.isFinite(primeiro)) out.push({ id: 'estados', de: primeiro, ate, rotulo: `Desde os primeiros Estados registrados (${anoCurto(primeiro)})` });
      }
      return out;
    }

    /** Bloco "linha do tempo deste ponto" da ficha: trechos para ajustar a barra e quem esteve ali. */
    function renderTempoPonto() {
      const alvo = painel.querySelector('#globo-ponto-tempo');
      const sel = estado.selecao;
      if (!alvo || !sel || sel.tipo === 'corpo') return;
      const faixas = faixasDaSelecao();
      const atual = estado.faixa;
      const hist = sel.historia;
      const lugar = sel.tipo === 'lugar' || (sel.tipo === 'evento' && sel.ev.la != null);
      const y = estado.ano;
      alvo.innerHTML = `
        <div class="globo-rotulo">Linha do tempo ${sel.tipo === 'oceano' ? 'deste oceano' : sel.tipo === 'continente' ? 'deste continente' : sel.tipo === 'ligacao' ? 'deste trajeto' : 'deste ponto'}</div>
        ${faixas.length ? `<div class="globo-faixas">
          <button class="chip ${!atual ? 'chip-active' : ''}" data-faixa="">A história toda</button>
          ${faixas.map((f, i) => `<button class="chip ${atual && atual.id === f.id ? 'chip-active' : ''}" data-faixa="${i}">${esc(f.rotulo)}</button>`).join('')}
        </div>` : ''}
        ${lugar ? (hist && hist.carregando ? '<p class="hint">Procurando quem esteve aqui…</p>'
          : hist && hist.trechos.length ? `<p class="hint">Estados e povos com fronteira registrada neste ponto. Clique num deles para ir à época.</p>
            <div class="globo-trechos">${hist.trechos.map(t => `
              <button class="globo-trecho ${y >= t.de && y <= t.ate ? 'ativo' : ''}" data-ir="${t.de}">
                <span>${esc(anoCurto(t.de))} a ${esc(anoCurto(t.ate))}</span><strong>${esc(t.nome)}</strong>
              </button>`).join('')}</div>`
          : '<p class="hint">Nenhum Estado com fronteira registrada neste ponto. Isso não quer dizer que não havia gente.</p>') : ''}`;
      alvo.querySelectorAll('[data-faixa]').forEach(b => b.addEventListener('click', () => usarFaixa(b.dataset.faixa === '' ? null : faixas[Number(b.dataset.faixa)])));
      alvo.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => definirAno(Number(b.dataset.ir))));
    }

    function mostrarFicha({ rotulo, titulo, bandeira, legendaBandeira, imagemCor, dadosFicha = {}, texto, secoes = {}, ia, acoes = '', nota = '' }) {
      const id = {};
      fichaAtual = id;
      const nova = opcoesFicha.nova;
      painel.innerHTML = `
        <div class="globo-ficha globo-ficha-painel">
        <button class="globo-ficha-fechar" title="Fechar (Esc)" aria-label="Fechar">✕</button>
        <div class="globo-ficha-cabeca">
          ${bandeira ? `<figure class="globo-bandeira"><img src="${esc(bandeira)}" alt="Bandeira" />${legendaBandeira ? `<figcaption>${esc(legendaBandeira)}</figcaption>` : ''}</figure>` : ''}
          ${imagemCor ? `<span class="globo-ficha-astro" style="background:radial-gradient(circle at 35% 35%, #fff 0%, ${imagemCor} 35%, #111 100%)"></span>` : ''}
          <div>
            <div class="globo-rotulo">${esc(rotulo)}</div>
            <h2>${esc(titulo)}</h2>
          </div>
        </div>
        ${texto ? `<p class="globo-ficha-texto">${esc(texto)}</p>` : ''}
        ${Object.keys(dadosFicha).length ? `<dl class="globo-ficha-dados">${Object.entries(dadosFicha).map(([k, v]) =>
          `<div><dt>${esc(k)}</dt><dd>${v && v.html ? v.html : esc(v)}</dd></div>`).join('')}</dl>` : ''}
        ${Object.keys(secoes).length ? `<div class="globo-ficha-secoes">${Object.entries(secoes).map(([k, v]) =>
          `<section><h3>${esc(k)}</h3><p>${esc(v)}</p></section>`).join('')}</div>` : ''}
        ${nota ? `<p class="hint globo-ficha-nota">${esc(nota)}</p>` : ''}
        ${ia ? `<div class="globo-ficha-ia-titulo">${esc(ia.titulo)}</div><div class="globo-ficha-ia" id="globo-ficha-ia"></div>` : ''}
        <div class="globo-acoes">${acoes}</div>
        ${estado.selecao && estado.selecao.tipo !== 'corpo' ? '<section class="globo-ponto-tempo" id="globo-ponto-tempo"></section>' : ''}
        </div>`;
      if (nova) painel.scrollTop = 0;
      painel.querySelector('.globo-ficha-fechar').addEventListener('click', limparSelecao);
      painel.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', () => abrirChat(b.dataset.chat)));
      painel.querySelectorAll('[data-voltar-terra]').forEach(b => b.addEventListener('click', () => trocarModo('terra')));
      renderTempoPonto();
      if (ia) prepararIA(ia, id, opcoesFicha.auto);
    }

    // seções que a IA preenche, por tipo de lugar e época
    function secoesIA(ano, tipo) {
      if (tipo === 'oceano') return ano < -10000 ? ['Como era', 'Clima', 'Vida'] : ['Como era', 'Clima', 'Vida', 'Navegação e economia', 'Disputas e política'];
      if (ano < -10000) return ['Ambiente', 'Clima', 'Fauna', 'Flora'];
      return ['Clima', 'População', 'Fauna', 'Flora', 'Economia', 'Governo', 'Política', 'Sociedade e cultura'];
    }
    const faixa = y => (T.PRESENTE - y > 20000 ? T.arredondar(y) : y < 1500 ? Math.round(y / 25) * 25 : Math.round(y / 5) * 5);

    function prepararIA(ia, id, auto = true) {
      const alvo = painel.querySelector('#globo-ficha-ia');
      const cache = lerCacheIA()[ia.chave];
      if (cache) return mostrarSecoesIA(alvo, cache);
      if (!E().ui.temChave()) {
        alvo.innerHTML = E().ui.avisoChave(`Para ver ${ia.campos.slice(0, 4).join(', ').toLowerCase()} e mais desta época, configure sua chave da OpenRouter.`);
        E().ui.ligarAvisos(alvo);
        return;
      }
      // ao arrastar a linha do tempo não gera sozinho (seria um pedido à IA a cada ano): espera o clique
      if (!auto) {
        alvo.innerHTML = `<button class="secondary-btn" id="globo-ia-gerar">✨ Gerar com IA</button>`;
        alvo.querySelector('#globo-ia-gerar').addEventListener('click', () => gerarIA(ia, alvo, id));
        return;
      }
      gerarIA(ia, alvo, id);
    }

    async function gerarIA(ia, alvo, id) {
      alvo.innerHTML = `<div class="globo-ficha-secoes">${ia.campos.map(c => `<section class="carregando"><h3>${esc(c)}</h3><p>Gerando…</p></section>`).join('')}</div>`;
      const formato = `{${ia.campos.map(c => `"${c}": "..."`).join(', ')}}`;
      try {
        const json = await E().ia.jsonCompletion([
          { role: 'system', content: 'Você é o historiador e geógrafo da enciclopédia Eschool. Escreva em português do Brasil, para um adulto curioso. Seja rigoroso: não invente datas, nomes, números ou fatos. Quando os registros forem escassos, quando for uma estimativa ou quando houver debate, diga isso no próprio texto. Não inclua links. Responda só com JSON.' },
          { role: 'user', content: `${ia.pedido}\nPreencha cada campo com 1 a 3 frases curtas sobre esse lugar NESSA época (não sobre hoje, a menos que a época seja atual). Números de população e economia devem vir como estimativas, com a ordem de grandeza. Se um campo não se aplicar, diga por quê em uma frase.\nResponda exatamente neste formato JSON: ${formato}` },
        ], { temperature: 0.3, maxTokens: 1400 });
        const secoes = {};
        ia.campos.forEach(c => { if (json && json[c]) secoes[c] = String(json[c]); });
        if (!Object.keys(secoes).length) throw new Error('resposta vazia');
        const cache = lerCacheIA(); cache[ia.chave] = secoes; salvarCacheIA(cache);
        if (fichaAtual === id) mostrarSecoesIA(alvo, secoes);
      } catch (e) {
        if (fichaAtual !== id) return;
        if (String(e.message || e) === 'NO_API_KEY') {
          alvo.innerHTML = E().ui.avisoChave('Configure sua chave da OpenRouter para ver estas seções.');
          return E().ui.ligarAvisos(alvo);
        }
        alvo.innerHTML = `<p class="erro">Não consegui gerar agora (${esc(String(e.message || e).slice(0, 120))}).</p><button class="secondary-btn" id="globo-ia-tentar">Tentar de novo</button>`;
        alvo.querySelector('#globo-ia-tentar').addEventListener('click', () => gerarIA(ia, alvo, id));
      }
    }
    function mostrarSecoesIA(alvo, secoes) {
      alvo.innerHTML = `<div class="globo-ficha-secoes">${Object.entries(secoes).map(([k, v]) =>
        `<section><h3>${esc(k)}</h3><p>${esc(v)}</p></section>`).join('')}</div>
        <p class="globo-ia-nota">✨ Texto gerado por IA. Pode conter erros; confira em fontes confiáveis.</p>`;
    }

    function dadosDoPaisAtual(pais, ano) {
      const d = {};
      const info = pais.info, extra = pais.extra || {};
      const pop = valorNoAno(extra.pop, ano), pib = valorNoAno(extra.pib, ano);
      if (pop) d[`População (${pop.ano})`] = `${grande(pop.valor)} de pessoas`;
      if (pib) d[`PIB (${pib.ano})`] = `US$ ${grande(pib.valor * 1e6)}`;
      if (pop && pib && pop.ano === pib.ano) d['PIB por pessoa'] = `US$ ${nf.format(Math.round(pib.valor * 1e6 / pop.valor))}`;
      if (ano >= 1990) {
        if (info.capital) d['Capital'] = info.capital;
        if (info.currency && info.currency.length) {
          let moedas = info.currency;
          try { const dn = new Intl.DisplayNames(['pt-BR'], { type: 'currency' }); moedas = moedas.map(m => `${dn.of(m)} (${m})`); } catch (e) { /* mantém códigos */ }
          d['Moeda'] = moedas.join(', ');
        }
        if (info.languages && info.languages.length) {
          let idiomas = info.languages;
          try { const dn = new Intl.DisplayNames(['pt-BR'], { type: 'language' }); idiomas = idiomas.map(l => dn.of(l)); } catch (e) { /* mantém códigos */ }
          d['Idiomas'] = idiomas.join(', ');
        }
      }
      return d;
    }

    function abrirFichaLugar(entidade, pais, antigo = null) {
      const y = estado.ano;
      const quando = T.formatar(y);
      estado.destaque = { entidade, pais, peca: antigo && antigo.peca ? antigo.peca : null };
      pedirDesenho();
      const paisNome = pais ? nomes.paisPt(pais.info) : null;
      const semPais = !entidade && !pais;
      const moderno = !!(entidade && pais && limparNome(entidade.nome) === paisNome);
      const dadosFicha = {};
      let titulo, rotulo, texto = '';
      if (entidade) {
        const hist = dados.acervo.historico(entidade.nome);
        titulo = limparNome(entidade.nome);
        rotulo = `${moderno ? 'País' : 'Estado ou povo'} em ${quando}`;
        dadosFicha['Continente'] = entidade.continente || '—';
        if (hist.length) dadosFicha['No mapa'] = `de ${anoCurto(hist[0].de)} a ${anoCurto(hist[hist.length - 1].ate)}${hist.length > 1 ? ` (${hist.length} mudanças de fronteira)` : ''}`;
        const area = d3.geoArea(dados.acervo.feature(entidade)) * RAIO_TERRA_KM * RAIO_TERRA_KM;
        if (area > 0) dadosFicha['Área no mapa'] = `cerca de ${nf.format(arredondar3(area))} km²`;
        if (pais && !moderno) dadosFicha['Onde hoje fica'] = { html: `${pais.info.iso2 ? `<img class="globo-bandeira-mini" src="${esc(bandeiraUrl(pais.info))}" alt="" />` : ''}${esc(paisNome)}` };
        if (moderno) Object.assign(dadosFicha, dadosDoPaisAtual(pais, y));
      } else {
        titulo = semPais ? 'Este ponto' : paisNome;
        rotulo = `${semPais ? 'Ponto' : 'Região'} em ${quando}`;
        texto = y < dados.acervo.primeiroAno ? 'Nesta época ainda não há registros de Estados.' : 'Nenhum Estado com fronteira registrada aqui neste ano. Isso não quer dizer que não havia gente: muitos povos não formaram Estados ou não têm mapa conhecido.';
        if (antigo && antigo.ausente) texto = 'Nesta época, a terra deste ponto ainda não aparece no modelo de placas, então não dá para dizer onde ela estava.';
        dadosFicha['Continente'] = semPais ? '—' : (pais.info.continent || '—');
        if (antigo && !antigo.ausente) dadosFicha[dados.paleo && maDoAno(y) > dados.paleo.MAX_MA ? 'Latitude há 1 bilhão de anos' : 'Latitude nesta época'] = latitudeTexto(antigo.latitude);
        if (y >= 1960) Object.assign(dadosFicha, dadosDoPaisAtual(pais, y));
      }
      const usarBandeira = !!(pais && pais.info.iso2 && (moderno || (!entidade && y >= 1900)));
      const lugar = entidade
        ? `${titulo} (${entidade.continente || '?'}${pais && !moderno ? `, na região onde hoje fica ${paisNome}` : ''})`
        : semPais ? `o ponto de latitude ${estado.selecao?.hoje ? latitudeTexto(estado.selecao.hoje[1]) : '?'} e longitude ${estado.selecao?.hoje ? Math.round(estado.selecao.hoje[0]) : '?'}° (coordenadas de hoje)`
        : `a região onde hoje fica ${paisNome} (${pais.info.continent || '?'})`;
      fichaLugarAtual = lugar;
      mostrarFicha({
        rotulo, titulo, texto, dadosFicha,
        bandeira: usarBandeira ? bandeiraUrl(pais.info) : null,
        legendaBandeira: usarBandeira && !moderno ? 'Bandeira atual' : '',
        ia: { titulo: `Como era em ${quando}`, chave: `ficha|lugar|${lugar}|${faixa(y)}`, campos: secoesIA(y, 'lugar'), pedido: `Época: ${quando} (${eraDoAno(y).nome}). Lugar: ${lugar}.${antigo && !antigo.ausente ? ` Pela reconstrução das placas, ${dados.paleo && maDoAno(y) > dados.paleo.MAX_MA ? 'há 1 bilhão de anos (a época mais antiga do modelo)' : 'nessa época'} essa região estava a ${latitudeTexto(antigo.latitude)}.` : ''}` },
        acoes: `<button class="secondary-btn" data-chat="lugar">💬 Conversar sobre isso</button>
          ${entidade && entidade.wikipedia ? `<a class="secondary-btn" href="https://en.wikipedia.org/wiki/${encodeURIComponent(entidade.wikipedia.replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipedia (inglês)</a>` : ''}`,
      });
    }

    function abrirFichaOceano(o) {
      const y = estado.ano;
      const quando = T.formatar(y);
      estado.destaque = { oceano: o };
      pedirDesenho();
      fichaLugarAtual = `o ${o.nome}`;
      const antes = o.origem && y < o.origem.ano;
      mostrarFicha({
        rotulo: `${o.nome.startsWith('Mar') ? 'Mar' : 'Oceano'} · como é hoje`, titulo: o.nome, dadosFicha: o.dados, secoes: o.secoes,
        texto: o.origem ? `${antes ? `Em ${quando} este oceano ainda não existia. ` : ''}Origem: ${o.origem.texto}` : '',
        ia: y < 1950 ? { titulo: `Como era em ${quando}`, chave: `ficha|oceano|${o.id}|${faixa(y)}`, campos: secoesIA(y, 'oceano'), pedido: `Época: ${quando} (${eraDoAno(y).nome}). Lugar: ${o.nome}. Diga como era esse oceano (ou a região dele) nessa época: forma e posição, clima, vida e, se havia gente, como era usado.` } : null,
        acoes: '<button class="secondary-btn" data-chat="lugar">💬 Conversar sobre isso</button>',
      });
    }

    function abrirFichaContinente(nome) {
      const c = dados.continentes[nome];
      if (!c) return;
      estado.destaque = null;
      const y = estado.ano;
      const quando = T.formatar(y);
      fichaLugarAtual = `o continente ${nome}`;
      const panorama = dados.eras.panoramas.find(p => p.continente === nome && y >= p.de && y < p.ate);
      mostrarFicha({
        rotulo: 'Continente · como é hoje', titulo: nome, dadosFicha: c.dados, secoes: c.secoes,
        texto: panorama ? `Em ${quando}: ${panorama.texto}` : '',
        ia: y < 1950 ? { titulo: `Como era em ${quando}`, chave: `ficha|continente|${nome}|${faixa(y)}`, campos: secoesIA(y, 'lugar'), pedido: `Época: ${quando} (${eraDoAno(y).nome}). Lugar: o continente ${nome} (com as fronteiras de hoje).` } : null,
        acoes: '<button class="secondary-btn" data-chat="lugar">💬 Conversar sobre isso</button>',
      });
    }

    function abrirFichaEvento(ev) {
      estado.destaque = { evento: ev };
      fichaLugarAtual = null;
      fichaEventoAtual = ev;
      pedirDesenho();
      mostrarFicha({
        rotulo: `Evento · ${T.formatar(ev.a)}`, titulo: ev.t, texto: ev.d,
        dadosFicha: { 'Onde': ev.l, 'Continente': ev.c === 'Global' ? 'O planeta todo' : ev.c },
        acoes: `${(dados.ligacoes ? dados.ligacoes.porEvento(ev.t) : []).map(l =>
          `<button class="secondary-btn" data-lig="${esc(l.id)}">${esc(l.i || '↗')} Ver no mapa: ${esc(l.t)}</button>`).join('')}
          <button class="secondary-btn" data-chat="evento">💬 Conversar sobre isso</button>`,
      });
      ligarBotoesLigacao(painel);
    }

    let fichaLigacaoAtual = null;
    function abrirFichaLigacao(lig) {
      estado.destaque = null;
      fichaLugarAtual = null; fichaEventoAtual = null; fichaLigacaoAtual = lig;
      pedirDesenho();
      const y = estado.ano;
      const quando = lig.padrao ? 'Nos últimos 2 milhões de anos, e hoje' : lig.de === lig.ate ? T.formatar(lig.de) : `${T.formatar(lig.de)} a ${T.formatar(lig.ate)}`;
      const nomesParadas = [...new Set(lig.paradas.map(p => p.nome))];
      const dadosFicha = { 'Quando': quando, 'Tipo': lig.tipo.nome };
      if (lig.g.length) dadosFicha['Categorias'] = lig.g.map(id => { const g = dados.ligacoes.grupos[id]; return g ? `${g.icone} ${g.nome}` : id; }).join(', ');
      if (nomesParadas.length && !lig.padrao) dadosFicha['Passa por'] = nomesParadas.slice(0, 14).join(', ') + (nomesParadas.length > 14 ? '…' : '');
      const fora = !lig.padrao && (y < lig.de || y > lig.ate);
      const eventos = lig.ev.map(t => dados.eventos.find(e => e.t === t)).filter(Boolean);
      mostrarFicha({
        rotulo: `${lig.i ? lig.i + ' ' : ''}${lig.tipo.nome}`, titulo: lig.t, texto: lig.d, dadosFicha,
        nota: 'Trajeto aproximado, escrito para o Eschool: liga alguns lugares conhecidos por arcos do globo, sem seguir o caminho exato. A seta mostra o sentido.',
        acoes: `${fora ? `<button class="primary-btn" data-ir-ano="${lig.de}">⏩ Ir para ${esc(anoCurto(lig.de))}</button>` : ''}
          ${eventos.map(e => `<button class="secondary-btn" data-ev-ficha="${e.id}">📍 ${esc(e.t)}</button>`).join('')}
          <button class="secondary-btn" data-chat="ligacao">💬 Conversar sobre isso</button>`,
      });
      painel.querySelectorAll('[data-ir-ano]').forEach(b => b.addEventListener('click', () => definirAno(Number(b.dataset.irAno))));
      painel.querySelectorAll('[data-ev-ficha]').forEach(b => b.addEventListener('click', () => selecionar({ tipo: 'evento', ev: dados.eventos[Number(b.dataset.evFicha)] })));
    }

    function abrirFichaCorpo(c) {
      if (!c) return;
      estado.destaque = { corpo: c };
      fichaLugarAtual = c.nome;
      mostrarFicha({
        rotulo: c.tipo, titulo: c.nome, imagemCor: c.cor, texto: c.texto, dadosFicha: c.dados,
        acoes: `<button class="secondary-btn" data-chat="corpo">💬 Conversar sobre ${esc(c.nome)}</button>
          ${c.id === 'terra' ? '<button class="primary-btn" data-voltar-terra>🌍 Ver o globo da Terra</button>' : ''}`,
      });
    }

    function abrirChat(tipo) {
      let contexto;
      if (tipo === 'corpo') contexto = `O usuário está vendo o Sistema Solar no Eschool e abriu a ficha de ${fichaLugarAtual}.`;
      else if (tipo === 'ligacao' && fichaLigacaoAtual) contexto = `O usuário está no Globo da história e abriu o trajeto "${fichaLigacaoAtual.t}" (${periodoLigacao(fichaLigacaoAtual)}, ${fichaLigacaoAtual.tipo.nome}): ${fichaLigacaoAtual.d}`;
      else if (tipo === 'evento' && fichaEventoAtual) contexto = `O usuário está no Globo da história e abriu o evento "${fichaEventoAtual.t}" (${T.formatar(fichaEventoAtual.a)}, ${fichaEventoAtual.l}): ${fichaEventoAtual.d}`;
      else contexto = `O usuário está no Globo da história, no ano ${T.formatar(estado.ano)}${fichaLugarAtual ? `, vendo ${fichaLugarAtual}` : ''}.`;
      E().chat.openChat({ agentId: 'historia', context: contexto });
    }

    // ---------- interação ----------
    function paisEm(ponto) { return dados.paisesGeo.find(f => d3.geoContains(f, ponto)) || null; }
    function entidadeEm(ponto) {
      let melhor = null, area = Infinity;
      for (const e of estado.ativas) {
        if (!entidadeVisivel(e)) continue;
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
        if (ev.la == null || !eventoVisivel(ev)) continue;
        const pos = posEvento(ev);
        if (d3.geoDistance(pos, centro) > Math.PI / 2) continue;
        const p = projecao(pos);
        if (p && Math.hypot(p[0] - x, p[1] - y) < 9) return ev;
      }
      return null;
    }
    function pontoNoGlobo(x, y) {
      if (Math.hypot(x - centroX, y - centroY) > raioBase * estado.escala) return null;
      return projecao.invert([x, y]);
    }
    const emTerra = p => d3.geoContains(dados.terra, p);
    const oceanoNo = p => dados.oceanos.find(oc => oc.id === oceanoEm(p[0], p[1])) || null;
    function corpoEm(x, y) {
      for (let i = posicoesSolares.length - 1; i >= 0; i--) {
        const p = posicoesSolares[i];
        if (Math.hypot(p.x - x, p.y - y) <= Math.max(p.r + 4, 10)) return p.corpo;
      }
      return null;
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
      arrasto = { x: ev.offsetX, y: ev.offsetY, rot: estado.rot.slice(), az: estado.solarAz, elev: estado.solarElev, moveu: false };
      cancelAnimationFrame(animacao);
    });
    canvas.addEventListener('pointermove', ev => {
      if (arrasto) {
        const dx = ev.offsetX - arrasto.x, dy = ev.offsetY - arrasto.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) arrasto.moveu = true;
        if (!arrasto.moveu) return;
        if (estado.modo === 'solar') {
          estado.solarAz = arrasto.az - dx * 0.4;
          estado.solarElev = Math.max(8, Math.min(90, arrasto.elev + dy * 0.3));
        } else {
          const k = 0.25 / estado.escala;
          estado.rot = [arrasto.rot[0] + dx * k, Math.max(-85, Math.min(85, arrasto.rot[1] - dy * k))];
        }
        tooltip.classList.add('hidden');
        pedirDesenho();
        return;
      }
      atualizarHover(ev.offsetX, ev.offsetY);
    });
    canvas.addEventListener('pointerup', ev => {
      const a = arrasto; arrasto = null;
      if (!a || a.moveu) return;
      const x = ev.offsetX, y = ev.offsetY;
      if (estado.modo === 'solar') {
        const c = corpoEm(x, y);
        if (c) selecionar({ tipo: 'corpo', corpo: c });
        return;
      }
      const evento = eventoEm(x, y);
      if (evento) return selecionar({ tipo: 'evento', ev: evento });
      const lig = ligacaoEm(x, y);
      if (lig) return selecionar({ tipo: 'ligacao', lig });
      const p = pontoNoGlobo(x, y);
      if (!p) return;
      if (modoPaleo()) {
        // tempo profundo: o mar de hoje não existia; na terra, abre a região de hoje que estava ali
        const antigo = lugarAntigo(p);
        if (antigo) selecionar({ tipo: 'lugar', hoje: antigo.hoje });
        return;
      }
      const entidade = entidadeEm(p);
      const pais = paisEm(p);
      if (entidade || pais) return selecionar({ tipo: 'lugar', hoje: p, preferida: entidade });
      if (!emTerra(p)) { const o = oceanoNo(p); if (o) selecionar({ tipo: 'oceano', oceano: o }); }
    });
    canvas.addEventListener('pointerleave', () => {
      tooltip.classList.add('hidden');
      if (estado.hover || estado.hoverCorpo || estado.hoverLigacao) { estado.hover = null; estado.hoverCorpo = null; estado.hoverLigacao = null; pedirDesenho(); }
    });
    function aplicarZoom(f) {
      if (estado.modo === 'solar') estado.solarZoom = Math.max(0.5, Math.min(25, estado.solarZoom * f));
      else estado.escala = Math.max(0.6, Math.min(12, estado.escala * f));
      pedirDesenho();
    }
    canvas.addEventListener('wheel', ev => { ev.preventDefault(); aplicarZoom(ev.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });

    let ultimoHover = 0;
    function atualizarHover(x, y) {
      const agora = performance.now();
      if (agora - ultimoHover < 60) return;
      ultimoHover = agora;
      let texto = '', apontar = false;
      if (estado.modo === 'solar') {
        const c = corpoEm(x, y);
        texto = c ? c.nome : '';
        apontar = !!c;
        estado.hoverCorpo = c;
      } else {
        const evento = eventoEm(x, y);
        const lig = evento ? null : ligacaoEm(x, y);
        const p = evento || lig ? null : pontoNoGlobo(x, y);
        const e = p ? entidadeEm(p) : null;
        if (lig !== estado.hoverLigacao) { estado.hoverLigacao = lig; pedirDesenho(); }
        if (evento) texto = `${evento.t} · ${T.formatar(evento.a)}`;
        else if (lig) texto = `${lig.i ? lig.i + ' ' : ''}${lig.t} · ${periodoLigacao(lig)}`;
        else if (e) texto = limparNome(e.nome);
        else if (p && modoPaleo()) {
          const antigo = lugarAntigo(p);
          texto = antigo && antigo.pais ? `Onde hoje fica ${nomes.paisPt(antigo.pais.info)}` : '';
        } else if (p) {
          if (emTerra(p)) { const pais = paisEm(p); texto = pais ? nomes.paisPt(pais.info) : ''; }
          else { const o = oceanoNo(p); texto = o ? o.nome : ''; }
        }
        apontar = !!(evento || lig || (p && (!modoPaleo() || texto)));
        if (e !== estado.hover) { estado.hover = e; pedirDesenho(); }
      }
      if (texto) {
        tooltip.textContent = texto;
        tooltip.style.left = (x + 14) + 'px'; tooltip.style.top = (y + 10) + 'px';
        tooltip.classList.remove('hidden');
      } else tooltip.classList.add('hidden');
      canvas.style.cursor = apontar ? 'pointer' : 'grab';
    }

    view.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => aplicarZoom(Number(b.dataset.zoom))));
    let ultimoGiro = 0;
    function girarSozinho(agora) {
      if (!estado.girando || !vivo() || estado.modo !== 'terra') return;
      if (!arrasto) { estado.rot = [estado.rot[0] + (agora - ultimoGiro) * 0.006, estado.rot[1]]; desenhar(); }
      ultimoGiro = agora;
      requestAnimationFrame(girarSozinho);
    }
    view.querySelector('#globo-girar').addEventListener('click', ev => {
      estado.girando = !estado.girando;
      ev.currentTarget.classList.toggle('ativo', estado.girando);
      if (estado.girando) { ultimoGiro = performance.now(); requestAnimationFrame(girarSozinho); }
    });
    view.querySelectorAll('[data-modo]').forEach(b => b.addEventListener('click', () => { if (estado.modo !== b.dataset.modo) trocarModo(b.dataset.modo); }));

    function aoFiltrar(ev) {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      if (b.hasAttribute('data-filtros-fechar')) return abrirFiltros(false);
      if (b.hasAttribute('data-filtros-padrao')) {
        estado.continente = null; estado.oceanos = true; estado.ligacoes = true; estado.correntes = false; estado.gruposDesligados = [];
        try {
          localStorage.setItem(LS_OCEANOS, '1'); localStorage.setItem(LS_LIGACOES, '1'); localStorage.setItem(LS_CORRENTES, '0'); localStorage.setItem(LS_GRUPOS, '[]');
        } catch (e) { /* ignora */ }
        atualizarLigacoes();
        if (!estado.selecao) renderPainel();
      } else if (b.hasAttribute('data-oceanos')) {
        estado.oceanos = !estado.oceanos;
        try { localStorage.setItem(LS_OCEANOS, estado.oceanos ? '1' : '0'); } catch (e) { /* ignora */ }
      } else if (b.dataset.grupo || b.hasAttribute('data-grupos-todas') || b.hasAttribute('data-grupos-nenhuma')) {
        const id = b.dataset.grupo;
        if (b.hasAttribute('data-grupos-nenhuma')) estado.gruposDesligados = grupoIds();
        else if (!id) estado.gruposDesligados = [];
        else estado.gruposDesligados = estado.gruposDesligados.includes(id) ? estado.gruposDesligados.filter(x => x !== id) : [...estado.gruposDesligados, id];
        // ligar uma categoria com as ligações escondidas mostra as ligações de novo
        if (!estado.ligacoes && (id || b.hasAttribute('data-grupos-todas'))) { estado.ligacoes = true; try { localStorage.setItem(LS_LIGACOES, '1'); } catch (e) { /* ignora */ } }
        try { localStorage.setItem(LS_GRUPOS, JSON.stringify(estado.gruposDesligados)); } catch (e) { /* ignora */ }
        atualizarLigacoes();
        if (!estado.selecao) renderPainel();
      } else if (b.dataset.camada) {
        const chave = b.dataset.camada; // 'ligacoes' ou 'correntes'
        estado[chave] = !estado[chave];
        try { localStorage.setItem(chave === 'ligacoes' ? LS_LIGACOES : LS_CORRENTES, estado[chave] ? '1' : '0'); } catch (e) { /* ignora */ }
        atualizarLigacoes();
        if (!estado.selecao) renderPainel();
      } else {
        estado.continente = b.dataset.filtro || null;
        const c = estado.continente && dados.continentes[estado.continente];
        if (c) girarPara(c.centro);
        atualizarLigacoes();
        renderPainel();
      }
      renderFiltros(); pedirDesenho();
    }
    view.querySelector('#globo-filtros').addEventListener('click', aoFiltrar);
    view.querySelector('#globo-filtros-resumo').addEventListener('click', aoFiltrar);
    view.querySelector('#globo-filtros-botao').addEventListener('click', () => abrirFiltros(!filtrosAbertos));
    // clicar fora do painel de filtros fecha o painel
    const aoClicarFora = ev => {
      if (!vivo()) return document.removeEventListener('pointerdown', aoClicarFora);
      if (!filtrosAbertos) return;
      if (ev.target.closest && (ev.target.closest('#globo-filtros') || ev.target.closest('#globo-filtros-botao'))) return;
      filtrosAbertos = false; renderFiltros();
    };
    document.addEventListener('pointerdown', aoClicarFora);

    // linha do tempo
    slider.addEventListener('input', () => definirAno(anoDaPos(Number(slider.value) / 10000), { mover: false }));
    slider.addEventListener('keydown', ev => {
      if (['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].includes(ev.key)) {
        ev.preventDefault();
        definirAno(proximoAno(estado.ano, ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : -1));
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
      if (estado.ano >= anoMax()) definirAno(anoMin());
      play.textContent = '❚❚';
      timerPlay = setInterval(() => {
        if (!vivo() || estado.ano >= anoMax() || estado.modo !== 'terra') return pararPlay();
        definirAno(proximoAno(estado.ano, 1));
      }, 120);
    });

    // controles do sistema solar
    const solarPlay = view.querySelector('#solar-play');
    solarPlay.addEventListener('click', () => {
      estado.tocandoSolar = !estado.tocandoSolar;
      solarPlay.textContent = estado.tocandoSolar ? '❚❚' : '▶';
    });
    view.querySelector('#solar-velocidades').addEventListener('click', ev => {
      const b = ev.target.closest('[data-vel]');
      if (!b) return;
      estado.velocidade = Number(b.dataset.vel);
      view.querySelectorAll('[data-vel]').forEach(x => x.classList.toggle('chip-active', x === b));
      if (!estado.tocandoSolar) solarPlay.click();
    });
    view.querySelector('#solar-hoje').addEventListener('click', () => { estado.data = new Date(); desenhar(); });

    const aoRedimensionar = () => { if (!vivo()) return window.removeEventListener('resize', aoRedimensionar); medir(); pedirDesenho(); };
    window.addEventListener('resize', aoRedimensionar);
    renderFiltros();
    renderMarcas();
    medir();
    definirAno(estado.ano);
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.globo = { render, carregarDados };
})();
