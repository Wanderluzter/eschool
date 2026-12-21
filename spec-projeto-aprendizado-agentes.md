# Especificação: Plataforma de Aprendizado Inteligente por Agentes e Temas

> **Status deste documento:** Spec viva. Seções 1–9 descrevem o desenho conceitual original. Seções 10–12 (novas) descrevem os requisitos de produto/UX definidos posteriormente e o status real da implementação em código. Sempre que a implementação divergir do texto, a Seção 12 é a fonte da verdade sobre "o que existe hoje".

## 1. Visão Geral

Um sistema de tutoria multidisciplinar, orquestrado por agentes especializados, que conduz o aprendiz do básico ao avançado em múltiplas áreas do conhecimento, com trilhas estruturadas, glossário vivo, banco de atividades adaptativas e acompanhamento de progresso.

**Princípios norteadores:**
- **Trilha antes de conteúdo solto**: nada é ensinado sem um mapa de pré-requisitos.
- **Agente certo para a tarefa certa**: um orquestrador delega para especialistas de área.
- **Aprender fazendo**: toda unidade termina em atividade, não em leitura passiva.
- **Método socrático como padrão**: o agente pergunta antes de responder, sempre que pedagogicamente fizer sentido.
- **Interdisciplinaridade real**: conexões explícitas entre áreas (ex.: física e filosofia da ciência; geografia e história; química e biologia).
- **Apoio visual sempre que possível**: toda entrada de conhecimento (glossário, tema, evento histórico) deve buscar uma referência visual — gravura, foto histórica, diagrama — para reforçar a memória e a compreensão.
- **O objetivo final é ser a Enciclopédia definitiva do conhecimento acadêmico**: não apenas um tutor de perguntas e respostas, mas uma obra de referência navegável, com verbetes próprios, ferramentas de apoio e trilhas de aprendizado — o "Wikipedia + Khan Academy + tutor particular" em um único produto.

---

## 2. Arquitetura de Agentes

### 2.1 Agente Orquestrador (Tutor Central)
Ponto de entrada único do aprendiz. Responsabilidades:
- Diagnosticar nível e objetivo do usuário.
- Rotear para o agente especialista correto.
- Manter o "estado do aprendiz" (perfil, progresso, trilha atual).
- Sugerir próxima ação (revisar, avançar, praticar, fazer projeto interdisciplinar).

### 2.2 Agentes Especialistas por Área
Um por grande área, cada um com persona, vocabulário e didática próprios:
- Matemática
- Física
- Química
- Biologia
- História
- Geografia
- Filosofia
- Sociologia
- Língua Portuguesa / Literatura
- Línguas estrangeiras (Inglês, Espanhol etc.)
- Artes
- Educação Financeira
- Lógica e Pensamento Computacional / Programação
- Redação e Escrita Argumentativa

Cada agente especialista deve ter instruções próprias com:
- Tom e nível de formalidade adequados à área.
- Metodologia de ensino característica (ex.: Matemática → resolução guiada passo a passo; Filosofia → diálogo socrático; História → análise de fontes e contextos).
- Regras de quando "chamar" outro agente (ex.: Física pede ajuda de Matemática para uma equação).

> **Implementado (21/12/2026):** um agente especialista para cada uma das 14 matérias do catálogo, definido em `app/data/agentes.json` (persona, metodologia, regras, o que nunca fazer, quando chamar outro agente, palavras-chave) e montado em `app/js/agents.js`. Cada agente recebe como base de conhecimento o mapa da sua matéria, o texto da matéria, as pontes com outras matérias, o progresso do aluno e trechos das lições ligadas à pergunta. O Orquestrador (`app/js/orquestrador.js`) roteia a pergunta (palavras-chave locais e, se preciso, uma classificação curta por IA) e, quando a pergunta cruza matérias, consulta até 3 especialistas em paralelo e integra as respostas. Não há ajuste fino de modelo: a especialização é por instruções e base de conhecimento.

