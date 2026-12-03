const fs = require('fs');
const data = JSON.parse(fs.readFileSync('node_modules/periodic-table-data/periodicTableData.json'));

const byNum = {};
data.forEach(d => { byNum[d.atomicNumber] = d; });

const positions = {}; // atomicNumber -> {row, col}

function setRow(row, startCol, nums) {
  nums.forEach((n, i) => { positions[n] = { row, col: startCol + i }; });
}

// Row 1
setRow(1, 1, [1]);
positions[2] = { row: 1, col: 18 };
// Row 2
setRow(2, 1, [3, 4]);
setRow(2, 13, [5, 6, 7, 8, 9, 10]);
// Row 3
setRow(3, 1, [11, 12]);
setRow(3, 13, [13, 14, 15, 16, 17, 18]);
// Row 4
setRow(4, 1, [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36]);
// Row 5
setRow(5, 1, [37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54]);
// Row 6
setRow(6, 1, [55, 56]);
setRow(6, 4, [72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86]);
// Row 7
setRow(7, 1, [87, 88]);
setRow(7, 4, [104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118]);
// Row 9: lanthanides
setRow(9, 4, [57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71]);
// Row 10: actinides
setRow(10, 4, [89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103]);

const out = data.map(d => ({
  atomicNumber: d.atomicNumber,
  symbol: d.symbol,
  name: d.name,
  atomicMass: d.atomicMass,
  color: '#' + (d.cPKHexColor || 'CCCCCC'),
  electronConfiguration: d.electronConfiguration,
  electronegativity: d.electronegativity,
  atomicRadius: d.atomicRadius,
  ionizationEnergy: d.ionizationEnergy,
  oxidationStates: d.oxidationStates,
  standardState: d.standardState,
  meltingPoint: d.meltingPoint,
  boilingPoint: d.boilingPoint,
  density: d.density,
  groupBlock: d.groupBlock,
  yearDiscovered: d.yearDiscovered,
  row: positions[d.atomicNumber] ? positions[d.atomicNumber].row : null,
  col: positions[d.atomicNumber] ? positions[d.atomicNumber].col : null,
}));

fs.writeFileSync('./app/data/periodic-table.json', JSON.stringify(out, null, 2));
console.log('wrote', out.length, 'elements');
