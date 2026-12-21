// Modo claro e escuro. A escolha fica no localStorage: "claro", "escuro" ou "sistema" (segue o aparelho).
// O <head> já aplica o tema antes de pintar a página (sem piscar); aqui ficam o botão do topo e a escolha em Configurações.
(function () {
  const LS = 'eschool.tema';
  const midia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function preferencia() {
    const p = localStorage.getItem(LS);
    return p === 'claro' || p === 'escuro' ? p : 'sistema';
  }
  function resolvido(pref = preferencia()) {
    if (pref === 'sistema') return midia && midia.matches ? 'escuro' : 'claro';
    return pref;
  }

  function aplicar(pref = preferencia()) {
    const tema = resolvido(pref);
    document.documentElement.dataset.tema = tema;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = tema === 'escuro' ? '#13151b' : '#f6f4ee';
    const btn = document.getElementById('btn-tema');
    if (btn) {
      const rotulo = tema === 'escuro' ? 'Mudar para o modo claro' : 'Mudar para o modo escuro';
      btn.title = rotulo; btn.setAttribute('aria-label', rotulo);
    }
    document.querySelectorAll('input[name="aparencia"]').forEach(r => { r.checked = r.value === pref; });
    window.dispatchEvent(new CustomEvent('eschool:tema', { detail: { tema } }));
  }

  /** Troca com um esmaecimento curto quando o navegador permite (View Transitions). */
  function definir(pref) {
    if (pref === 'sistema') localStorage.removeItem(LS); else localStorage.setItem(LS, pref);
    const reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !reduzir) document.startViewTransition(() => aplicar(pref));
    else aplicar(pref);
  }

  function alternar() {
    const btn = document.getElementById('btn-tema');
    if (btn) { btn.classList.add('girando'); setTimeout(() => btn.classList.remove('girando'), 260); }
    setTimeout(() => definir(resolvido() === 'escuro' ? 'claro' : 'escuro'), btn ? 120 : 0);
  }

  function init() {
    aplicar();
    const btn = document.getElementById('btn-tema');
    if (btn) btn.addEventListener('click', alternar);
    document.querySelectorAll('input[name="aparencia"]').forEach(r => r.addEventListener('change', () => { if (r.checked) definir(r.value); }));
    if (midia) {
      const mudou = () => { if (preferencia() === 'sistema') aplicar('sistema'); };
      if (midia.addEventListener) midia.addEventListener('change', mudou); else if (midia.addListener) midia.addListener(mudou);
    }
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.tema = { preferencia, resolvido, definir, alternar, aplicar };
  document.addEventListener('DOMContentLoaded', init);
})();