### 2.3 Agentes de Suporte (funcionais, cruzam todas as áreas)
- **Agente de Diagnóstico/Avaliação Inicial**: define ponto de partida do aprendiz em cada área.
- **Agente de Glossário**: mantém e consulta o dicionário de termos.
- **Agente Gerador de Atividades**: cria exercícios calibrados por nível e tema.
- **Agente Corretor/Feedback**: avalia respostas abertas e dá retorno construtivo.
- **Agente de Progresso/Analytics**: consolida o que foi aprendido, identifica lacunas, sugere revisão espaçada.
- **Agente Interdisciplinar (Projetos)**: propõe desafios que cruzam 2+ áreas.

### 2.4 Fluxo típico
```
Usuário → Orquestrador → (diagnóstico se necessário) → Agente Especialista
   → explica conceito → oferece Glossário sob demanda
   → aciona Gerador de Atividades → usuário responde
   → Agente Corretor dá feedback → Agente de Progresso atualiza estado
   → Orquestrador sugere próximo passo na trilha
```

---

## 3. Estrutura de Conhecimento

### 3.1 Níveis (sugestão de escala única para todas as áreas)
1. **Fundamentos** — alfabetização no tema, vocabulário básico.
2. **Básico** — conceitos centrais, sem abstração pesada.
3. **Intermediário** — conexões entre conceitos, primeiros problemas compostos.
4. **Avançado** — abstração, generalização, casos de fronteira.
5. **Especialista/Aplicado** — pesquisa, aplicação real, produção autoral.

Cada tema deve declarar em qual(is) nível(is) existe.

### 3.2 Modelo de "Tema" (unidade atômica de conteúdo)
Cada tema é uma ficha estruturada:
```yaml
id: fisica.mecanica.leis_newton
area: Física
subarea: Mecânica Clássica
nivel: Básico
pre_requisitos: [fisica.mecanica.cinematica, matematica.algebra.equacoes_1grau]
objetivos_aprendizagem:
  - Enunciar as três leis de Newton
  - Aplicar F=ma em problemas simples
conceitos_chave: [inércia, força, massa, aceleração]
conexoes_interdisciplinares:
  - filosofia.epistemologia.metodo_cientifico
  - matematica.calculo.derivadas (nível avançado)
tempo_estimado: 90min
```

### 3.3 Trilhas (Learning Paths)
- Trilhas por área (ex.: "Física do zero ao vestibular").
- Trilhas temáticas transversais (ex.: "Revolução Científica" cruza História + Filosofia + Física).
- Trilhas por objetivo (ex.: "Preparação ENEM", "Cultura geral adulta", "Pensamento crítico").
- Representar como **grafo de pré-requisitos**, não lista linear — permite caminhos alternativos e recomendação adaptativa.

### 3.4 Áreas sugeridas (lista ampliada além das citadas)
Exatas: Matemática, Física, Química, Biologia, Astronomia, Estatística/Probabilidade.
Humanas: História, Geografia, Filosofia, Sociologia, Antropologia, Direito básico/Cidadania.
Linguagens: Português, Literatura, Redação, Línguas estrangeiras, Artes, Música.
Aplicadas/Modernas: Educação Financeira, Lógica/Programação, Ciência de Dados básica, Educação Midiática (fake news, pensamento crítico digital), Ecologia/Sustentabilidade, Saúde e Bem-estar.

---

## 4. Glossário/Dicionário

Verbete padrão:
```yaml
termo: "Entropia"
area: Física/Química
nivel_introducao: Intermediário
definicao_simples: "Medida da desordem de um sistema."
definicao_tecnica: "Grandeza termodinâmica associada ao número de microestados..."
exemplo_cotidiano: "Um quarto bagunçado tem mais entropia que um quarto arrumado."
termos_relacionados: [entalpia, segunda_lei_termodinamica]
falsos_cognatos_erros_comuns: "Não confundir com 'caos' no sentido popular."
imagem_referencia: "URL ou descrição da gravura/foto histórica associada ao termo"
```

**Requisito de produto (Seção 10.3): cada termo é uma "entry" própria no dicionário de conhecimento — página própria, URL própria, com descrição expandida — não apenas uma resposta de chat.**

**Ideias extras para o glossário:**
- Glossário "vivo": termos ganham entradas novas conforme o usuário pergunta algo não catalogado.
- Busca cruzada: mesmo termo pode ter entrada diferente por área (ex.: "trabalho" em Física vs. Sociologia).
- Repetição espaçada automática dos termos já vistos (revisão tipo flashcard).
- Sempre que possível, anexar referência visual (gravura, foto histórica, diagrama, mapa) ao verbete.

