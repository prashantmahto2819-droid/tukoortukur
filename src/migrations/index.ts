import * as migration_20261011_154143_initial from './20261011_154143_initial';
import * as migration_20261012_070317_update from './20261012_070317_update';
import * as migration_20261012_074632_update from './20261012_074632_update';
import * as migration_20261012_170000_newsroom from './20261012_170000_newsroom';
import * as migration_20261015_060000_slider_studio from './20261015_060000_slider_studio';
import * as migration_20261017_140000_growth from './20261017_140000_growth';
import * as migration_20261019_052910_newsdesk from './20261019_052910_newsdesk';
import * as migration_20261114_160000_desk_skip_pattern from './20261114_160000_desk_skip_pattern';
import * as migration_20261114_170000_desk_place from './20261114_170000_desk_place';
import * as migration_20261114_190000_desk_meta from './20261114_190000_desk_meta';
import * as migration_20261114_220000_social_relay from './20261114_220000_social_relay';
import * as migration_20261115_010000_relay_vivid from './20261115_010000_relay_vivid';
import * as migration_20261120_090000_comments_polls from './20261120_090000_comments_polls';
import * as migration_20261120_140000_bulletin from './20261120_140000_bulletin';
import * as migration_20261120_150000_reader_tips from './20261120_150000_reader_tips';
import * as migration_20261120_160000_scoreboards from './20261120_160000_scoreboards';
import * as migration_20261120_210000_notices_gallery from './20261120_210000_notices_gallery';
import * as migration_20261120_220000_daily_rates from './20261120_220000_daily_rates';
import * as migration_20261121_010000_factcheck from './20261121_010000_factcheck';
import * as migration_20261121_090000_providers_newsletter from './20261121_090000_providers_newsletter';
import * as migration_20261206_090000_staff_whatsapp from './20261206_090000_staff_whatsapp';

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
  {
    up: migration_20261019_052910_newsdesk.up,
    down: migration_20261019_052910_newsdesk.down,
    name: '20261019_052910_newsdesk',
  },
  {
    up: migration_20261114_160000_desk_skip_pattern.up,
    down: migration_20261114_160000_desk_skip_pattern.down,
    name: '20261114_160000_desk_skip_pattern',
  },
  {
    up: migration_20261114_170000_desk_place.up,
    down: migration_20261114_170000_desk_place.down,
    name: '20261114_170000_desk_place',
  },
  {
    up: migration_20261114_190000_desk_meta.up,
    down: migration_20261114_190000_desk_meta.down,
    name: '20261114_190000_desk_meta',
  },
  {
    up: migration_20261114_220000_social_relay.up,
    down: migration_20261114_220000_social_relay.down,
    name: '20261114_220000_social_relay',
  },
  {
    up: migration_20261115_010000_relay_vivid.up,
    down: migration_20261115_010000_relay_vivid.down,
    name: '20261115_010000_relay_vivid',
  },
  {
    up: migration_20261120_090000_comments_polls.up,
    down: migration_20261120_090000_comments_polls.down,
    name: '20261120_090000_comments_polls',
  },
  {
    up: migration_20261120_140000_bulletin.up,
    down: migration_20261120_140000_bulletin.down,
    name: '20261120_140000_bulletin',
  },
  {
    up: migration_20261120_150000_reader_tips.up,
    down: migration_20261120_150000_reader_tips.down,
    name: '20261120_150000_reader_tips',
  },
  {
    up: migration_20261120_160000_scoreboards.up,
    down: migration_20261120_160000_scoreboards.down,
    name: '20261120_160000_scoreboards',
  },
  {
    up: migration_20261120_210000_notices_gallery.up,
    down: migration_20261120_210000_notices_gallery.down,
    name: '20261120_210000_notices_gallery',
  },
  {
    up: migration_20261120_220000_daily_rates.up,
    down: migration_20261120_220000_daily_rates.down,
    name: '20261120_220000_daily_rates',
  },
  {
    up: migration_20261121_010000_factcheck.up,
    down: migration_20261121_010000_factcheck.down,
    name: '20261121_010000_factcheck',
  },
  {
    up: migration_20261121_090000_providers_newsletter.up,
    down: migration_20261121_090000_providers_newsletter.down,
    name: '20261121_090000_providers_newsletter',
  },
  {
    up: migration_20261206_090000_staff_whatsapp.up,
    down: migration_20261206_090000_staff_whatsapp.down,
    name: '20261206_090000_staff_whatsapp',
  },
];
