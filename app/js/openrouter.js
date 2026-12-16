// Integração client-side com a API da OpenRouter (compatível com chat/completions estilo OpenAI).
// A chave de API fica salva apenas no localStorage do navegador do usuário — nunca é enviada
// a nenhum servidor além da própria OpenRouter.

const LS_KEY_API = 'eschool.openrouter.apiKey';
const LS_KEY_MODEL = 'eschool.openrouter.model';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';

function getApiKey() {
  return localStorage.getItem(LS_KEY_API) || '';
}
function setApiKey(key) {
  localStorage.setItem(LS_KEY_API, key || '');
}
function getModel() {
  return localStorage.getItem(LS_KEY_MODEL) || DEFAULT_MODEL;
}
function setModel(model) {
  localStorage.setItem(LS_KEY_MODEL, model || DEFAULT_MODEL);
}

/**
 * Envia uma conversa para a OpenRouter e retorna a resposta do assistente (texto completo).
 * messages: [{role:'system'|'user'|'assistant', content:'...'}]
 */
async function chatCompletion(messages, { onChunk, temperature, maxTokens } = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }
  const model = getModel();

  const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.href,
      'X-Title': 'Eschool - Enciclopédia de Aprendizado',
    },
    body: JSON.stringify({
      model,
      messages,
      stream: !!onChunk,
      ...(temperature != null ? { temperature } : {}),
      ...(maxTokens ? { max_tokens: maxTokens } : {}),
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`OPENROUTER_ERROR_${resp.status}: ${errText.slice(0, 300)}`);
  }

  if (!onChunk) {
    const data = await resp.json();
    return data.choices?.[0]?.message?.content || '';
  }

  // streaming (SSE)
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload);
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          full += delta;
          onChunk(delta, full);
        }
      } catch (e) { /* ignora linhas incompletas */ }
    }
  }
  return full;
}

window.Eschool = window.Eschool || {};
window.Eschool.openrouter = { getApiKey, setApiKey, getModel, setModel, chatCompletion, DEFAULT_MODEL };
