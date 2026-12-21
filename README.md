# Eschool — enciclopédia de estudo e teste de conhecimento

O Eschool é um ambiente pessoal de aprendizado: uma enciclopédia com 14 matérias e 193 temas, lição por tema, testes com perguntas geradas por IA (múltipla escolha, várias corretas, verdadeiro ou falso, resposta curta e dissertativa) e uma análise do que você sabe em cinco camadas. Tem um agente de IA especialista para cada matéria, coordenados por um Orquestrador, trilhas em forma de linha do tempo (por matéria e uma geral, com as ligações entre matérias), glossário e as ferramentas de apoio (calculadora, mapa mundi, tabela periódica).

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

## Publicação na Vercel

O app fica na pasta `app/`, não na raiz do repositório. O `vercel.json` na raiz faz a Vercel servir o conteúdo de `app/` no endereço principal (por exemplo, `/` abre `app/index.html` e `/css/style.css` abre `app/css/style.css`). Não há etapa de build: no projeto da Vercel, o Framework Preset fica em "Other" e o Root Directory fica vazio (raiz do repositório).

## Configurando a IA (OpenRouter)

O chat com os agentes, a geração de lições, a geração de perguntas e a correção das respostas abertas usam a API da **OpenRouter**. Sem chave, o app continua funcionando: as lições prontas e o banco de perguntas ficam disponíveis, e as respostas abertas são corrigidas por autoavaliação com a rubrica.

1. Crie uma conta gratuita e uma chave de API em **https://openrouter.ai/keys**.
2. No app, clique no ícone ⚙️ (Configurações) no topo da tela.
3. Cole sua chave no campo "Chave de API da OpenRouter" e clique em Salvar.
4. (Opcional) Troque o modelo padrão (`openai/gpt-4o-mini`) por outro suportado pela OpenRouter — inclusive modelos gratuitos marcados com `:free`.

A chave fica salva **apenas no localStorage do seu navegador** — nunca é enviada para nenhum servidor além da própria OpenRouter.

## Estrutura do projeto

