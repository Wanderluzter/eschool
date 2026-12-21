# Gera app/data/textos-materias.json: o texto de apresentação de cada matéria e de cada área.
import json, sys
T = {
'matematica': dict(
 resumo='A linguagem das quantidades, das formas e das relações, que dá às outras ciências o seu instrumento de medida e de prova.',
 apresentacao='A Matemática estuda números, estruturas, espaço e mudança. Ela começa contando e medindo, passa a generalizar com letras (álgebra), descreve formas (geometria), lida com a incerteza (estatística e probabilidade) e chega ao estudo da variação contínua (cálculo). O que a distingue das outras matérias é a demonstração: uma afirmação só é aceita quando decorre logicamente de outras.',
 por_que='É a base de Física, Química, Economia, Finanças, Programação e de boa parte da Geografia. No dia a dia, sustenta decisões sobre dinheiro, riscos e dados, e treina a forma de pensar em passos encadeados.',
 como_estudar='Estude com lápis na mão: leia o exemplo, refaça sem olhar e só depois avance. Erros de sinal e de passo pulado são os mais comuns; confira cada resultado substituindo na equação ou estimando a ordem de grandeza.',
 areas={
  'matematica.aritmetica': 'Números naturais, divisibilidade, frações, decimais, porcentagem e proporção: as operações que sustentam todo o resto.',
  'matematica.algebra': 'Usar letras para generalizar: expressões, equações, sistemas e as funções que descrevem como uma grandeza depende de outra.',
  'matematica.geometria': 'Formas, medidas e posição: áreas, volumes, trigonometria e a geometria analítica, que une figuras e equações.',
  'matematica.estatistica_e_probabilidade': 'Descrever dados, contar possibilidades e medir a chance de um evento: a matemática da incerteza.',
  'matematica.calculo': 'Limites, derivadas e integrais: a matemática da variação, criada por Newton e Leibniz no século XVII.'},
 referencias=['Os Elementos, de Euclides', 'O Homem que Calculava, de Malba Tahan', 'Cálculo, de James Stewart']),
'fisica': dict(
 resumo='A ciência que busca as leis gerais do movimento, da energia e da matéria, do átomo às galáxias.',
 apresentacao='A Física observa fenômenos, propõe modelos matemáticos para explicá-los e testa esses modelos com experimentos. Vai da mecânica clássica (movimento e forças) à termodinâmica (calor e energia), às ondas e à luz, ao eletromagnetismo e à física moderna (relatividade e quântica), que mudou nossa ideia de espaço, tempo e matéria no século XX.',
 por_que='Explica desde por que um carro freia até como funcionam celulares, usinas e GPS. É a base da engenharia e da tecnologia, e conversa com a Química, a Biologia e a Filosofia da ciência.',
 como_estudar='Antes de calcular, desenhe a situação e diga o que espera acontecer. Trabalhe sempre com unidades e confira se a resposta faz sentido fisicamente. A matemática necessária está ligada na linha do tempo: revise-a quando travar.',
 areas={
  'fisica.mecanica': 'Grandezas, movimento, forças, energia, colisões e gravitação: a física de Galileu e Newton.',
  'fisica.termodinamica': 'Temperatura, calor e as leis que governam a transformação de energia, nascidas com as máquinas a vapor.',
  'fisica.ondas_e_optica': 'Som e luz como ondas e raios: frequência, ressonância, reflexão, refração, lentes e espelhos.',
  'fisica.eletromagnetismo': 'Cargas, campos, circuitos e indução: a física da eletricidade, base da tecnologia moderna.',
  'fisica.fisica_moderna': 'Relatividade e física quântica, as duas teorias do século XX que mudaram as ideias de tempo, espaço e matéria.'},
 referencias=['Física Básica, de Moysés Nussenzveig', 'Lições de Física, de Richard Feynman', 'Breve História do Tempo, de Stephen Hawking']),
'quimica': dict(
 resumo='A ciência da composição, da estrutura e das transformações da matéria.',
 apresentacao='A Química explica do que as coisas são feitas e como se transformam. Parte da estrutura do átomo e da tabela periódica, passa pelas ligações que unem os átomos, pelas reações e seus cálculos, pela físico-química (energia, velocidade e equilíbrio das reações) e chega à química orgânica, a química do carbono e da vida.',
 por_que='Está nos alimentos, nos remédios, nos combustíveis, nos materiais e no ambiente. É a ponte entre a Física (energia e átomo) e a Biologia (moléculas da vida).',
 como_estudar='Pense sempre em três níveis: o que se vê, o que acontece com as partículas e como se escreve isso em fórmulas. Treine balanceamento e cálculos com mol até ficarem automáticos.',
 areas={
  'quimica.quimica_geral': 'Matéria, átomo, tabela periódica e ligações: o vocabulário básico da Química.',
  'quimica.reacoes_e_calculos': 'Funções inorgânicas, reações, balanceamento, estequiometria e soluções: o que reage, quanto e em que concentração.',
  'quimica.fisico_quimica': 'Energia das reações, velocidade, equilíbrio, pH e eletroquímica: a química vista pelas leis da física.',
  'quimica.quimica_organica': 'As cadeias de carbono, suas funções, a isomeria e os polímeros: a química dos seres vivos e dos plásticos.'},
 referencias=['Química: a Ciência Central, de Brown, LeMay e Bursten', 'A Colher que Desaparece, de Sam Kean', 'Princípios de Química, de Atkins e Jones']),
'biologia': dict(
 resumo='O estudo da vida em todas as escalas, da molécula ao ecossistema, unido pela teoria da evolução.',
 apresentacao='A Biologia estuda os seres vivos: a célula como unidade da vida, a genética que explica a herança, a evolução que explica a diversidade, a classificação dos seres vivos, o funcionamento do corpo humano e as relações entre os organismos e o ambiente (ecologia). Como disse o geneticista Theodosius Dobzhansky, nada em biologia faz sentido a não ser à luz da evolução.',
 por_que='Ajuda a entender a própria saúde, as vacinas, os alimentos, a biotecnologia e os problemas ambientais. Conversa com a Química (moléculas), a Geografia (biomas) e a Filosofia (bioética).',
 como_estudar='Relacione sempre estrutura e função ("como é" e "para que serve"). Desenhe os processos em etapas e conte-os em voz alta. Use a evolução como fio que liga os temas.',
 areas={
  'biologia.citologia': 'A célula, suas organelas, o metabolismo energético e a divisão celular.',
  'biologia.genetica_e_evolucao': 'DNA, herança, evolução e biotecnologia: como a informação da vida passa e muda de geração em geração.',
  'biologia.seres_vivos': 'Classificação, vírus, bactérias, fungos, plantas e animais: a diversidade da vida organizada.',
  'biologia.corpo_humano': 'Os sistemas do corpo humano e como trabalham juntos para manter o organismo vivo.',
  'biologia.ecologia': 'Populações, comunidades, cadeias alimentares, ciclos da matéria e os impactos humanos no ambiente.'},
 referencias=['A Origem das Espécies, de Charles Darwin', 'O Gene Egoísta, de Richard Dawkins', 'Biologia, de Campbell e Reece']),
'historia': dict(
 resumo='O estudo das sociedades humanas no tempo, a partir de fontes e com atenção ao contexto de cada época.',
 apresentacao='A História investiga como as sociedades humanas viveram, se organizaram e mudaram, da Pré-História à Idade Contemporânea, e em particular a história do Brasil. O trabalho do historiador é interpretar fontes (documentos, objetos, imagens, relatos), situar cada fato no seu contexto e explicar causas e consequências, sabendo que há interpretações diferentes de um mesmo passado.',
 por_que='Explica de onde vêm as instituições, as fronteiras, as desigualdades e as ideias de hoje. Dá contexto a quase todas as outras matérias: a filosofia, a arte, a literatura e a ciência nasceram em épocas e lugares concretos.',
 como_estudar='Para cada tema, monte três colunas: antes (contexto), durante (o evento) e depois (consequências). Localize os fatos no tempo e no espaço; o Globo da história do Eschool ajuda a ver onde e quando.',
 areas={
  'historia.antiguidade': 'Pré-História, Mesopotâmia, Egito, Grécia e Roma: a agricultura, a escrita, as cidades, a democracia e o direito.',
  'historia.idade_media': 'Feudalismo, Igreja, Islã e Império Bizantino, entre a queda de Roma (476) e o fim do Império Bizantino (1453).',
  'historia.idade_moderna': 'Renascimento, Reforma, navegações, Revolução Científica, absolutismo e Iluminismo.',
  'historia.idade_contemporanea': 'Da Revolução Francesa e da Revolução Industrial às guerras mundiais e à Guerra Fria.',
  'historia.historia_do_brasil': 'Da colônia à redemocratização: escravidão, independência, império, república, Vargas, ditadura e a Constituição de 1988.'},
 referencias=['A Era das Revoluções, de Eric Hobsbawm', 'Brasil: uma Biografia, de Lilia Schwarcz e Heloisa Starling', 'Sapiens, de Yuval Noah Harari']),
'geografia': dict(
 resumo='O estudo do espaço: como a natureza e a sociedade se organizam no território e se transformam.',
 apresentacao='A Geografia lê o mundo a partir do espaço. Começa pela cartografia (orientação, coordenadas, mapas e escalas), estuda a geografia física (relevo, clima, água e biomas), a geografia humana (população, cidades, campo e indústria) e a geopolítica (globalização, conflitos e o lugar do Brasil no mundo). Sua pergunta central é: onde, por que ali e o que isso causa?',
 por_que='Ajuda a ler notícias, mapas e dados, a entender desigualdades entre regiões, problemas ambientais e conflitos. Une a natureza (Biologia, Física) à sociedade (História, Sociologia).',
 como_estudar='Estude com mapas abertos: o Mapa mundi e o Globo do Eschool ajudam. Para cada fenômeno, diga a escala (local, regional, global) e cruze o natural com o humano.',
 areas={
  'geografia.cartografia': 'Orientação, coordenadas, fusos horários, mapas, projeções e escalas: as ferramentas para ler o espaço.',
  'geografia.geografia_fisica': 'Estrutura da Terra, relevo, clima, rios e biomas: a dinâmica natural do planeta.',
  'geografia.geografia_humana': 'População, urbanização, campo e indústria: como as sociedades ocupam e transformam o espaço.',
  'geografia.geopolitica': 'Globalização, conflitos, ordem mundial e a geografia do Brasil: o espaço como poder.'},
 referencias=['Por uma Outra Globalização, de Milton Santos', 'Armas, Germes e Aço, de Jared Diamond', 'Prisioneiros da Geografia, de Tim Marshall']),
'filosofia': dict(
 resumo='A investigação racional das perguntas fundamentais sobre o conhecimento, a existência, a ética e a política.',
 apresentacao='A Filosofia nasce na Grécia antiga quando explicações racionais (logos) passam a disputar espaço com as explicações míticas (mythos). Ela pergunta o que podemos conhecer, o que é real, como devemos agir e como organizar a vida em comum. O Eschool percorre a introdução e a lógica, a filosofia antiga, medieval e moderna, a ética e a política e a filosofia contemporânea.',
 por_que='Treina argumentar, identificar falácias e examinar as próprias crenças. Dá base à Sociologia, à Redação, à Programação (lógica) e às discussões sobre ciência e tecnologia.',
 como_estudar='Leia uma tese, formule com suas palavras, busque um contra-argumento e decida o que pensa, com razões. Diferencie o que o autor disse da interpretação que se faz dele.',
 areas={
  'filosofia.introducao': 'O que é filosofia e as ferramentas da lógica e da argumentação.',
  'filosofia.filosofia_antiga': 'Pré-socráticos, Sócrates, Platão e Aristóteles: as perguntas que fundaram a filosofia ocidental.',
  'filosofia.medieval_e_moderna': 'Fé e razão, racionalismo, empirismo, Iluminismo e Kant.',
  'filosofia.etica_e_politica': 'Como agir bem e como organizar o poder: ética, contrato social e livre-arbítrio.',
  'filosofia.contemporanea': 'Existencialismo, filosofia da ciência e filosofia da mente e da tecnologia.'},
 referencias=['A República, de Platão', 'O Mundo de Sofia, de Jostein Gaarder', 'Convite à Filosofia, de Marilena Chaui']),
'sociologia': dict(
 resumo='O estudo científico da vida social: como as relações, instituições e estruturas moldam as pessoas e são moldadas por elas.',
 apresentacao='A Sociologia nasce no século XIX para entender as mudanças trazidas pela Revolução Industrial e pelas revoluções políticas. Ela ensina a desnaturalizar o que parece óbvio, mostrando que muito do que fazemos é social e histórico. O Eschool trata dos fundamentos e dos clássicos (Durkheim, Weber e Marx) e de temas como cultura, trabalho, desigualdade, poder e mídia.',
 por_que='Ajuda a entender desigualdades, trabalho, política, identidades e redes sociais, e dá repertório para debates e para a redação.',
 como_estudar='Para cada conceito, encontre um exemplo da sua própria realidade. Compare como Durkheim, Weber e Marx explicariam o mesmo fenômeno.',
 areas={
  'sociologia.fundamentos': 'O olhar sociológico e os três clássicos: fato social, ação social e luta de classes.',
  'sociologia.temas': 'Cultura, trabalho, desigualdade, Estado, cidadania e mídia na sociedade em rede.'},
 referencias=['O que é Sociologia, de Carlos Benedito Martins', 'A Ética Protestante e o Espírito do Capitalismo, de Max Weber', 'As Regras do Método Sociológico, de Émile Durkheim']),
'portugues': dict(
 resumo='A língua portuguesa em uso: gramática, leitura, gêneros textuais e a literatura em língua portuguesa.',
 apresentacao='A matéria une três frentes. A gramática descreve como a língua funciona, dos sons à sintaxe, e a norma culta usada na escrita formal. A leitura e o texto tratam de interpretação, gêneros e figuras de linguagem. A literatura percorre as escolas literárias, do Trovadorismo à literatura contemporânea, com destaque para autores brasileiros e portugueses.',
 por_que='Ler bem é a base de todas as outras matérias e de provas como o ENEM. Escrever com clareza e conhecer a literatura amplia o repertório e a capacidade de argumentar.',
 como_estudar='Estude a gramática pelo sentido: pergunte que função cada palavra tem na frase. Na literatura, leia trechos das obras, situe a época e compare com as artes e a história do período.',
 areas={
  'portugues.gramatica': 'Fonologia, ortografia, classes de palavras, sintaxe, concordância, regência e crase.',
  'portugues.leitura_e_texto': 'Interpretação, gêneros textuais e figuras de linguagem.',
  'portugues.literatura': 'Do Trovadorismo ao Barroco, Romantismo, Realismo, Modernismo e literatura contemporânea.'},
 referencias=['Moderna Gramática Portuguesa, de Evanildo Bechara', 'Dom Casmurro, de Machado de Assis', 'Grande Sertão: Veredas, de Guimarães Rosa']),
'linguas': dict(
 resumo='Inglês e espanhol para comunicação, leitura e escrita, aproveitando o que o português já ensina.',
 apresentacao='A matéria cobre o inglês, do vocabulário essencial e do verbo to be à leitura e escrita acadêmica, e o espanhol, dos primeiros passos aos tempos verbais e aos falsos cognatos. O foco é usar a língua: entender, falar e escrever em situações reais, com a gramática como apoio.',
 por_que='O inglês é a língua franca da ciência, da tecnologia e dos negócios. O espanhol é a língua da maior parte dos vizinhos do Brasil. Ambos abrem acesso a livros, cursos e pessoas.',
 como_estudar='Pratique um pouco todos os dias: leia, ouça e produza frases suas. Converse com o agente de Línguas pedindo que ele fale só na língua estudada, no seu nível.',
 areas={
  'linguas.ingles': 'Do verbo to be aos tempos verbais, modais e condicionais, até a leitura e a escrita acadêmica.',
  'linguas.espanhol': 'Saudações, ser e estar, tempos verbais e os falsos amigos entre o espanhol e o português.'},
 referencias=['English Grammar in Use, de Raymond Murphy', 'Gramática de la Lengua Española, da Real Academia Española']),
'artes': dict(
 resumo='As linguagens artísticas e a história da arte: ler, sentir e contextualizar imagens, sons e movimentos.',
 apresentacao='Artes reúne as linguagens (visual, música, teatro e dança) e a história da arte, da arte rupestre às vanguardas do século XX e à arte brasileira. Aprender arte é aprender a observar com calma, a analisar os elementos de uma obra e a entender o contexto em que ela foi feita.',
 por_que='A arte é fonte histórica, forma de conhecimento e de expressão. Conversa com a História, a Literatura, a Física (luz e som) e a Matemática (proporção e perspectiva).',
 como_estudar='Descreva a obra antes de interpretá-la: o que se vê ou se ouve, como está organizada e quando foi feita. Depois, crie algo seu usando o que aprendeu.',
 areas={
  'artes.linguagens': 'Elementos da linguagem visual, música, teatro e dança.',
  'artes.historia_da_arte': 'Arte antiga e medieval, Renascimento, Barroco, vanguardas europeias e arte brasileira.'},
 referencias=['A História da Arte, de E. H. Gombrich', 'Modos de Ver, de John Berger']),
'financas': dict(
 resumo='Educação financeira para decisões conscientes: orçamento, juros, crédito, inflação e investimentos.',
 apresentacao='A matéria trata das finanças pessoais (orçamento, reserva de emergência, juros, crédito e inflação) e dos investimentos (renda fixa, renda variável e planejamento de longo prazo). O objetivo é entender os números por trás das decisões, não escolher produtos: o conteúdo é educativo e não substitui orientação profissional.',
 por_que='Juros compostos, inflação e crédito afetam a vida de todos. Entender esses números ajuda a evitar dívidas caras e a planejar metas.',
 como_estudar='Use os seus próprios números (com cuidado e sem compartilhar dados sensíveis): monte um orçamento, simule uma compra parcelada e compare com a compra à vista. A matemática de porcentagem e exponencial está ligada na linha do tempo.',
 areas={
  'financas.financas_pessoais': 'Orçamento, juros simples e compostos, crédito, endividamento e inflação.',
  'financas.investimentos': 'Renda fixa, renda variável, risco, diversificação e planejamento de longo prazo.'},
 referencias=['Casais Inteligentes Enriquecem Juntos, de Gustavo Cerbasi', 'A Psicologia Financeira, de Morgan Housel', 'Material educativo do Banco Central do Brasil (Cidadania Financeira)']),
'programacao': dict(
 resumo='Lógica, programação e fundamentos da computação, do pensamento computacional à inteligência artificial.',
 apresentacao='A matéria parte da lógica e do pensamento computacional (decompor problemas, reconhecer padrões, abstrair e criar algoritmos), passa pela programação (variáveis, controle, funções, estruturas de dados, algoritmos e orientação a objetos) e chega à computação (bancos de dados, redes e inteligência artificial).',
 por_que='Programar é uma forma de pensar e de automatizar tarefas. Computação está em todas as áreas, da ciência às finanças, e a inteligência artificial levanta questões éticas e filosóficas.',
 como_estudar='Escreva código desde o primeiro dia, em exemplos pequenos. Antes de rodar, preveja a saída; depois, confira e entenda a diferença. Errar e depurar faz parte do aprendizado.',
 areas={
  'programacao.logica': 'Lógica proposicional e pensamento computacional: a base do raciocínio de quem programa.',
  'programacao.programacao': 'Variáveis, controle de fluxo, funções, estruturas de dados, algoritmos e orientação a objetos.',
  'programacao.computacao': 'Bancos de dados, redes, internet e inteligência artificial.'},
 referencias=['Entendendo Algoritmos, de Aditya Bhargava', 'Pense em Python, de Allen Downey', 'Código Limpo, de Robert C. Martin']),
'ti': dict(
 resumo='Tecnologia da informação: como o computador funciona por dentro, como os sistemas e as redes se organizam e como se constrói, opera e protege um serviço digital.',
 apresentacao='A matéria olha o computador de baixo para cima. Começa pelos fundamentos (a história da computação, como tudo vira bits, as portas lógicas e a arquitetura do processador e da memória), passa pelos sistemas (sistema operacional, armazenamento, linha de comando, virtualização e contêineres) e pelas redes e pela infraestrutura (camadas de protocolos, endereçamento IP, nuvem e sistemas distribuídos). Depois vêm a segurança da informação (os pilares da segurança, as ameaças, a LGPD e a criptografia) e a engenharia de software e a gestão de TI (métodos ágeis, Git, testes, DevOps, MLOps e governança de serviços). Ela completa Lógica e Programação: lá se aprende a escrever o programa, aqui se aprende onde ele roda e como ele chega às pessoas.',
 por_que='Quase todo trabalho hoje passa por sistemas, redes e dados. Entender como eles funcionam ajuda a resolver problemas sozinho, a conversar com equipes técnicas, a proteger as próprias contas e a escolher bem uma carreira em uma área com muita demanda, de suporte e infraestrutura a segurança, nuvem e dados.',
 como_estudar='Estude com o computador ligado: abra o terminal, veja os processos rodando, descubra o seu endereço IP, crie um repositório Git de teste. Para cada assunto, pergunte em que camada ele está e o que acontece na camada de baixo. Comandos e ferramentas mudam, os conceitos ficam; anote no caderno o conceito antes do comando.',
 areas={
  'ti.fundamentos_da_computacao': 'Da história dos computadores ao que acontece dentro deles: bits e bytes, portas lógicas, processador, memória e o ciclo de instrução.',
  'ti.sistemas': 'O software que administra a máquina: sistema operacional, processos, armazenamento, linha de comando, máquinas virtuais e contêineres.',
  'ti.redes_e_infraestrutura': 'Como os computadores conversam e onde os serviços rodam: camadas de protocolos, endereçamento IP, nuvem e sistemas distribuídos.',
  'ti.seguranca_da_informacao': 'Proteger informação e pessoas: os pilares da segurança, as ameaças mais comuns, a LGPD e a criptografia.',
  'ti.engenharia_de_software_e_gestao_de_ti': 'Como equipes constroem, testam, entregam e operam software e modelos de IA: métodos ágeis, Git, testes, DevOps, MLOps e governança de TI.'},
 referencias=['Organização Estruturada de Computadores, de Andrew S. Tanenbaum', 'Sistemas Operacionais Modernos, de Andrew S. Tanenbaum e Herbert Bos', 'Redes de Computadores e a Internet, de James Kurose e Keith Ross', 'Code: The Hidden Language of Computer Hardware and Software, de Charles Petzold', 'Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018)']),
'redacao': dict(
 resumo='A escrita argumentativa: planejar, escrever e revisar textos claros e bem fundamentados.',
 apresentacao='A matéria se concentra no texto dissertativo-argumentativo, o mais cobrado em provas e o mais útil para defender ideias: estrutura, coesão e coerência, estratégias de argumentação, proposta de intervenção e as cinco competências da redação do ENEM.',
 por_que='Escrever bem organiza o pensamento e é decisivo em provas, no trabalho e na vida pública. Reúne o que se aprende em Português (norma culta), Filosofia (argumentação) e Sociologia e História (repertório).',
 como_estudar='Escreva com frequência e reescreva a partir dos comentários. Planeje antes: tese, dois argumentos com repertório e proposta. Peça ao agente de Redação que corrija por competência.',
 areas={
  'redacao.escrita': 'Estrutura dissertativo-argumentativa, coesão, coerência, argumentação, proposta de intervenção e competências do ENEM.'},
 referencias=['Cartilha do Participante: A Redação no ENEM (Inep)', 'Para Entender o Texto, de Platão Savioli e José Luiz Fiorin']),
}
cat = json.load(open(sys.argv[1]))
for m in cat['materias']:
    t = T[m['id']]
    faltam = [a['id'] for a in m['areas'] if a['id'] not in t['areas']]
    sobram = set(t['areas']) - {a['id'] for a in m['areas']}
    assert not faltam and not sobram, (m['id'], faltam, sobram)
assert set(T) == {m['id'] for m in cat['materias']}
out = {'versao': 1, 'materias': {m['id']: T[m['id']] for m in cat['materias']}}
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print(len(T), 'matérias com texto;', sum(len(v['areas']) for v in T.values()), 'áreas')
