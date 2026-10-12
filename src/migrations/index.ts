import * as migration_20261011_154143_initial from './20261011_154143_initial';
import * as migration_20261012_070317_update from './20261012_070317_update';

export const migrations = [
  {
    up: migration_20261011_154143_initial.up,
    down: migration_20261011_154143_initial.down,
    name: '20261011_154143_initial',
  },
  {
    up: migration_20261012_070317_update.up,
    down: migration_20261012_070317_update.down,
    name: '20261012_070317_update'
  },
];