```
app/
  index.html            shell principal do app (nav, painéis globais)
  css/style.css         estilos (visual de caderno, com variáveis para o modo claro e o escuro)
  css/laboratorio.css   estilos do Laboratório (Museu 3D e bancadas), com as mesmas variáveis
  js/
    app.js              router (SPA baseada em hash), início e sobre
    enciclopedia.js      matérias, temas e página de lição (com geração por IA)
    teste.js             fluxo do teste: formato, perguntas, correção, resultado
    progresso.js         painel de progresso, revisões e backup
    desafio-core.js      regras do Desafio, sem tela: temas estudados, sorteio, sequência de dias, estado salvo
    desafio.js           Desafio (#/desafio): desafio do dia com sequência e modo infinito
    quiz/engine.js       tipos de pergunta, validação, correção local e seleção adaptativa
    analise.js           análise em camadas, consolidação e revisão espaçada
    ia.js                prompts de lição, de perguntas e de correção por rubrica
    store.js             progresso, lições e perguntas geradas (localStorage), exportar/importar
    migracao.js          passa os dados salvos com ids antigos de temas e matérias para os ids novos
    data.js              carrega catálogo, lições e bancos de perguntas
    markdown.js          renderizador de Markdown seguro para as lições
    ui.js                pequenos componentes visuais compartilhados
    agents.js            orquestrador, agente de glossário e um agente especialista por matéria (prompts montados de data/agentes.json)
    orquestrador.js      roteamento das perguntas, base de conhecimento de cada agente e respostas conjuntas
    openrouter.js        integração client-side com a API da OpenRouter
    chat.js              painel de chat global
    tema.js               modo claro e escuro (botão do topo e escolha em Configurações)
    caderno-core.js       regras do caderno, sem tela: páginas, busca, ordem, migração, Markdown
    caderno.js            caderno: painel lateral (Alt+N) e tela cheia em #/caderno
    settings.js           painel de configurações (aparência, chave de API)
    glossary.js           telas do glossário (lista + página por termo)
    trilhas.js            linhas do tempo: geral (uma linha por matéria, com ligações entre matérias) e por matéria (uma linha por área)
    globo/
      tempo.js             escala da linha do tempo (log no tempo profundo, linear na história)
      fronteiras.js        decodifica as fronteiras históricas e diz quais existiam em cada ano
      nomes.js             nomes em português para os Estados (dicionário + Intl.DisplayNames)
      solar.js             posição dos planetas numa data (elementos keplerianos do JPL)
      oceanos.js           diz em que oceano fica um ponto de água (para o clique no globo) e monta as regiões de cada oceano
      paleo.js             deriva dos continentes: leva o litoral de cada pedaço para onde estava na época
      ligacoes.js          ligações e trajetos: quais valem em cada ano, pontos ao longo dos arcos do globo (para setas e animações)
      view.js              aba Globo: globo 3D em tela cheia, linha do tempo, ponto escolhido com ficha no painel e linha do tempo própria, Sistema Solar e IA
    lab/
      lab.js               entrada do Laboratório (#/laboratorio) e o que as bancadas têm em comum (canvas, cores do tema, laço de animação)
      museu-dados.js       peças do Museu 3D e do acervo (objetos, obras de arte, documentos e livros): época, explicação, temas ligados e imagem do Commons
      museu-modelos.js     modelos 3D de cada objeto, feitos em código com Three.js, com a animação do mecanismo
      museu.js             Museu 3D (#/laboratorio/museu) e Acervo (#/laboratorio/acervo): palco 3D com órbita, etiquetas e ficha; linha do tempo com busca; baixa o Three.js só no palco
      fisica-core.js       contas da bancada de física: pêndulo (Runge-Kutta), lançamento, colisões e gás ideal
      fisica.js            bancada de física (#/laboratorio/fisica): pêndulo, lançamento oblíquo, colisões e gás ideal
      quimica-core.js      béquer e reações: ácidos e bases, pH aproximado, indicadores, gases, precipitados, metais e calor
      quimica.js           bancada de química (#/laboratorio/quimica): prateleira de reagentes, béquer animado e diário das reações
    tools/
      calculator.js       calculadora
      worldmap.js          mapa mundi navegável (SVG real, gerado a partir do Natural Earth)
      periodic.js          tabela periódica interativa
  data/
    catalogo.json         matérias, áreas e temas (gerado por scripts/gen_catalogo.py)
    licoes/<tema>.json     lições escritas e revisadas, com banco de perguntas
    trilhas.json          objetivos de aprendizagem antigos de 24 temas das 3 áreas piloto (mostrados no detalhe do tema)
    conexoes.json         ligações entre temas: é base para, é aplicado em, dá contexto a (gerado por scripts/gen_conexoes.py)
    agentes.json          o agente de cada matéria: persona, metodologia, regras, quando chamar outro agente e palavras-chave
    textos-materias.json  texto de apresentação de cada matéria e de cada área, com obras de referência
    glossario.json         verbetes do glossário, com referências visuais
    atividades.json        banco de atividades por tema
    countries.json         dados de ~170 países (continente, capital, idioma, moeda)
    periodic-table.json    dados dos 118 elementos químicos
    world-index.json       índice auxiliar id → nome de país
    historia/
      fronteiras.json      fronteiras de 3400 a.C. a 2024 (Cliopatria, simplificado; scripts/gen_historia_fronteiras.js)
      eras.json            eras do planeta e panoramas por continente (texto do Eschool)
      eventos.json         ~215 eventos com data e lugar, da formação da Terra até hoje (texto do Eschool)
      land-110m.json, countries-110m.json   litoral e países atuais (world-atlas / Natural Earth)
      paises-dados.json    população e PIB por país e ano, de 1960 em diante (Banco Mundial; scripts/gen_globo_paises.js)
      oceanos-continentes.json   fichas dos oceanos e continentes (texto do Eschool)
      sistema-solar.json   dados dos planetas (NASA) e elementos das órbitas (JPL)
      paleo-merdith2021.json   deriva dos continentes de 1 bilhão de anos atrás até hoje (Merdith et al. 2021; scripts/gen_paleo.py)
      ligacoes.json        59 ligações e trajetos, com tipo e categorias do filtro: rotas de comércio, viagens, migrações, guerras, difusões, fenômenos do clima, correntes e ventos (texto do Eschool)
  vendor/                  d3-array, d3-geo e topojson-client (ISC) e three.js (MIT, em vendor/three), ver LICENCAS.md
  assets/
    bandeiras/<iso2>.svg   bandeiras dos países (flag-icons, MIT)
    world-map.svg          mapa mundi em SVG (177 países, projeção Natural Earth)
```

## Enciclopédia, testes e análise

