// Bloco de notas on-demand (Seção 10.2 da spec) — persistente entre sessões via localStorage.
(function () {
  const LS_NOTES = 'eschool.notepad.content';
  let saveTimeout = null;

  function el(id) { return document.getElementById(id); }

  function open() {
    const textarea = el('notepad-textarea');
    textarea.value = localStorage.getItem(LS_NOTES) || '';
    document.getElementById('notepad-panel').classList.remove('hidden');
    document.getElementById('overlay').classList.remove('hidden');
    textarea.focus();
  }

  function close() {
    document.getElementById('notepad-panel').classList.add('hidden');
    window.Eschool.chat && window.Eschool.chat.maybeHideOverlay();
  }

  function scheduleSave() {
    const status = el('notepad-save-status');
    status.textContent = 'salvando…';
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      localStorage.setItem(LS_NOTES, el('notepad-textarea').value);
      status.textContent = 'salvo ✓';
      setTimeout(() => { if (status.textContent === 'salvo ✓') status.textContent = ''; }, 1500);
    }, 400);
  }

  function appendNote(text) {
    const current = localStorage.getItem(LS_NOTES) || '';
    const next = current ? `${current}\n\n${text}` : text;
    localStorage.setItem(LS_NOTES, next);
    if (!document.getElementById('notepad-panel').classList.contains('hidden')) {
      el('notepad-textarea').value = next;
    }
  }

  function init() {
    el('btn-open-notepad').addEventListener('click', open);
    el('notepad-close-btn').addEventListener('click', close);
    el('notepad-textarea').addEventListener('input', scheduleSave);
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.notepad = { open, close, appendNote, init };

  document.addEventListener('DOMContentLoaded', init);
})();
