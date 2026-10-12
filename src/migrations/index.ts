import * as migration_20261011_154143_initial from './20261011_154143_initial';
import * as migration_20261012_070317_update from './20261012_070317_update';
import * as migration_20261012_074632_update from './20261012_074632_update';
import * as migration_20261012_170000_newsroom from './20261012_170000_newsroom';

export const migrations = [
  {
    up: migration_20261011_154143_initial.up,
    down: migration_20261011_154143_initial.down,
    name: '20261011_154143_initial',
  },
  {
    up: migration_20261012_070317_update.up,
    down: migration_20261012_070317_update.down,
    name: '20261012_070317_update',
  },
  {
    up: migration_20261012_074632_update.up,
    down: migration_20261012_074632_update.down,
    name: '20261012_074632_update',
  },
  {
    up: migration_20261012_170000_newsroom.up,
    down: migration_20261012_170000_newsroom.down,
    name: '20261012_170000_newsroom',
  },
];