**Enciclopédia.** Cada matéria se divide em áreas, e cada área em temas ordenados com pré-requisitos e nível (Fundamentos a Especialista). Dez temas já têm lição escrita e revisada: equações do 1º grau, leis de Newton, metabolismo energético, Revolução Francesa, Sócrates e Platão, juros simples e compostos e, em TI e Computação, bits e bytes, sistemas operacionais, fundamentos de segurança da informação e controle de versão com Git. Nos demais, a IA escreve a lição completa a partir dos conceitos-chave do tema e ela fica salva no navegador, marcada como gerada por IA.

**Testes.** Três formatos: rápido (5 objetivas), completo (8 perguntas de todos os tipos, com pelo menos 2 dissertativas) e dissertativo (3 abertas). As perguntas vêm da IA, geradas a partir da lição, ou do banco do tema. A dificuldade se ajusta durante o teste: acertou, a próxima sobe um degrau; errou, desce. Antes de responder, você diz quanta certeza tem (chutei, acho que sei, tenho certeza).

**Correção.** Objetivas são corrigidas na hora. Respostas curtas aceitam variações de escrita e, quando não batem com o gabarito, vão para a IA. Dissertativas são corrigidas pela IA critério a critério da rubrica (0 a 4, com pesos), com pontos fortes, lacunas e equívocos. Sem chave, você mesmo avalia cada critério.

**Cinco camadas de análise.** 1) nota por tipo de pergunta; 2) domínio por conceito; 3) nível de raciocínio pela taxonomia de Bloom (lembrar, compreender, aplicar, analisar, avaliar, criar), com o nível mais alto que você já domina; 4) confiança x acerto, separando domínio, acerto no chute, lacuna e erro convicto, com índice de calibração; 5) evolução no tempo, em que testes recentes pesam mais (meia-vida de 30 dias). O progresso agenda revisões espaçadas (1, 3, 7, 16, 35 e 90 dias).

**Desafio.** Em `#/desafio`, perguntas sorteadas só dos temas que você já estudou: lição marcada como lida, tema já testado ou com alguma tentativa. O **desafio do dia** tem 10 perguntas, sorteadas uma vez por dia (no primeiro "Começar" do dia, no fuso do aparelho), revezando entre os temas para que um tema com muitas perguntas não tome o desafio inteiro, e deixando para o fim as perguntas do desafio de ontem. Terminar o desafio conta um dia na sequência; pular um dia zera a sequência, e o recorde fica guardado. O **modo infinito** vai até você parar, mostra os acertos seguidos e o recorde, e não conta para a sequência. As perguntas vêm do banco de cada tema (as da lição escrita, as atividades antigas e as já geradas por IA), só dos tipos corrigidos na hora: múltipla escolha, várias corretas e verdadeiro ou falso. Com a chave da OpenRouter, a IA gera perguntas novas quando faltam: para completar as 10 do dia e quando a fila do modo infinito está acabando. Sem chave, o desafio do dia usa as perguntas que houver (pode ter menos de 10) e o modo infinito repete as perguntas, embaralhadas, depois de passar por todas. As respostas entram como tentativas de cada tema (modos "Desafio do dia" e "Modo infinito"), então contam no domínio e nas análises do Progresso, mas não mudam a revisão espaçada dos temas. A sequência, o desafio de hoje e o recorde ficam na chave `eschool.desafio.v1` e entram no backup.

**Seus dados.** Tudo fica no `localStorage`. Em Progresso dá para exportar um backup em JSON e importar em outro navegador. Quando um tema muda de id (como na junção de Lógica e Programação com TI e Computação), `js/migracao.js` passa o que estava salvo com o id antigo para o novo ao abrir o app, e faz o mesmo com backups antigos importados e com links antigos (`#/tema/...`, `#/trilhas/...`).

### Como adicionar conteúdo

