// Ferramenta: Calculadora (Seção 10.5 da spec).
(function () {
  function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <a class="back-link" href="#/ferramentas">← Voltar às ferramentas</a>
        <h1>🧮 Calculadora</h1>
      </div>
      <div class="calculator">
        <input id="calc-display" type="text" readonly value="0" />
        <div class="calc-grid">
          <button class="calc-btn calc-btn-op" data-key="clear">C</button>
          <button class="calc-btn calc-btn-op" data-key="(">(</button>
          <button class="calc-btn calc-btn-op" data-key=")">)</button>
          <button class="calc-btn calc-btn-op" data-key="/">÷</button>

          <button class="calc-btn" data-key="7">7</button>
          <button class="calc-btn" data-key="8">8</button>
          <button class="calc-btn" data-key="9">9</button>
          <button class="calc-btn calc-btn-op" data-key="*">×</button>

          <button class="calc-btn" data-key="4">4</button>
          <button class="calc-btn" data-key="5">5</button>
          <button class="calc-btn" data-key="6">6</button>
          <button class="calc-btn calc-btn-op" data-key="-">−</button>

          <button class="calc-btn" data-key="1">1</button>
          <button class="calc-btn" data-key="2">2</button>
          <button class="calc-btn" data-key="3">3</button>
          <button class="calc-btn calc-btn-op" data-key="+">+</button>

          <button class="calc-btn" data-key="0">0</button>
          <button class="calc-btn" data-key=".">.</button>
          <button class="calc-btn" data-key="sqrt">√</button>
          <button class="calc-btn calc-btn-eq" data-key="=">=</button>

          <button class="calc-btn calc-btn-sci" data-key="^">x^y</button>
          <button class="calc-btn calc-btn-sci" data-key="%">%</button>
          <button class="calc-btn calc-btn-sci" data-key="sin(">sin</button>
          <button class="calc-btn calc-btn-sci" data-key="cos(">cos</button>
        </div>
      </div>
    `;

    let expr = '';
    const display = container.querySelector('#calc-display');

    function safeEval(input) {
      // Substituições seguras de notação de calculadora para JS Math.
      let js = input
        .replace(/\^/g, '**')
        .replace(/sqrt\(/g, 'Math.sqrt(')
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/%/g, '/100');
      if (!/^[0-9+\-*/().\s,MathsqrtincoPI*]*$/.test(js.replace(/Math\.(sqrt|sin|cos)/g, ''))) {
        throw new Error('Expressão inválida');
      }
      // eslint-disable-next-line no-new-func
      return Function(`"use strict"; return (${js});`)();
    }

    container.querySelectorAll('.calc-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        if (key === 'clear') {
          expr = '';
        } else if (key === '=') {
          try {
            const result = safeEval(expr || '0');
            expr = String(Number.isFinite(result) ? +result.toFixed(10) : 'Erro');
          } catch (e) {
            expr = 'Erro';
          }
        } else if (key === 'sqrt') {
          expr += 'sqrt(';
        } else {
          expr += key;
        }
        display.value = expr || '0';
      });
    });
  }

  window.Eschool = window.Eschool || {};
  window.Eschool.tools = window.Eschool.tools || {};
  window.Eschool.tools.calculator = { render };
})();
