// Location definitions. Every location renders the same way (see scene.js): a back wall band of
// `wallH` tiles, a W×H floor grid, wall items, rugs, floor items and exits.
// Exits: { x, y, to, label, dir } — stepping onto floor tile (x,y) while moving `dir` travels `to`.
import { DEFAULT_ROOM } from '../shared/economy.js';

export const COMMON = ['courtyard', 'hall', 'library', 'tearoom', 'observatory'];

const it = (id, x, y, o = {}) => ({ id, x, y, flip: false, ...o });
const wall = (id, x, y = 0, o = {}) => ({ id, x, y, flip: false, wall: true, ...o });

function courtyardFloor(x, y) {
  const plaza = x >= 6 && x <= 17 && y >= 3 && y <= 7;
  const doorPath = [3, 4, 11, 12, 19, 20, 22, 23].includes(x) && y <= 3;
  if (plaza || doorPath) return 'cobble';
  if ((y === 5 && (x < 6 || x > 17)) || (x === 11 || x === 12) && y > 7) return 'path';
  return 'grass';
}

export const LOCATIONS = {
  courtyard: {
    name: 'The Courtyard', outdoor: true, W: 24, H: 9, wallH: 4, wallTile: 'facade', floor: courtyardFloor, sideWalls: false,
    items: [
      wall('arch_door', 3.25, 1, { label: 'Library' }), wall('big_door', 11, 0, { label: 'The Hall' }), wall('arch_door', 19.25, 1, { label: 'Tea Room' }),
      wall('wall_window', 6, 1), wall('wall_window', 8, 1), wall('wall_window', 14, 1), wall('wall_window', 16, 1),
      wall('ivy', 0, 1), wall('ivy', 13, 1), wall('arch_door', 22.25, 1, { label: 'Observatory' }),
      it('fountain', 10, 4), it('reading_board', 6, 1, { interact: 'board' }),
      it('bench', 15, 2, { seat: true }), it('bench', 7, 7, { seat: true }), it('bench', 15, 7, { seat: true }),
      it('tree', 0, 6), it('tree', 22, 6), it('tree', 1, 1), it('flowers', 21, 3),
      it('flowers', 3, 7), it('flowers', 4, 7), it('flowers', 19, 7), it('flowers', 20, 7), it('flowers', 9, 1), it('flowers', 14, 1),
      it('hedge', 0, 4), it('hedge', 23, 4),
      it('lamppost', 5, 3), it('lamppost', 18, 3),
    ],
    exits: [
      { x: 3, y: 0, to: 'library', dir: 'up', label: 'Library' }, { x: 4, y: 0, to: 'library', dir: 'up', label: 'Library' },
      { x: 11, y: 0, to: 'hall', dir: 'up', label: 'The Hall' }, { x: 12, y: 0, to: 'hall', dir: 'up', label: 'The Hall' },
      { x: 19, y: 0, to: 'tearoom', dir: 'up', label: 'Tea Room' }, { x: 20, y: 0, to: 'tearoom', dir: 'up', label: 'Tea Room' },
      { x: 22, y: 0, to: 'observatory', dir: 'up', label: 'Observatory' }, { x: 23, y: 0, to: 'observatory', dir: 'up', label: 'Observatory' },
    ],
    music: 'courtyard',
  },
  hall: {
    name: 'The Hall', W: 22, H: 4, wallH: 3, wallTile: 'wp_stripes', floorTile: 'fl_parquet', sideWalls: true,
    items: [it('rug_hall', 9, 1), it('plant_monstera', 0, 0), it('plant_monstera', 21, 0), it('lamp_candle', 5, 0), it('lamp_candle', 16, 0),
      wall('painting_moth', 10, 0.5), wall('clock_wall', 11, 0.5)],
    // player doors are generated (see playerDoors)
    exits: [{ x: 10, y: 3, to: 'courtyard', dir: 'down', label: 'Courtyard' }, { x: 11, y: 3, to: 'courtyard', dir: 'down', label: 'Courtyard' }],
    music: 'indoor',
  },
  library: {
    name: 'The Library', W: 16, H: 8, wallH: 3, wallTile: 'wp_ivy', floorTile: 'fl_planks', sideWalls: true,
    items: [
      it('big_shelf', 0, 0), it('big_shelf', 3, 0), it('big_shelf', 10, 0), it('big_shelf', 13, 0),
      it('rug_pentacle', 6, 3), it('armchair', 6, 2, { seat: true }), it('armchair', 9, 2, { seat: true }), it('side_table', 7, 2), it('side_table', 8, 2),
      it('desk_writing', 1, 5), it('chair_wood', 3, 5, { seat: true }), it('bookshelf', 13, 5), it('plant_fern', 15, 7), it('crystal_ball', 1, 7),
      it('candles_cluster', 6, 0), it('candles_cluster', 9, 0),
      wall('window_round', 7, 0), wall('tapestry_eye', 4.5, 0.2, { deco: true }),
    ],
    exits: [{ x: 7, y: 7, to: 'courtyard', dir: 'down', label: 'Courtyard' }, { x: 8, y: 7, to: 'courtyard', dir: 'down', label: 'Courtyard' }],
    music: 'indoor',
  },
  tearoom: {
    name: 'The Tea Room', W: 16, H: 8, wallH: 3, wallTile: 'wp_plain', floorTile: 'fl_stone', sideWalls: true,
    items: [
      wall('fireplace', 1, 0), it('counter', 9, 0, { interact: 'shop' }), it('counter', 12, 0, { interact: 'shop' }),
      it('dining_table', 6, 3, { interact: 'weekly' }), it('chair_wood', 5, 4, { seat: true }), it('chair_wood', 9, 4, { seat: true, flip: true }),
      it('armchair', 1, 3, { seat: true }), it('armchair', 3, 3, { seat: true }), it('rug_round', 1, 5), it('teaset', 3, 2),
      it('plant_monstera', 15, 6), it('cat_bed', 0, 7), it('sunflowers', 15, 2),
      wall('herbs_drying', 9, 0.3), wall('herbs_drying', 12, 0.3), wall('shelf_wall', 5, 0.8), wall('wall_window', 14, 0.5),
    ],
    exits: [{ x: 7, y: 7, to: 'courtyard', dir: 'down', label: 'Courtyard' }, { x: 8, y: 7, to: 'courtyard', dir: 'down', label: 'Courtyard' }],
    music: 'indoor',
  },
  observatory: {
    name: 'The Observatory', W: 16, H: 8, wallH: 3, wallTile: 'wp_stars', floorTile: 'fl_starry', sideWalls: true,
    items: [
      wall('star_map', 2, 0, { interact: 'collection' }), wall('star_map', 11, 0, { interact: 'collection' }), wall('garland_star', 7, 0.2),
      it('telescope', 7, 1, { interact: 'collection' }), it('orrery', 2, 4), it('orrery', 13, 4), it('crystal_cluster', 0, 7), it('crystal_cluster', 15, 7),
      it('rug_cups', 6, 4), it('stool', 5, 3, { seat: true }), it('stool', 10, 3, { seat: true }), it('lamp_moon', 0, 0), it('lamp_moon', 15, 0),
      it('portal_mirror', 13, 0, { deco: true }),
    ],
    exits: [{ x: 7, y: 7, to: 'courtyard', dir: 'down', label: 'Courtyard' }, { x: 8, y: 7, to: 'courtyard', dir: 'down', label: 'Courtyard' }],
    music: 'night',
  },
};