- **Ligações entre temas:** edite a lista em `scripts/gen_conexoes.py` e rode `python3 scripts/gen_conexoes.py app/data/catalogo.json app/data/conexoes.json` (o script recusa ids que não existem).
- **Agentes e textos das matérias:** `scripts/gen_agentes.py` e `scripts/gen_textos_materias.py`, do mesmo jeito.
- **Temas novos:** edite a lista em `scripts/gen_catalogo.py` e rode `python3 scripts/gen_catalogo.py app/data/catalogo.json`. Os ids dos temas existentes não mudam.
- **Lição escrita à mão:** crie `app/data/licoes/<id-do-tema>.json` seguindo o formato das lições que já existem (`secoes` em Markdown, `conceitos`, `erros_comuns`, `conexoes`, `questoes`) e rode o gerador de novo para marcar o tema como "lição pronta".
- **Testes automáticos:** `node tests/conteudo.test.js` confere as ligações das linhas do tempo, os agentes, os textos das matérias e o roteamento do Orquestrador. `node tests/globo.test.js` confere a linha do tempo, as fronteiras, os nomes e os dados do Globo. `node tests/motor.test.js` confere todas as perguntas das lições, a correção, a rubrica, a calibração e a revisão espaçada. `node tests/caderno.test.js` confere as regras do caderno (títulos, busca, ordem, migração do bloco antigo, backup e exportação). `node tests/desafio.test.js` confere as regras do Desafio (temas estudados, sorteio, sequência de dias, tentativas e backup). `node tests/migracao.test.js` confere a migração dos ids antigos (progresso, lições, banco, desafio, caderno, chat, backups e links). `node tests/laboratorio.test.js` confere o Laboratório: textos e modelos 3D do Museu (montam e animam sem erro), as contas de física (período do pêndulo, alcance, colisões, gás ideal) e as reações da bancada de química (pH, calor, gás, precipitados, metais).
- **Formato das perguntas:** veja `FORMATO_QUESTOES` em `app/js/ia.js`. Todo item tem `tipo`, `enunciado`, `explicacao`, `conceitos`, `bloom` e `dificuldade` (1 a 5); dissertativas têm `resposta_esperada` e `rubrica`.

## O que já funciona