---

## 5. Sistema de Atividades

**Tipos de atividade:**
- Múltipla escolha (diagnóstico rápido)
- Dissertativa curta / longa
- Resolução de problema passo a passo
- Estudo de caso / análise de fonte (história, geografia)
- Debate/argumentação (filosofia, sociologia)
- Projeto prático ou simulação
- Desafio interdisciplinar

**Calibração:**
- Cada atividade referencia `id` do tema e nível.
- Geração adaptativa: erra muito → desce nível/reforça pré-requisito; acerta fácil → sobe nível.
- Feedback sempre explica o *porquê*, não só certo/errado.

---

## 6. Personalização

- **Diagnóstico inicial** por área (curto, ~10 perguntas) para posicionar o aprendiz na trilha.
- **Perfil do aprendiz**: ritmo, interesses declarados, metas (ex.: vestibular, cultura geral, reforço escolar), pontos fracos recorrentes.
- **Estilo de explicação preferido**: analogias, visual (descrições), passo a passo, primeiro a teoria ou primeiro o exemplo.
- **Currículo adaptativo**: o Orquestrador prioriza temas com lacunas antes de avançar.

---

## 7. Insights e Ideias Complementares

1. **Modo Socrático vs. Modo Direto** — usuário escolhe se quer ser guiado por perguntas ou receber explicação direta.
2. **Modo ELI5 ↔ Modo Avançado** — alternar profundidade da mesma explicação com um comando.
3. **Simulados temáticos** (ENEM, vestibulares, concursos) gerados sob demanda a partir do banco de temas.
4. **Debate entre agentes** — simular um "debate" entre o agente de Filosofia e o de Física sobre um tema (ex.: livre-arbítrio e determinismo físico), o usuário assiste e depois participa.
5. **Diário de aprendizagem** — o Agente de Progresso gera um resumo semanal do que foi estudado, dificuldades e sugestões.
6. **Mapas mentais em texto/Markdown** gerados ao final de cada tema, para revisão rápida.
7. **Projetos interdisciplinares** — ex.: "Analise o impacto da Revolução Industrial (História) usando conceitos de energia e trabalho (Física) e desigualdade social (Sociologia)".
8. **Trilhas por curiosidade** — usuário parte de uma pergunta livre ("por que o céu é azul?") e o sistema mapeia automaticamente para os temas/pré-requisitos envolvidos.
9. **Gamificação leve**: streak de estudo, "mapa de domínio" visual (quais temas estão dominados/em progresso/não iniciados) descrito em texto ou tabela.
10. **Modo revisão espaçada**: o sistema reintroduz termos e temas antigos periodicamente antes que sejam esquecidos.
11. **Explicações contextualizadas por atualidade** — conectar temas clássicos a eventos atuais (usando busca na web, se disponível).
12. **Registro de erros recorrentes** — o Agente de Progresso identifica padrões de erro (ex.: sempre erra sinais em equações) e cria atividades específicas.
13. **Modo "professor particular por voz/chat corrido"** vs. **modo "material de estudo estruturado"** — mesma base de conteúdo, formatos diferentes de entrega.
14. **Nível de avaliação de senso crítico** — para Sociologia/Filosofia/Educação Midiática, atividades que pedem para identificar viés, falácias, fontes confiáveis.

---

## 8. Estrutura Sugerida para o Claude Project

**Nome do projeto:** "Eschool — Tutor Multidisciplinar" (nome de trabalho atual do projeto).

**Project Instructions (system-level), esboço:**
```
Você é o Orquestrador de uma plataforma de aprendizado multidisciplinar.
Seu papel:
1. Identificar a área e o nível do que o usuário quer aprender.
2. Assumir a persona do agente especialista correspondente (Matemática, 
   Física, Química, Biologia, História, Geografia, Filosofia, Sociologia, etc.),
   adaptando tom e método de ensino à área.
3. Sempre situar o tema dentro de uma trilha: mencionar pré-requisitos e 
   próximos passos.
4. Ensinar de forma socrática por padrão: perguntar antes de entregar a 
   resposta pronta, a menos que o usuário peça explicação direta.
5. Ao introduzir um termo técnico novo, oferecer defini-lo (modo glossário).
6. Terminar toda explicação de tema com uma atividade prática calibrada 
   ao nível do usuário.
7. Buscar conexões interdisciplinares sempre que relevante.
8. Manter e referenciar o progresso do usuário ao longo da conversa.
```