/** The hall gets one door per player. */
export function hallWithDoors(players) {
  const base = LOCATIONS.hall;
  const items = [...base.items], exits = [...base.exits];
  players.slice(0, 5).forEach((p, i) => {
    const x = [2, 6, 13, 17, 20][i];
    items.push(wall('door', x, 1, { label: p.name, owner: p.id }));
    exits.push({ x, y: 0, to: `room:${p.id}`, dir: 'up', label: `${p.name}'s room` });
  });
  return { ...base, items, exits };
}

/** A player's room from their saved layout. */
export function playerRoom(player) {
  const room = player.room || DEFAULT_ROOM;
  return {
    name: `${player.name}'s Room`, owner: player.id, W: 14, H: 8, wallH: 3, wallTile: room.wallpaper, floorTile: room.flooring,
    sideWalls: true, items: room.items.map(i => ({ ...i, ...(i.id === 'table_tarot' ? { interact: 'table' } : {}) })),
    exits: [{ x: 6, y: 7, to: 'hall', dir: 'down', label: 'The Hall' }, { x: 7, y: 7, to: 'hall', dir: 'down', label: 'The Hall' }],
    music: 'room',
  };
}

export function resolveLocation(id, players) {
  if (id === 'hall') return hallWithDoors(players);
  if (id?.startsWith('room:')) {
    const p = players.find(p => `room:${p.id}` === id);
    return p ? playerRoom(p) : null;
  }
  return LOCATIONS[id] || null;
}

export function locationName(id, players) {
  if (id?.startsWith('room:')) { const p = players.find(p => `room:${p.id}` === id); return p ? `${p.name}'s Room` : 'a room'; }
  return LOCATIONS[id]?.name || 'somewhere';
}