- Enciclopédia, testes, análise em camadas, progresso e revisões (seção acima).
- **Desafio** (`#/desafio`): desafio do dia com 10 perguntas dos temas já estudados e sequência de dias, e modo infinito sem sequência (seção acima).
- Chat com 16 agentes: o Orquestrador, um especialista para cada uma das 14 matérias e o agente de Glossário, acessível em qualquer tela via botão flutuante 💬 (ver "Como funcionam os agentes").
- Modo socrático (padrão) vs. modo direto, alternável no próprio painel de chat.
- **Caderno** (`#/caderno`): páginas pautadas para anotar a qualquer hora. Abre de qualquer tela pelo botão do caderno no topo ou pelo atalho Alt+N, num painel lateral, e em tela cheia com a lista de páginas, busca (sem ligar para acentos), páginas fixadas no topo e modo Ver, que mostra o Markdown formatado. Na página de um tema, "Anotar sobre este tema" abre uma página ligada ao tema, com um atalho de volta para ele. Salva sozinho neste navegador (chave `eschool.caderno.v1` do localStorage), entra no backup de Progresso e cada página, ou o caderno inteiro, pode ser baixada em `.md`. Apagar mostra um aviso com Desfazer. O texto do antigo bloco de notas vira a primeira página na primeira abertura.
- **Modo claro e escuro**: o botão do sol e da lua no topo troca na hora; em Configurações dá para escolher Claro, Escuro ou Automático (segue o aparelho). A escolha fica no navegador e é aplicada antes da página aparecer, sem piscar. As animações são curtas e somem quando o sistema pede menos movimento.
- Glossário com página própria por termo (16 verbetes nas 3 áreas piloto), com imagens de referência histórica/visual quando disponíveis.
- Trilhas em linha do tempo (`#/trilhas`): a linha do tempo geral tem uma linha por matéria, do nível Fundamentos ao Especialista, com 140 ligações entre matérias (por exemplo, Revolução Industrial dá contexto às leis da termodinâmica; função exponencial é base para juros compostos e pH). Clique num tema para destacar o que leva até ele e o que ele abre, com alcance ajustável. Cada matéria tem a sua linha do tempo (`#/trilhas/<matéria>`), com uma linha por área, os temas na ordem de estudo, as ligações entre áreas e as pontes que chegam de outras matérias e saem para elas. Temas já testados mostram o seu domínio.
- Texto de apresentação em cada matéria (o que é, por que estudar, como estudar, obras de referência, texto de cada área) e um quadro do que a matéria já tem e do que falta.
- Calculadora científica básica.
- Mapa mundi real e navegável em 2D (clique em qualquer país para ver capital, continente, idioma e moeda).
- Tabela periódica interativa com os 118 elementos.
- **Globo da história** (aba Globo, `#/globo`): o planeta em 3D que você gira e aproxima, com uma linha do tempo arrastável da formação da Terra (4,54 bilhões de anos atrás) até 2024. Ao arrastar, o globo e o painel mudam na hora, do macro ao micro: a era do planeta, o panorama de cada continente, os Estados e povos com fronteira registrada naquele ano (de 3400 a.C. em diante) e os eventos com lugar no mapa. A página inteira é o globo, com a linha do tempo flutuando embaixo e o texto à direita. O botão ☰ Filtros, em cima do globo, abre um painel com chaves de ligar e desligar: o continente, os oceanos, as ligações e trajetos, as correntes e os ventos e as sete categorias das ligações, cada uma com quantas aparecem perto da data, mais os atalhos Todas, Nenhuma e Voltar ao padrão. Ao lado do botão fica um resumo do que está filtrado, com um ✕ para desfazer cada filtro sem abrir o painel; o número no botão diz quantos filtros estão mudados. O painel fecha com Esc, com o ✕ ou com um clique fora, e as escolhas ficam salvas no navegador. Clique num Estado, país, oceano, continente ou ponto vermelho para abrir uma ficha: bandeira, população e PIB do ano (Banco Mundial, de 1960 em diante), capital, moeda e idiomas e, com a chave da OpenRouter, clima, população, fauna, flora, economia, governo e política daquele lugar naquela época (marcado como texto da IA e guardado no navegador). **Ligações no mapa:** com a chave Ligações e trajetos ligada (o padrão), o globo desenha as interações entre lugares perto da data: rotas de comércio (Rota da Seda, rotas das monções, comércio transaariano, galeão de Manila, tráfico atlântico de pessoas escravizadas), viagens (Zheng He, Colombo, Vasco da Gama, Cabral, Magalhães e Elcano, Darwin, a corte portuguesa), migrações (saída da África, povoamento das Américas, expansões austronésia e banta), guerras e conquistas, difusões (agricultura, o alfabeto, o budismo, o cristianismo, o islã, o papel, os algarismos e o zero, a imprensa, o telégrafo e o rádio transatlânticos, a Peste Negra, a troca colombiana, a covid-19) e fenômenos do clima (furacões, erupções do Tambora e do Krakatoa, a nuvem de Chernobyl, a poeira do Saara que chega à Amazônia). Cada uma tem cor por tipo, seta no sentido do trajeto e um ícone; as que acontecem no ano mostrado ficam mais fortes e ganham movimento discreto (um ponto que anda pelo caminho, o furacão andando pela trilha, um pulso no lugar de origem). No painel de filtros, as sete categorias ligam e desligam cada grupo: 🏛️ Geopolítico (guerras, impérios, alianças e fronteiras), 💰 Econômico (rotas de comércio), 👣 Migrações e povos, 🧭 Explorações e viagens, 🦠 Saúde (epidemias), 🌋 Ambiental e climático (furacões, vulcões, desastres, correntes e ventos) e 💡 Cultural e científico (religiões, línguas, ideias, técnicas). Uma ligação pode estar em mais de uma categoria (o tráfico atlântico, por exemplo, é Econômico e Migrações e povos) e aparece se pelo menos uma estiver ligada; a escolha fica salva no navegador. Com a chave 🌀 Correntes e ventos aparecem as grandes correntes oceânicas, quentes e frias, os alísios e a monção, com o traço correndo no sentido da água ou do vento. Clique numa ligação, no globo ou no painel, para ver o caminho com os nomes dos lugares, a ficha e a linha do tempo do trajeto; nas fichas de eventos ligados (por exemplo, Peste Negra ou Cabral chega ao Brasil) há um botão para ver o trajeto no mapa. Quando o aparelho pede menos movimento, nada se mexe e as setas ficam também no meio do caminho. No tempo profundo (antes de 2 milhões de anos atrás) os trajetos de hoje não aparecem, porque os continentes estavam em outro lugar. O botão **Sistema solar** mostra o Sol e os oito planetas em visão heliocêntrica, com as órbitas reais (elípticas e inclinadas) e a posição de cada planeta na data, que você pode acelerar; clique num planeta para ver gravidade, atmosfera, temperatura, luas e mais.

## Como funcionam os agentes

