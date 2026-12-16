// Painel de configurações — chave de API OpenRouter e modelo (Seção 11 da spec).
(function () {
  function el(id) { return document.getElementById(id); }

  function open() {
    el('settings-api-key').value = window.Eschool.openrouter.getApiKey();
    el('settings-model').value = window.Eschool.openrouter.getModel();
    document.getElementById('settings-panel').classList.remove('hidden');
    document.getElementById('overlay').classList.remove('hidden');
  }

  function close() {
    document.getElementById('settings-panel').classList.add('hidden');
    window.Eschool.chat && window.Eschool.chat.maybeHideOverlay();
  }

  function save() {
    const key = el('settings-api-key').value.trim();
    const model = el('settings-model').value.trim() || window.Eschool.openrouter.DEFAULT_MODEL;
    window.Eschool.openrouter.setApiKey(key);
    window.Eschool.openrouter.setModel(model);
    const status = el('settings-status');
    status.textContent = 'Salvo ✓';
    window.dispatchEvent(new HashChangeEvent('hashchange')); // redesenha a tela com a chave nova
    setTimeout(() => { status.textContent = ''; }, 2000);
  }

  function init() {
    el('btn-open-settings').addEventListener('click', open);
    el('settings-close-btn').addEventListener('click', close);
    el('settings-save-btn').addEventListener('click', save);
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.settings = { open, close, save, init };

  document.addEventListener('DOMContentLoaded', init);
})();
