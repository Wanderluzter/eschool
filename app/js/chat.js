// Painel de chat global — acessível em qualquer tela do app (Seção 10.1 da spec).
(function () {
  const LS_HISTORY = 'eschool.chat.history';
  const LS_AGENT = 'eschool.chat.agent';

  let history = []; // [{role, content}] — sem o system prompt
  let currentAgentId = localStorage.getItem(LS_AGENT) || window.Eschool.ORCHESTRATOR_ID;
  let pendingContext = null; // texto de contexto vindo de outra tela (ex.: "Explique o termo X")

  function loadHistory() {
    try {
      const raw = localStorage.getItem(LS_HISTORY);
      history = raw ? JSON.parse(raw) : [];
    } catch (e) { history = []; }
  }
  function saveHistory() {
    localStorage.setItem(LS_HISTORY, JSON.stringify(history.slice(-40)));
  }

  function el(id) { return document.getElementById(id); }

  function populateAgentSelect() {
    const select = el('chat-agent-select');
    select.innerHTML = '';
    Object.values(window.Eschool.AGENTS).forEach(agent => {
      const opt = document.createElement('option');
      opt.value = agent.id;
      opt.textContent = `${agent.icone} ${agent.nome}`;
      select.appendChild(opt);
    });
    select.value = currentAgentId;
  }

  function renderMessages() {
    const box = el('chat-messages');
    box.innerHTML = '';
    if (history.length === 0) {
      const agent = window.Eschool.AGENTS[currentAgentId];
      const empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.innerHTML = `<div class="chat-empty-icon">${agent.icone}</div><p>${agent.descricao}</p><p class="chat-empty-hint">Pergunte qualquer coisa — o agente vai te situar na trilha e propor uma atividade ao final.</p>`;
      box.appendChild(empty);
      return;
    }
    for (const msg of history) {
      const div = document.createElement('div');
      div.className = `chat-msg chat-msg-${msg.role}`;
      div.innerHTML = `${msg.rota ? rotaHTML(msg.rota) : ''}<div class="chat-msg-bubble">${formatContent(msg.content)}</div>`;
      box.appendChild(div);
    }
    box.scrollTop = box.scrollHeight;
  }

  // "🧭 → 📐 Matemática + ⚛️ Física": por onde o Orquestrador mandou a pergunta
  function rotaHTML(rota) {
    const A = window.Eschool.AGENTS;
    const nomes = (rota || []).filter(id => A[id]).map(id => `${A[id].icone} ${A[id].nome}`);
    return `<div class="chat-rota">🧭 → ${nomes.length ? nomes.join(' + ') : 'Orquestrador'}</div>`;
  }

  function formatContent(text) {
    const escaped = (text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return escaped.replace(/\n/g, '<br/>');
  }

  function setContextBanner(text) {
    const banner = el('chat-context-banner');
    if (text) {
      banner.textContent = `Contexto: ${text}`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  async function sendMessage(userText) {
    const agent = window.Eschool.AGENTS[currentAgentId];
    const socratic = el('chat-socratic-toggle').checked;

    history.push({ role: 'user', content: userText });
    renderMessages();
    saveHistory();

    const sendBtn = el('chat-send-btn');
    sendBtn.disabled = true;
    sendBtn.textContent = '…';

    // placeholder de resposta (para streaming)
    const box = el('chat-messages');
    const placeholder = document.createElement('div');
    placeholder.className = 'chat-msg chat-msg-assistant';
    placeholder.innerHTML = `<div class="chat-msg-bubble chat-typing">Pensando…</div>`;
    box.appendChild(placeholder);
    box.scrollTop = box.scrollHeight;

    const O = window.Eschool.orquestrador;
    let rota = null;
    const onChunk = (delta, fullSoFar) => {
      placeholder.querySelector('.chat-msg-bubble').innerHTML = formatContent(fullSoFar);
      box.scrollTop = box.scrollHeight;
    };

    try {
      let full;
      if (agent.id === window.Eschool.ORCHESTRATOR_ID) {
        full = await O.responder({
          history, socratico: socratic, contexto: pendingContext, onChunk,
          onRota: r => {
            rota = r.materias;
            placeholder.insertAdjacentHTML('afterbegin', rotaHTML(rota));
          },
        });
      } else {
        full = await O.responderComo(agent.id, { history, socratico: socratic, contexto: pendingContext, onChunk });
      }
      if (!full) full = '(sem resposta do modelo)';
      history.push({ role: 'assistant', content: full, ...(rota ? { rota } : {}) });
      saveHistory();
      renderMessages();
    } catch (err) {
      placeholder.remove();
      if (String(err.message).includes('NO_API_KEY')) {
        const div = document.createElement('div');
        div.className = 'chat-msg chat-msg-system';
        div.innerHTML = `<div class="chat-msg-bubble chat-error">Você ainda não configurou uma chave de API da OpenRouter. Abra ⚙️ Configurações no topo da tela para colar sua chave (é grátis criar uma em openrouter.ai/keys).</div>`;
        box.appendChild(div);
      } else {
        const div = document.createElement('div');
        div.className = 'chat-msg chat-msg-system';
        div.innerHTML = `<div class="chat-msg-bubble chat-error">Erro ao falar com a OpenRouter: ${formatContent(err.message)}</div>`;
        box.appendChild(div);
      }
      box.scrollTop = box.scrollHeight;
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Enviar';
    }
  }

  function openChat({ agentId, context } = {}) {
    if (agentId && window.Eschool.AGENTS[agentId]) {
      currentAgentId = agentId;
      localStorage.setItem(LS_AGENT, currentAgentId);
      el('chat-agent-select').value = currentAgentId;
    }
    pendingContext = context || null;
    setContextBanner(pendingContext);
    document.getElementById('chat-panel').classList.remove('hidden');
    document.getElementById('overlay').classList.remove('hidden');
    el('chat-input').focus();
  }

  function closeChat() {
    document.getElementById('chat-panel').classList.add('hidden');
    maybeHideOverlay();
  }

  function maybeHideOverlay() {
    const anyOpen = !document.getElementById('chat-panel').classList.contains('hidden')
      || !document.getElementById('notepad-panel').classList.contains('hidden')
      || !document.getElementById('settings-panel').classList.contains('hidden');
    if (!anyOpen) document.getElementById('overlay').classList.add('hidden');
  }

  async function init() {
    loadHistory();

    el('chat-agent-select').addEventListener('change', (e) => {
      currentAgentId = e.target.value;
      localStorage.setItem(LS_AGENT, currentAgentId);
      renderMessages();
    });

    el('chat-fab').addEventListener('click', () => openChat());
    el('btn-open-chat').addEventListener('click', () => openChat());
    el('chat-close-btn').addEventListener('click', closeChat);
    el('chat-clear-btn').addEventListener('click', () => {
      if (confirm('Limpar todo o histórico desta conversa?')) {
        history = [];
        saveHistory();
        renderMessages();
      }
    });

    el('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = el('chat-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      sendMessage(text);
    });

    document.getElementById('overlay').addEventListener('click', () => {
      closeChat();
      window.Eschool.notepad && window.Eschool.notepad.close();
      window.Eschool.settings && window.Eschool.settings.close();
    });

    await window.Eschool.data.ready; // os agentes de cada matéria são registrados ao carregar os dados
    if (!window.Eschool.AGENTS[currentAgentId]) currentAgentId = window.Eschool.ORCHESTRATOR_ID;
    populateAgentSelect();
    renderMessages();
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.chat = { openChat, closeChat, init, maybeHideOverlay };

  document.addEventListener('DOMContentLoaded', init);
})();
