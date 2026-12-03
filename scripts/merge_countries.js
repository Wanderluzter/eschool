const { countries } = require('countries-list');
const idx = require('./app/data/world-index.json');
const fs = require('fs');

const contNames = { AF: 'África', AN: 'Antártida', AS: 'Ásia', EU: 'Europa', NA: 'América do Norte', OC: 'Oceania', SA: 'América do Sul' };

function norm(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
}

const byName = {};
for (const code of Object.keys(countries)) {
  const c = countries[code];
  byName[norm(c.name)] = { code, ...c };
}

const overrides = {
  unitedstatesofamerica: 'unitedstates',
  russianfederation: 'russia',
  republicofkorea: 'southkorea',
  koreademocraticpeoplesrepublicof: 'northkorea',
  iranislamicrepublicof: 'iran',
  venezuelabolivarianrepublicof: 'venezuela',
  boliviaplurinationalstateof: 'bolivia',
  tanzaniaunitedrepublicof: 'tanzania',
  unitedrepublicoftanzania: 'tanzania',
  syrianarabrepublic: 'syria',
  laopeoplesdemocraticrepublic: 'laos',
  bruneidarussalam: 'brunei',
  moldovarepublicof: 'moldova',
  czechia: 'czechrepublic',
  democraticrepublicofthecongo: 'democraticrepublicofthecongo',
  congodemocraticrepublicofthe: 'democraticrepublicofthecongo',
  republicofthecongo: 'congo',
  ivorycoast: 'coteivoire',
  cotedivoire: 'ivorycoast',
  vietnamsocialistrepublicof: 'vietnam',
  macedonia: 'northmacedonia',
  swaziland: 'eswatini',
  capeverde: 'caboverde',
  burma: 'myanmar',
  falklandislandsmalvinas: 'falklandislands',
  wsahara: 'westernsahara',
  demrepcongo: 'democraticrepublicofthecongo',
  dominicanrep: 'dominicanrepublic',
  falklandis: 'falklandislands',
  timorleste: 'timorleste',
  centralafricanrep: 'centralafricanrepublic',
  congo: 'congo',
  eqguinea: 'equatorialguinea',
  turkey: 'turkiye',
  solomonis: 'solomonislands',
  bosniaandherz: 'bosniaandherzegovina',
  ssudan: 'southsudan',
};

let matched = 0;
const unmatched = [];
const out = [];
for (const e of idx) {
  const n = norm(e.name);
  let hit = byName[n];
  if (!hit && overrides[n] && byName[overrides[n]]) hit = byName[overrides[n]];
  if (hit) {
    matched++;
    out.push({
      id: e.id, name: e.name, iso2: hit.code,
      continent: contNames[hit.continent] || hit.continent,
      capital: hit.capital, languages: hit.languages, currency: hit.currency,
    });
  } else {
    unmatched.push(e.name);
    out.push({ id: e.id, name: e.name, iso2: null, continent: null, capital: null, languages: [], currency: [] });
  }
}
console.log('matched', matched, '/', idx.length);
console.log('unmatched:', unmatched.join(' | '));
fs.writeFileSync('./app/data/countries.json', JSON.stringify(out, null, 2));
