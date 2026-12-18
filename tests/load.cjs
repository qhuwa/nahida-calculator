require('../data/catalog.js');
require('../data/liyue.js');
require('../data/presets.js');
require('../data/presets-new.js');
for (const file of ['formula', 'model', 'rolls', 'characters', 'weapons', 'artifacts', 'party', 'conditions', 'calc', 'projection', 'optimizer']) {
  require('../engine/' + file + '.js');
}
module.exports = { N: globalThis.Nahida, D: globalThis.NahidaData };
