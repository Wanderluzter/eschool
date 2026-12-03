# Eschool — Protótipo (App Web)

Protótipo funcional da plataforma de aprendizado multidisciplinar "Eschool": chat com agentes de IA, glossário navegável, trilhas de aprendizado e ferramentas de apoio (calculadora, mapa mundi, tabela periódica).

Este app é **estático** (HTML/CSS/JS puro, sem build step) e roda inteiramente no seu navegador.

## Como rodar

Como o app usa `fetch()` para carregar os arquivos de dados em `data/`, ele precisa ser servido por um servidor HTTP local (abrir o `index.html` direto com duplo clique, via `file://`, não funciona em todos os navegadores por causa de CORS).

Opção mais simples, com Python (já vem instalado na maioria dos sistemas):

```bash
cd app
python3 -m http.server 8000
```

Depois abra **http://localhost:8000** no navegador.

Alternativas: `npx serve .` (Node) ou a extensão "Live Server" do VS Code.

## Configurando o chat (OpenRouter)

O chat com os agentes (Orquestrador, Matemática, História, Filosofia) usa a API da **OpenRouter** para gerar respostas reais.

1. Crie uma conta gratuita e uma chave de API em **https://openrouter.ai/keys**.
2. No app, clique no ícone ⚙️ (Configurações) no topo da tela.
3. Cole sua chave no campo "Chave de API da OpenRouter" e clique em Salvar.
4. (Opcional) Troque o modelo padrão (`openai/gpt-4o-mini`) por outro suportado pela OpenRouter — inclusive modelos gratuitos marcados com `:free`.

A chave fica salva **apenas no localStorage do seu navegador** — nunca é enviada para nenhum servidor além da própria OpenRouter.

## Estrutura do projeto

```
app/
  index.html            shell principal do app (nav, painéis globais)
  css/style.css         estilos
  js/
    app.js              router (SPA baseada em hash)
    agents.js            prompts de sistema do orquestrador + agentes especialistas
    openrouter.js        integração client-side com a API da OpenRouter
    chat.js              painel de chat global
    notepad.js            bloco de notas on-demand (persistente)
    settings.js           painel de configurações (chave de API)
    glossary.js           telas do glossário (lista + página por termo)
    trilhas.js            telas de trilhas (grafo de pré-requisitos + atividades)
    tools/
      calculator.js       calculadora
      worldmap.js          mapa mundi navegável (SVG real, gerado a partir do Natural Earth)
      periodic.js          tabela periódica interativa
  data/
    trilhas.json          grafo de temas das 3 áreas piloto (Matemática, História, Filosofia)
    glossario.json         verbetes do glossário, com referências visuais
    atividades.json        banco de atividades por tema
    countries.json         dados de ~170 países (continente, capital, idioma, moeda)
    periodic-table.json    dados dos 118 elementos químicos
    world-index.json       índice auxiliar id → nome de país
  assets/
    world-map.svg          mapa mundi em SVG (177 países, projeção Natural Earth)
```

## O que já funciona (protótipo)

- Chat com 4 agentes (Orquestrador + Matemática + História + Filosofia), acessível em qualquer tela via botão flutuante 💬.
- Modo socrático (padrão) vs. modo direto, alternável no próprio painel de chat.
- Bloco de notas pessoal (📝), salvo automaticamente no navegador.
- Glossário com página própria por termo (16 verbetes nas 3 áreas piloto), com imagens de referência histórica/visual quando disponíveis.
- Trilhas com grafo de pré-requisitos (8 temas por área) e atividades práticas por tema.
- Calculadora científica básica.
- Mapa mundi real e navegável (clique em qualquer país para ver capital, continente, idioma e moeda).
- Tabela periódica interativa com os 118 elementos.

## O que ainda não existe (próximos passos)

- Demais áreas do conhecimento além das 3 piloto (ver spec, Seção 3.4).
- Diagnóstico inicial adaptativo e acompanhamento de progresso do aprendiz.
- Mapa mundi em 3D com filtro de época histórica (visão de futuro registrada na spec, Seção 10.6).
- Backend/persistência em nuvem (hoje tudo fica local no navegador via `localStorage`).

A especificação completa do produto (visão, arquitetura de agentes, modelo de dados) está no documento `spec-projeto-aprendizado-agentes.md`, mantido no Claude Project "Eschool".

## Como os dados em app/data/ e app/assets/world-map.svg foram gerados

`countries.json`, `periodic-table.json`, `world-index.json` e `world-map.svg` não foram escritos à mão — são gerados por pequenos scripts Node a partir de pacotes npm públicos (determinísticos: rodar de novo produz o mesmo resultado):

```bash
npm install --no-save world-atlas topojson-client d3-geo countries-list periodic-table-data
node gen_map.js          # gera app/assets/world-map.svg + app/data/world-index.json
node merge_countries.js  # gera app/data/countries.json (cruza world-index.json com countries-list)
node gen_periodic.js     # gera app/data/periodic-table.json
```

Os três scripts (`gen_map.js`, `merge_countries.js`, `gen_periodic.js`) estão documentados e reproduzidos no artifact/relatório de código que acompanha este README.