- **Onde rodam:** no seu navegador. O app chama a API da OpenRouter direto do navegador, com a sua chave (⚙️ Configurações). Não há servidor do Eschool no meio.
- **Qual modelo:** o que você escolher em Configurações (padrão `openai/gpt-4o-mini`). Todos os agentes usam o mesmo modelo; o que muda é a especialização.
- **Como cada agente é "treinado":** não há ajuste fino de modelo (isso pediria um servidor, uma base de exemplos e custo de treino). Cada especialista é especializado por instruções e por uma base de conhecimento montada do próprio Eschool a cada pergunta:
  1. a definição dele em `data/agentes.json` (persona, metodologia, regras, o que nunca fazer, quando pedir apoio a outro agente);
  2. o mapa da matéria (áreas, temas na ordem da trilha e conceitos), o texto da matéria e as pontes com outras matérias;
  3. o seu progresso nos testes daquela matéria (domínio médio, temas fracos e fortes);
  4. trechos das lições dos temas mais ligados à pergunta (as lições escritas ou as geradas por IA e salvas no navegador).
  A mesma persona também é usada quando a IA gera a lição, as perguntas e a correção de um tema daquela matéria.
- **Orquestrador:** escolha "🧭 Orquestrador (automático)" no chat. Ele pontua a pergunta pelas palavras-chave de cada agente e pelos títulos e conceitos dos temas, sem custo. Se a pergunta não ficar clara, faz uma chamada curta à IA para classificar. Com uma matéria, o especialista responde. Com duas ou três, cada especialista escreve a sua parte em paralelo e o Orquestrador junta tudo numa resposta só, dizendo de que matéria vem cada parte. A rota aparece acima da resposta (por exemplo, "🧭 → 📐 Matemática + 💰 Educação Financeira").
- **Custo:** uma pergunta a um especialista é uma chamada à OpenRouter; uma pergunta que cruza matérias custa uma chamada por especialista mais a de integração (e, às vezes, uma chamada curta de roteamento).
- **Sem chave:** o roteamento local funciona, mas as respostas precisam da chave.

## Conferência do conteúdo

`node scripts/conferir_conteudo.js docs/conferencia-conteudo.md` gera um relatório do que cada matéria tem (texto, áreas, agente, lições escritas, atividades, glossário, ligações) e do que falta. O relatório atual está em `docs/conferencia-conteudo.md`.

## O que ainda não existe (próximos passos)

- Lições escritas e revisadas para todos os 193 temas (hoje são 10; os demais usam lição gerada por IA).
- Glossário nas matérias que ainda não têm (hoje só Matemática, História e Filosofia) e atividades prontas nas 10 que ainda não têm (hoje Matemática, História, Filosofia e TI e Computação).
- Linha do tempo histórica do conhecimento (quando cada ideia surgiu), ligada ao Globo da história.
- Diagnóstico inicial que posiciona você em cada matéria antes do primeiro tema.
- Globo da história, próximas versões: posição real dos continentes no tempo profundo (reconstruções paleogeográficas, como GPlates/PALEOMAP), relevo e textura em WebGL, luas e planetas anões no Sistema Solar, população histórica antes de 1960 com fonte citável, muito mais eventos locais (por exemplo, importados do Wikidata) e fronteiras de povos sem Estado.
- Backend/persistência em nuvem (hoje tudo fica local no navegador via `localStorage`).

A especificação completa do produto (visão, arquitetura de agentes, modelo de dados) está no documento `spec-projeto-aprendizado-agentes.md`, mantido no Claude Project "Eschool".

## Laboratório: Museu 3D e bancadas

O Laboratório (`#/laboratorio`) junta três partes que mostram na prática o que as matérias ensinam:

- **Museu 3D** (`#/laboratorio/museu/<objeto>`): oito objetos em ordem do tempo (machado de mão, roda com eixo, parafuso de Arquimedes, bússola, prensa de tipos móveis, luneta de Galileu, máquina a vapor e pilha de Volta). Cada um gira com o mouse ou o dedo, aproxima com a roda ou a pinça, mostra o mecanismo em movimento, os nomes das peças e uma ficha com como funciona, o princípio por trás e os temas da enciclopédia ligados a ele.
- **Salas de arte, documentos e livros** no mesmo Museu: 10 obras de arte (da Mona Lisa a O Grito, com Independência ou Morte de Pedro Américo), 7 documentos (do Código de Hamurabi à Lei Áurea) e 10 livros (da Epopeia de Gilgamesh a Dom Casmurro). As obras ficam num quadro com moldura e os documentos numa vitrine ou numa pedra, com pontos para observar marcados sobre a imagem. Os livros são desenhados em 3D, abrem e viram as folhas, e têm links para ler o texto no Projeto Gutenberg ou no Wikisource.
- **Acervo histórico** (`#/laboratorio/acervo`): as 35 peças numa linha do tempo por época, com busca (nome, autor, assunto) e filtros por tipo, época e matéria.
- **Bancada de física** (`#/laboratorio/fisica/<experimento>`): pêndulo (arrastável, com período medido e pela fórmula e barras de energia), lançamento oblíquo (compara até cinco trajetórias, com as setas da velocidade), colisões em uma dimensão (quantidade de movimento e energia antes e depois, restituição de 0 a 1) e gás ideal (partículas batendo nas paredes; a pressão medida nas batidas acompanha PV = nRT).
- **Bancada de química** (`#/laboratorio/quimica`): 12 reagentes para pôr num béquer (toque ou arraste) e 18 reações: neutralização com aquecimento, efervescência do bicarbonato, indicadores (fenolftaleína e repolho roxo), precipitados (cloreto de prata, hidróxidos), metal com ácido e deslocamento do cobre pelo ferro. Mostra pH aproximado, temperatura, gás liberado e um diário com a equação e a explicação de cada reação.