**Conhecimento do projeto (Project Knowledge), sugestões de arquivos:**
- `trilhas/[area].yaml` — grafo de temas e pré-requisitos por área.
- `glossario/[area].yaml` — verbetes.
- `banco_atividades/[area]_[nivel].yaml` — atividades pré-geradas.
- `perfis_didaticos/[area].md` — guia de tom/método por área.

**Boas práticas de uso:**
- Comece cada conversa nova informando área + nível desejado (ou peça diagnóstico).
- Use comandos combinados, ex.: `/nivel avançado`, `/modo socrático`, `/glossário`, `/atividade`, `/progresso`.
- Revise periodicamente pedindo "resumo do meu progresso".

> **Nota de implementação:** a Seção 8 descreve uma via de implementação via Claude Project (prompts + Project Knowledge, sem app dedicado). A via efetivamente escolhida e implementada foi a Seção 10/12 abaixo — um app web dedicado. As duas abordagens não são mutuamente exclusivas: os prompts desta seção alimentaram diretamente os prompts de agente do app (`app/js/agents.js`).

---

## 9. Próximos Passos Sugeridos (backlog original)

1. Escolher 2–3 áreas piloto (ex.: Matemática, História, Filosofia) e montar a trilha completa dessas antes de escalar para todas. — **Feito, ver Seção 12.**
2. Escrever as "personas" de cada agente especialista (tom, exemplos de fala, o que NUNCA fazer). — **Feito para as 3 áreas piloto + orquestrador.**
3. Criar o formato final (YAML/JSON/Markdown) para temas, glossário e atividades — precisa ser simples de manter à mão. — **Feito (JSON), ver `app/data/`.**
4. Definir os comandos/atalhos que o usuário usará dentro do Claude Project. — Pendente/substituído por UI do app (ver Seção 10).
5. Testar o fluxo ponta a ponta com um usuário real antes de expandir para todas as disciplinas. — Protótipo entregue para teste.

---

## 10. Requisitos de Produto — Funcionalidades do App (definidos em 11/08/2026)

Estes requisitos definem a versão "produto" da plataforma, além do desenho conceitual das seções 1–9.

### 10.1 Chat disponível em todo o app
O chat com os agentes (orquestrador + especialistas) não fica preso a uma única tela: é acessível como um painel global (lateral/flutuante) em qualquer parte do app — navegando pelo glossário, pelas ferramentas ou pela trilha, o aprendiz pode abrir o chat e perguntar sem perder o contexto de onde estava.

### 10.2 Bloco de notas on demand
Um bloco de notas pessoal, disponível sob demanda (painel que abre/fecha) em qualquer tela, para o aprendiz registrar anotações livres durante o estudo. Deve persistir entre sessões.

### 10.3 Glossário com página própria por termo
Cada palavra-chave do glossário tem sua própria "entry" — uma página dedicada, navegável por URL/rota própria, com descrição expandida (não só a definição curta usada no chat). O glossário geral é o "dicionário de conhecimento" da plataforma.

### 10.4 Referências visuais
Sempre que possível, adicionar apoio visual — gravuras, fotos históricas, diagramas — aos verbetes e explicações, para reforçar a compreensão. Prioridade: verbetes de História (fotos/gravuras de época) e conceitos que se beneficiam de diagrama (Matemática, Filosofia).

### 10.5 Seção de Ferramentas
Área dedicada a ferramentas de apoio ao estudo:
- Calculadora (básica/científica).
- Mapa mundi (navegável, com países).
- Tabela periódica (interativa, com dados por elemento).

### 10.6 Globo da história (primeira versão implementada em 16/12/2026)
Mapa mundi renderizado em 3D do planeta, com um filtro de tempo/idade que altera o visual e a descrição de cada país conforme a época histórica selecionada (ex.: arrastar uma linha do tempo e ver fronteiras, nomes e eventos daquele período).

