// Painel de progresso: visão consolidada de todos os testes, revisões pendentes e backup.
(function () {
  const E = window.Eschool;
  const esc = s => E.md.esc(s);

  function nomeTema(id) { const c = E.data.contexto(id); return c ? c.tema.titulo : id; }

  function render(view) {
    const prog = E.store.progresso();
    const cons = E.analise.consolidar(prog.tentativas);
    const pend = E.analise.revisoesPendentes(prog.temas);
    const temas = Object.values(cons.temas).sort((a, b) => (a.dominio || 0) - (b.dominio || 0));
    const c = cons.calibracao.contagem;
    const vazio = !prog.tentativas.length;

    view.innerHTML = `
      <div class="page-header"><h1>📈 Meu progresso</h1>
        <p class="page-subtitle">O que você sabe, medido pelos seus testes. Testes recentes pesam mais: o conhecimento que não é usado vai se perdendo.</p></div>

      ${vazio ? `<div class="licao-vazia"><h2>Nenhum teste feito ainda</h2><p>Escolha um tema na <a href="#/enciclopedia">Enciclopédia</a>, leia a lição e faça um teste. Seu progresso aparece aqui.</p></div>` : `
      <div class="resumo-numeros">
        <div><strong>${cons.totalTestes}</strong><span>testes</span></div>
        <div><strong>${Object.keys(cons.temas).length}</strong><span>temas testados</span></div>
        <div><strong>${cons.totalRespostas}</strong><span>perguntas respondidas</span></div>
        <div><strong>${E.ui.pct(cons.notaMedia)}</strong><span>nota média</span></div>
      </div>

      <section class="camada"><h2>🔁 Revisões para hoje</h2>
        ${pend.length ? pend.map(p => `<a class="tema-linha" href="#/teste/${encodeURIComponent(p.temaId)}"><span><strong>${esc(nomeTema(p.temaId))}</strong></span><span class="tema-linha-meta">${p.atrasoDias > 0 ? `atrasada ${p.atrasoDias} dia(s)` : 'hoje'} · última nota ${E.ui.pct(p.ultima_nota)}</span></a>`).join('')
          : '<p class="hint">Nada para revisar hoje.</p>'}
      </section>

      <div class="camadas-grid">
        <section class="camada"><h2>Domínio por matéria</h2>
          ${E.data.catalogo.materias.filter(m => cons.materias[m.id]).map(m => E.ui.barra(cons.materias[m.id].dominio, { rotulo: `${m.icone} ${m.nome}`, detalhe: `${cons.materias[m.id].temas} tema(s)` })).join('')}</section>

        <section class="camada"><h2>Domínio por tema</h2>
          ${temas.map(t => `<a href="#/tema/${encodeURIComponent(t.temaId)}" class="barra-link">${E.ui.barra(t.dominio, { rotulo: nomeTema(t.temaId), detalhe: `${t.testes} teste(s)` })}</a>`).join('')}</section>

        <section class="camada"><h2>Conceitos a reforçar</h2>
          ${cons.conceitos.filter(k => k.score < 0.7).slice(0, 12).map(k => E.ui.barra(k.score, { rotulo: k.rotulo, detalhe: `${k.n}x` })).join('') || '<p class="hint">Nenhum conceito abaixo de 70%.</p>'}</section>

        <section class="camada"><h2>Nível de raciocínio</h2>
          <p class="hint">${cons.teto ? `Você sustenta bem até <strong>${esc(cons.teto.nome)}</strong>.` : 'Ainda não há nível com 70% ou mais.'}</p>
          ${cons.bloom.map(b => E.ui.barra(b.n ? b.score : null, { rotulo: b.nome, detalhe: b.n ? `${b.n}x` : 'não medido' })).join('')}</section>

        <section class="camada"><h2>Confiança x acerto</h2>
          <div class="quadrantes">
            <div class="quad quad-dominio"><strong>${c.dominio}</strong><span>Domínio</span></div>
            <div class="quad quad-fragil"><strong>${c.fragil}</strong><span>Acerto frágil</span></div>
            <div class="quad quad-lacuna"><strong>${c.lacuna}</strong><span>Lacuna</span></div>
            <div class="quad quad-equivoco"><strong>${c.equivoco}</strong><span>Erro convicto</span></div>
          </div>
          <p>${esc(cons.calibracao.leitura)}${cons.calibracao.indice != null ? ` <small>(índice de calibração: ${E.ui.pct(cons.calibracao.indice)})</small>` : ''}</p></section>

        <section class="camada"><h2>Últimos testes</h2>
          ${prog.tentativas.slice(-12).reverse().map(t => `<div class="tema-linha"><span>${esc(nomeTema(t.temaId))} <small>${esc((E.quiz.MODOS[t.modo] || {}).nome || E.desafio.NOMES_MODO[t.modo] || t.modo)}</small></span><span class="tema-linha-meta">${E.ui.data(t.data)} · <strong style="color:${E.ui.corNivel(t.nota)}">${E.ui.pct(t.nota)}</strong></span></div>`).join('')}</section>
      </div>`}

      <section class="camada"><h2>Backup</h2>
        <p class="hint">Seu progresso, as lições geradas por IA, as perguntas geradas e as páginas do caderno ficam só neste navegador. Exporte um backup para não perder e para levar para outro computador.</p>
        <div class="acoes-linha">
          <button class="secondary-btn" id="exportar">⬇️ Exportar backup</button>
          <label class="secondary-btn arquivo-btn">⬆️ Importar backup<input type="file" id="importar" accept="application/json,.json" hidden/></label>
          ${vazio ? '' : '<button class="link-btn perigo" id="zerar">Apagar meu progresso</button>'}
        </div>
        <p id="backup-status" class="hint"></p>
      </section>`;

    view.querySelector('#exportar').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(E.store.exportar(), null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `eschool-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    view.querySelector('#importar').addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try { E.store.importar(JSON.parse(await f.text())); render(view); view.querySelector('#backup-status').textContent = 'Backup importado ✓'; }
      catch (err) { view.querySelector('#backup-status').textContent = 'Não consegui importar: ' + err.message; }
    });
    const zerar = view.querySelector('#zerar');
    if (zerar) zerar.addEventListener('click', () => {
      if (confirm('Apagar todo o histórico de testes e revisões deste navegador? As lições geradas continuam salvas. Exporte um backup antes se quiser guardar.')) { E.store.apagarProgresso(); render(view); }
    });
  }

  E.progressoView = { render };
})();