**Como é feito.** Os modelos 3D são montados em código (`js/lab/museu-modelos.js`) com formas simples do [three.js](https://threejs.org) (MIT, cópia local em `vendor/three/`, baixada só quando o Museu abre). Não há arquivos de modelo de terceiros. Cada modelo tem uma função `animar(fase)` que dá a pose do mecanismo para uma fase de 0 a 1, o que permite a barra de etapas. As bancadas desenham num canvas 2D e não usam biblioteca. As contas ficam em `fisica-core.js` e `quimica-core.js`, sem tela, e são conferidas por `tests/laboratorio.test.js`. Com "reduzir movimento" ligado no aparelho, nada anima sozinho: a animação começa parada e anda pela barra ou pelos botões.

**Imagens das obras e documentos.** Vêm do [Wikimedia Commons](https://commons.wikimedia.org), só de obras em domínio público (ou fotos com licença livre, indicada na ficha), e são carregadas de lá pelo navegador quando a peça abre: nada é copiado para o repositório. O endereço da miniatura é montado a partir do nome do arquivo e de `h`, os dois primeiros caracteres do MD5 do nome (o teste confere). O palco tenta a miniatura de 960 pixels, depois a de 500, e, se nenhuma carregar, mostra um cartão com o nome da obra. Sem WebGL, a imagem aparece no lugar do 3D. A Carta de Caminha e a Lei Áurea são desenhadas pelo Eschool com o trecho do texto original.

**Para pôr um objeto novo no Museu:** escreva a ficha em `museu-dados.js` (com `modelo`, `temas` que existam no catálogo e o ano) e a função do modelo em `museu-modelos.js`, devolvendo `grupo`, `animar`, `pecas`, `camera` e `periodo`. O teste confere que ele monta, anima sem números inválidos e volta à mesma pose para a mesma fase.

**Próximos passos possíveis.** Modelos digitalizados de peças reais em domínio público (por exemplo, o acervo 3D do Smithsonian Open Access, sob CC0) carregados com o GLTFLoader do three.js, para os objetos em que a aparência importa mais que o mecanismo; mais objetos (relógio mecânico, astrolábio, telégrafo, motor elétrico); circuitos elétricos e óptica na bancada de física; titulação com curva de pH e cinética com temperatura na de química.

## Globo da história: fontes, licenças e como regenerar

- **Fronteiras:** [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria), do Seshat Global History Databank, licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Alterações feitas aqui: só entidades do tipo POLITY, geometria simplificada (1%) e codificação compacta própria. Cobre de 3400 a.C. a 2024; as fronteiras antigas são aproximadas e nem todo povo aparece.
- **Litoral e países atuais:** [world-atlas](https://github.com/topojson/world-atlas) (ISC), derivado do Natural Earth (domínio público).
- **Deriva dos continentes:** modelo de placas de Merdith, A. S. et al. (2021), "Extending full-plate tectonic models into deep time: Linking the Neoproterozoic and the Phanerozoic", *Earth-Science Reviews* 214, 103477, [doi:10.1016/j.earscirev.2020.103477](https://doi.org/10.1016/j.earscirev.2020.103477). Dados em [doi:10.5281/zenodo.4485738](https://doi.org/10.5281/zenodo.4485738), licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Alterações feitas aqui: só o arquivo de litoral (`shapes_coastlines_Merdith_et_al_v2`) e as rotações, litoral simplificado (Douglas-Peucker, 0,12°), ilhas menores que ~1.600 km² retiradas, rotações guardadas de 10 em 10 milhões de anos e interpoladas no navegador. Cobre de 1 bilhão de anos atrás até hoje; antes disso o globo mostra, apagado, o mapa de 1 bilhão de anos atrás. Os contornos são os litorais de hoje levados para onde estavam (não o litoral da época), então a forma é aproximada; o modelo usa um referencial paleomagnético, então as latitudes valem mais que as longitudes.
- **Bibliotecas:** d3-array, d3-geo e topojson-client (ISC), copiadas em `app/vendor/` (ver `app/vendor/LICENCAS.md`).
- **Eras, panoramas e eventos:** escritos para o Eschool, com datas aproximadas para os tempos antigos.
- **Ligações, trajetos, correntes e ventos:** escritos para o Eschool (`app/data/historia/ligacoes.json`). Cada trajeto liga poucos lugares conhecidos por arcos do globo e não segue o caminho exato; as trilhas dos furacões também são aproximadas. Os números do tráfico atlântico vêm das estimativas do projeto [SlaveVoyages](https://www.slavevoyages.org/). Uma versão futura pode trocar as trilhas dos furacões pelas do [IBTrACS](https://www.ncei.noaa.gov/products/international-best-track-archive) ou do HURDAT2 da NOAA (domínio público).
- **População e PIB:** [Banco Mundial](https://data.worldbank.org/) (indicadores SP.POP.TOTL e NY.GDP.MKTP.CD, licença [CC BY 4.0](https://datacatalog.worldbank.org/public-licenses)), baixados dos pacotes [datasets/population](https://github.com/datasets/population) e [datasets/gdp](https://github.com/datasets/gdp). O PIB está em dólares correntes de cada ano.
- **Bandeiras:** [flag-icons](https://github.com/lipis/flag-icons) 7.8.0 (MIT), copiadas em `app/assets/bandeiras/`.
- **Oceanos e continentes:** fichas escritas para o Eschool, com números arredondados. O oceano de um clique é decidido por limites aproximados (`app/js/globo/oceanos.js`).
- **Sistema Solar:** dados arredondados do [NASA Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) (domínio público) e elementos keplerianos aproximados do JPL ([Standish](https://ssd.jpl.nasa.gov/planets/approx_pos.html)), válidos de 1800 a 2050; fora disso as posições são ilustrativas. Para caber na tela, as distâncias são comprimidas (raiz quadrada) e os tamanhos dos planetas não estão em escala.

Para regenerar `app/data/historia/fronteiras.json` a partir do arquivo original do Cliopatria (`cliopatria.geojson`, dentro do zip do repositório):

```bash
npm install --no-save mapshaper d3-geo topojson-client world-atlas
node scripts/gen_historia_fronteiras.js caminho/para/cliopatria.geojson
```

Para regenerar `app/data/historia/paleo-merdith2021.json` (precisa do [pygplates](https://pypi.org/project/pygplates/) e de três arquivos do modelo: `1000_0_rotfile_Merdith_et_al.rot`, `shapes_coastlines_Merdith_et_al_v2.gpmlz` e `shapes_static_polygons_Merdith_et_al.gpmlz`, do zip do Zenodo ou da pasta `django/GWS/data/deprecated/MODELS/MERDITH2021/` do repositório público [GPlates/gplates-web-service](https://github.com/GPlates/gplates-web-service)):

```bash
pip install pygplates
python3 scripts/gen_paleo.py caminho/para/a/pasta/do/modelo
```

Para regenerar `app/data/historia/paises-dados.json` e as bandeiras (CSVs `data/population.csv` e `data/gdp.csv` dos repositórios datasets/population e datasets/gdp):

```bash
npm install --no-save i18n-iso-countries flag-icons
node scripts/gen_globo_paises.js caminho/para/population.csv caminho/para/gdp.csv
```

## Como os dados em app/data/ e app/assets/world-map.svg foram gerados

`countries.json`, `periodic-table.json`, `world-index.json` e `world-map.svg` não foram escritos à mão — são gerados por pequenos scripts Node a partir de pacotes npm públicos (determinísticos: rodar de novo produz o mesmo resultado):

```bash
npm install --no-save world-atlas topojson-client d3-geo countries-list periodic-table-data
node gen_map.js          # gera app/assets/world-map.svg + app/data/world-index.json
node merge_countries.js  # gera app/data/countries.json (cruza world-index.json com countries-list)
node gen_periodic.js     # gera app/data/periodic-table.json
```

Os três scripts (`gen_map.js`, `merge_countries.js`, `gen_periodic.js`) estão documentados e reproduzidos no artifact/relatório de código que acompanha este README.
