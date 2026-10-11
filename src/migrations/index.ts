import * as migration_20261011_154143_initial from './20261011_154143_initial';

export const migrations = [
  {
    up: migration_20261011_154143_initial.up,
    down: migration_20261011_154143_initial.down,
    name: '20261011_154143_initial'
  },
];
