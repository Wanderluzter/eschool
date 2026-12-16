// Nomes em português para as entidades do Cliopatria (que vêm em inglês).
// Ordem: dicionário de nomes conhecidos → país atual (pelo nome em inglês, traduzido com Intl.DisplayNames)
// → regras simples ("X Dynasty" → "Dinastia X") → nome original.
(function (root) {
  const DICIONARIO = {
    'Roman Empire': 'Império Romano', 'Roman Republic': 'República Romana', 'Western Roman Empire': 'Império Romano do Ocidente',
    'Eastern Roman Empire': 'Império Romano do Oriente', 'Byzantine Empire': 'Império Bizantino', 'Holy Roman Empire': 'Sacro Império Romano-Germânico',
    'Holy Roman Empire Minor States': 'Estados menores do Sacro Império', 'Ottoman Empire': 'Império Otomano', 'Mongol Empire': 'Império Mongol',
    'Achaemenid Empire': 'Império Aquemênida', 'Sasanian Empire': 'Império Sassânida', 'Parthian Empire': 'Império Parta',
    'Seleucid Empire': 'Império Selêucida', 'Ptolemaic Kingdom': 'Reino Ptolomaico', 'Maurya Empire': 'Império Máuria',
    'Gupta Empire': 'Império Gupta', 'Kushan Empire': 'Império Cuchana', 'Hunnic Empire': 'Império Huno', 'Mughal Empire': 'Império Mogol',
    'Timurid Empire': 'Império Timúrida', 'Inca Empire': 'Império Inca', 'Aztec Empire': 'Império Asteca', 'Mali Empire': 'Império do Mali',
    'Songhai Empire': 'Império Songai', 'Ethiopian Empire': 'Império Etíope', 'Khmer Empire': 'Império Khmer', 'Tibetan Empire': 'Império Tibetano',
    'Great Seljuk Empire': 'Grande Império Seljúcida', 'Ghaznavid Empire': 'Império Gasnévida', 'Vijayanagara Empire': 'Império Vijayanagara',
    'Maratha Empire': 'Império Marata', 'Durrani Empire': 'Império Durrani', 'Russian Empire': 'Império Russo', 'Spanish Empire': 'Império Espanhol',
    'Portuguese Empire': 'Império Português', 'British Empire': 'Império Britânico', 'British Colonial Empire': 'Império colonial britânico',
    'Swedish Empire': 'Império Sueco', 'Austrian Empire': 'Império Austríaco', 'German Empire': 'Império Alemão', 'Empire of Japan': 'Império do Japão',
    'Empire of Brazil': 'Império do Brasil', 'Angevin Empire': 'Império Angevino', 'Carolingian Empire': 'Império Carolíngio', 'Merovingian Empire': 'Império Merovíngio',
    'Abbasid Caliphate': 'Califado Abássida', 'Umayyad Caliphate': 'Califado Omíada', 'Rashidun Caliphate': 'Califado Rashidun', 'Fatimid Caliphate': 'Califado Fatímida',
    'Almohad Caliphate': 'Califado Almóada', 'Caliphate of Córdoba': 'Califado de Córdoba', 'Emirate of Córdoba': 'Emirado de Córdoba', 'Sokoto Caliphate': 'Califado de Sokoto',
    'Ayyubid Sultanate': 'Sultanato Aiúbida', 'Mamluk Sultanate': 'Sultanato Mameluco', 'Delhi Sultanate': 'Sultanato de Délhi',
    'New Kingdom of Egypt': 'Novo Império do Egito', 'Middle Kingdom of Egypt': 'Médio Império do Egito', 'Old Kingdom of Egypt': 'Antigo Império do Egito',
    'Sumerian City-States': 'Cidades-Estado sumérias', 'Mayan City-States': 'Cidades-Estado maias', 'Zapotec Civilization': 'Civilização zapoteca',
    'Kingdom of Kush': 'Reino de Kush', 'Scythia': 'Cítia', 'Indo-Scythians': 'Indo-citas', 'Indo-Parthians': 'Indo-partas', 'Greco-Bactrian Kingdom': 'Reino Greco-Báctrio',
    'Western Satraps': 'Sátrapas Ocidentais', 'Spring and Autumn States': 'Estados da Primavera e Outono', 'Warring States': 'Reinos Combatentes',
    'Kingdom of the Franks': 'Reino dos Francos', 'Visigothic Kingdom': 'Reino Visigodo', 'Ostrogothic Kingdom': 'Reino Ostrogodo', 'Avar Khaganate': 'Canato Ávaro',
    'Eastern Göktürks': 'Göktürks Orientais', 'Western Göktürks': 'Göktürks Ocidentais', 'Uyghur Khaganate': 'Canato Uigur', 'Khazaria': 'Cazária',
    "Kievan Rus'": 'Rus de Kiev', 'Novgorod Republic': 'República de Novgorod', 'Golden Horde': 'Horda de Ouro', 'Nogai Horde': 'Horda Nogai',
    'Ilkhanate': 'Ilcanato', 'Chagatai Khanate': 'Canato de Chagatai', 'Kazakh Khanate': 'Canato Cazaque', 'Grand Duchy of Lithuania': 'Grão-Ducado da Lituânia',
    'Grand Principality of Moscow': 'Grão-Principado de Moscou', 'Tsardom of Russia': 'Czarado da Rússia', 'Polish-Lithuanian Commonwealth': 'República das Duas Nações',
    'Kalmar Union': 'União de Kalmar', 'Iberian Union': 'União Ibérica', 'Denmark-Norway': 'Dinamarca-Noruega', 'Habsburg Monarchy': 'Monarquia de Habsburgo',
    'Austria-Hungary': 'Áustria-Hungria', 'Kingdom of France': 'Reino da França', 'Kingdom of England': 'Reino da Inglaterra', 'Kingdom of Portugal': 'Reino de Portugal',
    'Kingdom of Spain': 'Reino da Espanha', 'Kingdom of Castile': 'Reino de Castela', 'Kingdom of Aragon': 'Reino de Aragão', 'Kingdom of Scotland': 'Reino da Escócia',
    'Kingdom of Denmark': 'Reino da Dinamarca', 'Kingdom of Sweden': 'Reino da Suécia', 'Old Kingdom of Norway': 'Antigo Reino da Noruega',
    'Scandinavian minor kingdoms': 'Pequenos reinos escandinavos', 'Tibet': 'Tibete', 'Tibetans': 'Tibetanos', 'Haudenosaunee': 'Haudenosaunee (iroqueses)',
    'British East India Company': 'Companhia Britânica das Índias Orientais', 'British Raj': 'Índia britânica', 'Dutch East Indies': 'Índias Orientais Neerlandesas',
    'French Indochina': 'Indochina Francesa', 'Belgian Congo': 'Congo Belga', 'British Africa': 'África britânica', 'French Africa': 'África francesa',
    'German Africa': 'África alemã', 'Italian Africa': 'África italiana', 'British Cape Colony': 'Colônia do Cabo (britânica)', 'British Gold Coast': 'Costa do Ouro (britânica)',
    'French Consulate': 'Consulado Francês', 'French Second Republic': 'Segunda República Francesa', 'French Third Republic': 'Terceira República Francesa',
    'French Fifth Republic': 'França', 'Vichy France': 'França de Vichy', 'Free French': 'França Livre', 'Weimar Republic': 'República de Weimar', 'Nazi Germany': 'Alemanha nazista',
    'Francoist Spain': 'Espanha franquista', 'Estado Novo': 'Estado Novo', 'Union of Soviet Socialist Republics': 'União Soviética', 'Republics of the Soviet Union': 'Repúblicas da União Soviética',
    'United States of America': 'Estados Unidos', 'Brazilian Republic': 'República do Brasil', 'Unitary State of Brazil': 'Brasil (Estado Novo)', 'Republic of Brazil': 'Brasil',
    'Argentine Confederation': 'Confederação Argentina', 'Republic of New Granada': 'República de Nova Granada', 'Second Federal Republic of Mexico': 'Segunda República Federal do México',
    'Commonwealth of Nations': 'Comunidade das Nações', 'British Overseas Territories': 'Territórios britânicos ultramarinos', 'Russian-occupied territories': 'Territórios ocupados pela Rússia',
    'Kuomintang': 'China nacionalista (Kuomintang)', 'Republic of China': 'República da China', "People's Republic of China": 'China',
    'Third Hellenic Republic': 'Grécia', 'Éire': 'Irlanda', 'Communist Cuba': 'Cuba', 'Communist Laos': 'Laos', 'Federated Republic of Germany': 'Alemanha',
    'Second Republic of Austria': 'Áustria', 'Union of Myanmar': 'Mianmar', 'Burma': 'Birmânia', 'Former Yugoslav Republic of Macedonia': 'Macedônia do Norte',
    'Turkish Republic of Northern Cyprus': 'Chipre do Norte', 'United Kingdoms of Sweden and Norway': 'Reinos Unidos da Suécia e Noruega', 'Muhammad Ali Dynasty': 'Dinastia de Muhammad Ali',
    'Bosnia and Herzegovina': 'Bósnia e Herzegovina', 'Russian Federation': 'Rússia', 'Republic of Korea': 'Coreia do Sul',
    "Democratic People's Republic of Korea": 'Coreia do Norte', 'Republic of the Congo': 'República do Congo', 'Democratic Republic of the Congo': 'República Democrática do Congo',
    'Central African Republic': 'República Centro-Africana', 'Dominican Republic': 'República Dominicana', 'Czech Republic': 'Tchéquia', 'East Timor': 'Timor-Leste',
    'South Africa': 'África do Sul', 'South Sudan': 'Sudão do Sul', 'Equatorial Guinea': 'Guiné Equatorial', 'Greenland': 'Groenlândia',
    'Protectorate of the Western Regions': 'Protetorado das Regiões Ocidentais', 'Han Dynasty': 'Dinastia Han', 'Pahlavi Dynasty': 'Dinastia Pahlavi',
  };
  const PREFIXOS = /^(?:the )?(?:(?:Federal|Federated|Islamic|People's|Democratic|Arab|Socialist|Oriental|Argentine|Bolivarian|Plurinational|United|Democratic People's|Cooperative|Hashemite|Union|Commonwealth|Kingdom|Republic|State|Sultanate|Principality|Grand Duchy|Emirate)\s)*(?:Republic|Kingdom|State|Sultanate|Commonwealth|Principality|Grand Duchy|Emirate|Federation|Confederation)\s+of\s+(?:the\s+)?/i;
  const REGRAS = [
    [/^(.+) Dynasty$/, 'Dinastia $1'], [/^(.+) Khanate$/, 'Canato $1'], [/^Khanate of (.+)$/, 'Canato de $1'],
    [/^(.+) Sultanate$/, 'Sultanato $1'], [/^(.+) Caliphate$/, 'Califado $1'], [/^(.+) Khaganate$/, 'Canato $1'],
    [/^Emirate of (.+)$/, 'Emirado de $1'], [/^Kingdom of (?:the )?(.+)$/, 'Reino de $1'], [/^Duchy of (.+)$/, 'Ducado de $1'],
    [/^Principality of (.+)$/, 'Principado de $1'], [/^Republic of (?:the )?(.+)$/, 'República de $1'], [/^(.+) Kingdom$/, 'Reino $1'],
    [/^(.+) City-States$/, 'Cidades-Estado de $1'],
  ];

  function criar(paises, displayNames) {
    // nome em inglês do país atual → nome em português
    const porNome = {};
    (paises || []).forEach(p => {
      let pt = null;
      try { pt = displayNames && p.iso2 ? displayNames.of(p.iso2) : null; } catch (e) { pt = null; }
      if (pt && pt !== p.iso2) porNome[p.name.toLowerCase()] = pt;
    });
    const cache = {};
    function nome(original) {
      if (!original) return '';
      if (cache[original]) return cache[original];
      const limpo = String(original).replace(/^\((.*)\)$/, '$1').trim();
      let r = DICIONARIO[limpo];
      if (!r) {
        const pais = porNome[limpo.toLowerCase()] || porNome[limpo.replace(PREFIXOS, '').toLowerCase()];
        if (pais) r = pais;
      }
      if (!r) {
        for (const [re, modelo] of REGRAS) if (re.test(limpo)) { r = limpo.replace(re, modelo); break; }
      }
      return (cache[original] = r || limpo);
    }
    return { nome, paisPt: p => (p && (porNome[String(p.name).toLowerCase()] || p.name)) || '' };
  }

  const api = { criar, DICIONARIO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.Eschool = root.Eschool || {}; root.Eschool.globoNomes = api; }
})(typeof window !== 'undefined' ? window : globalThis);