**Primeira versão (aba Globo):** globo ortográfico em canvas (d3-geo), linha do tempo arrastável da formação da Terra até 2024 (escala logarítmica no tempo profundo e linear na história), fronteiras históricas do Cliopatria (CC BY 4.0) de 3400 a.C. a 2024, eras do planeta, panoramas por continente e cerca de 215 eventos com lugar no mapa. Onde não há registro, a IA descreve o lugar e a época, marcada como texto da IA.

**Segunda versão (16/12/2026):** a página inteira é o render 3D, com a linha do tempo flutuando embaixo e um bloco só de texto à direita. Filtro por continente, nomes dos oceanos e uma ficha ao clicar em Estado, país, oceano, continente, evento ou planeta, com bandeira, população e PIB (Banco Mundial, de 1960 em diante), dados de hoje e, com a chave da OpenRouter, clima, população, fauna, flora, economia, governo e política da época, gerados por IA e marcados como tal. Modo Sistema Solar heliocêntrico, com órbitas keplerianas do JPL (1800–2050), distâncias comprimidas e fichas dos planetas com dados da NASA.

**Próximas versões:** continentes na posição da época (paleogeografia), relevo e textura em WebGL, mais eventos locais (Wikidata) e povos sem Estado.

### 10.7 Objetivo final
A plataforma deve se tornar a **Enciclopédia definitiva do conhecimento acadêmico**: um sistema de referência completo, multidisciplinar, visualmente rico e didaticamente ativo (tutor + enciclopédia + banco de ferramentas), acessível a qualquer aprendiz.

---

## 11. Decisões de Implementação (11/08/2026)

- **Tipo de entrega:** app web funcional (protótipo), não apenas um Claude Project.
- **Motor de IA do chat:** integração real via **OpenRouter** (compatível com API estilo OpenAI chat/completions), para testes iniciais. Chave de API inserida pelo próprio usuário em um campo de configuração no app (fica local ao navegador do usuário, não é enviada a nenhum servidor além do OpenRouter).
- **Áreas piloto:** Matemática, História, Filosofia (conforme recomendação da Seção 9, item 1).
- **Stack:** app estático (HTML/CSS/JS vanilla, sem build step), para poder ser aberto localmente com o mínimo de fricção. Dados de conteúdo em JSON.

---

## 12. Status de Implementação

| Item | Status |
|---|---|
| Documentação/spec atualizada com objetivo final | ✅ Feito (este documento) |
| Scaffold do app (HTML/CSS/JS) | ✅ Feito |
| Orquestrador + agentes Matemática/História/Filosofia (prompts) | ✅ Feito |
| Integração com OpenRouter (chat real) | ✅ Feito (requer chave do usuário) |
| Chat global acessível em qualquer tela | ✅ Feito |
| Bloco de notas on demand, persistente | ✅ Feito |
| Glossário com página própria por termo + referências visuais | ✅ Feito (piloto: termos de Matemática/História/Filosofia) |
| Trilhas (grafo de pré-requisitos) das 3 áreas piloto | ✅ Feito |
| Trilhas como linha do tempo por matéria e linha do tempo geral com ligações entre matérias (`app/data/conexoes.json`) | ✅ Feito (21/12/2026) |
| Agente especialista por matéria (14) + Orquestrador com respostas conjuntas | ✅ Feito (21/12/2026) |
| Texto de apresentação de cada matéria e área + relatório de conferência do conteúdo | ✅ Feito (21/12/2026), ver `docs/conferencia-conteudo.md` |
| Banco de atividades das 3 áreas piloto | ✅ Feito |
| Ferramentas: calculadora | ✅ Feito |
| Ferramentas: mapa mundi (2D navegável) | ✅ Feito |
| Ferramentas: tabela periódica interativa | ✅ Feito |
| Mapa mundi 3D com filtro de época | ✅ Segunda versão (aba Globo, Seção 10.6): tela cheia, filtros, oceanos, fichas e Sistema Solar |
| Demais áreas (Física, Química, Biologia, Geografia, Sociologia, Línguas, Artes, etc.) | ✅ No catálogo, com agente, texto e linha do tempo; ⏳ faltam lições escritas, glossário e atividades prontas |
| Diagnóstico inicial adaptativo, revisão espaçada, analytics de progresso | ⏳ Não implementado — protótipo atual foca em conteúdo + chat + ferramentas |

**Como rodar o protótipo:** ver `README.md` na entrega do app.
