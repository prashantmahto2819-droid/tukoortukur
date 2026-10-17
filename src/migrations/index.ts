import * as migration_20261011_154143_initial from './20261011_154143_initial';
import * as migration_20261012_070317_update from './20261012_070317_update';
import * as migration_20261012_074632_update from './20261012_074632_update';
import * as migration_20261012_170000_newsroom from './20261012_170000_newsroom';
import * as migration_20261015_060000_slider_studio from './20261015_060000_slider_studio';
import * as migration_20261017_140000_growth from './20261017_140000_growth';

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
  {
    up: migration_20261015_060000_slider_studio.up,
    down: migration_20261015_060000_slider_studio.down,
    name: '20261015_060000_slider_studio',
  },
  {
    up: migration_20261017_140000_growth.up,
    down: migration_20261017_140000_growth.down,
    name: '20261017_140000_growth',
  },
];
