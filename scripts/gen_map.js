const fs = require('fs');
const topojson = require('topojson-client');
const world = require('world-atlas/countries-110m.json');
const { geoNaturalEarth1, geoPath } = require('d3-geo');

const geo = topojson.feature(world, world.objects.countries);

const width = 980, height = 500;
const projection = geoNaturalEarth1().fitSize([width, height], geo);
const pathGen = geoPath(projection);

let paths = '';
const index = [];
for (const f of geo.features) {
  const d = pathGen(f);
  if (!d) continue;
  const name = (f.properties && f.properties.name) || 'Unknown';
  const id = f.id;
  const safeName = name.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  paths += `<path class="country" id="c${id}" data-name="${safeName}" d="${d}"></path>\n`;
  index.push({ id: `c${id}`, name });
}

const svg = `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" id="world-svg">\n${paths}</svg>`;
fs.writeFileSync('world-map.svg', svg);
fs.writeFileSync('world-index.json', JSON.stringify(index, null, 2));
console.log('done', index.length);
