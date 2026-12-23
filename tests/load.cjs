require('../data/catalog.js');
require('../data/liyue.js');
require('../data/presets.js');
require('../data/presets-new.js');
for (const file of ['formula', 'model', 'rolls', 'characters', 'weapons', 'artifacts', 'party', 'conditions', 'calc', 'aura', 'projection', 'optimizer']) {
  require('../engine/' + file + '.js');
}
require('../data/queen-actions.js');
require('../engine/energy.js');
require('../engine/rotation.js');
require('../engine/planner.js');
module.exports = { N: globalThis.Nahida, D: globalThis.NahidaData };
