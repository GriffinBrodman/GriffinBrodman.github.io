// Item catalog. Pure data. Art for each id lives in client/art/*.js (same id).
// kind: floor (blocks walking, w×h tile footprint), rug (walkable, under floor items),
//       wall (on back wall, w tiles wide, h tiles tall), wallpaper, flooring,
//       hat | top | bottom | outfit | shoes | acc | cloak (clothing slots).
// price: Moonstones in the shop (null = not sold). unlock: rule that grants it for free.
//   { readings: n } | { card: id } | { suit: id } (all 14) | { majors: n } | { comments: n } | { daily: n } (cards of the day drawn)
// starter: true = everyone owns it from the start.

const I = (id, name, kind, o = {}) => ({ id, name, kind, w: 1, h: 1, price: null, ...o });

export const ITEMS = [
  // ---- furniture: starters
  I('bed_simple', 'Simple Bed', 'floor', { w: 2, h: 3, starter: true }),
  I('table_tarot', 'Reading Table', 'floor', { w: 2, h: 2, starter: true, fixed: true }),
  I('chair_wood', 'Wooden Chair', 'floor', { starter: true, seat: true }),
  I('rug_round', 'Round Rag Rug', 'rug', { w: 3, h: 2, starter: true }),
  I('lamp_candle', 'Candle Stand', 'floor', { starter: true, light: '#ffcf6e' }),
  I('plant_fern', 'Potted Fern', 'floor', { starter: true }),
  I('window_round', 'Round Window', 'wall', { w: 2, h: 2, starter: true }),
  I('wp_plain', 'Plaster Walls', 'wallpaper', { starter: true }),
  I('fl_planks', 'Oak Planks', 'flooring', { starter: true }),

  // ---- furniture: shop
  I('bed_canopy', 'Canopy Bed', 'floor', { w: 2, h: 3, price: 120 }),
  I('bookshelf', 'Bookshelf', 'floor', { w: 2, h: 1, price: 40 }),
  I('desk_writing', 'Writing Desk', 'floor', { w: 2, h: 1, price: 45 }),
  I('armchair', 'Velvet Armchair', 'floor', { price: 50, seat: true }),
  I('cauldron', 'Cauldron', 'floor', { price: 60, light: '#7dff9a' }),
  I('crystal_ball', 'Crystal Ball', 'floor', { price: 70, light: '#b9a8ff' }),
  I('plant_monstera', 'Monstera', 'floor', { price: 25 }),
  I('plant_hanging', 'Hanging Pothos', 'wall', { price: 20 }),
  I('candles_cluster', 'Candle Cluster', 'floor', { price: 15, light: '#ffcf6e' }),
  I('cat_bed', 'Cushion Bed', 'floor', { price: 20 }),
  I('dresser', 'Dresser', 'floor', { w: 2, h: 1, price: 40 }),
  // ---- winter set
  I('fir_tree', 'Little Fir Tree', 'floor', { price: 50, light: '#ffd27a' }),
  I('snow_globe', 'Snow Globe', 'floor', { price: 30 }),
  I('rug_snow', 'Snowflake Rug', 'rug', { w: 3, h: 2, price: 35 }),
  I('wreath', 'Wreath', 'wall', { price: 25 }),
  I('stocking', 'Moon Stocking', 'wall', { unlock: { daily: 7 } }),
  I('coven_banner', 'Coven Banner', 'wall', { w: 2, h: 2, unlock: { weekly: 2 } }),
  I('coven_candles', 'Five Candles', 'floor', { unlock: { weekly: 1 }, light: '#ffcf6e' }),
  I('mirror_stand', 'Standing Mirror', 'floor', { price: 35 }),
  I('stool', 'Toadstool Stool', 'floor', { price: 15, seat: true }),
  I('side_table', 'Side Table', 'floor', { price: 15 }),
  I('rug_long', 'Runner Rug', 'rug', { w: 4, h: 1, price: 20 }),
  I('rug_pentacle', 'Pentacle Rug', 'rug', { w: 3, h: 3, price: 45 }),
  I('shelf_wall', 'Potion Shelf', 'wall', { w: 2, h: 1, price: 30 }),
  I('painting_moth', 'Moth Painting', 'wall', { price: 25 }),
  I('clock_wall', 'Wall Clock', 'wall', { price: 25 }),
  I('herbs_drying', 'Drying Herbs', 'wall', { w: 2, h: 1, price: 18 }),
  I('wp_stripes', 'Plum Stripes', 'wallpaper', { price: 30 }),
  I('wp_stars', 'Night Sky Paper', 'wallpaper', { price: 45 }),
  I('wp_ivy', 'Ivy Trellis', 'wallpaper', { price: 40 }),
  I('fl_checker', 'Checkered Tile', 'flooring', { price: 30 }),
  I('fl_stone', 'Flagstone', 'flooring', { price: 35 }),
  I('fl_moss', 'Moss Carpet', 'flooring', { price: 40 }),

  // ---- reading milestones
  I('deck_box', 'Deck Box', 'floor', { unlock: { readings: 1 } }),
  I('incense', 'Incense Burner', 'floor', { unlock: { readings: 3 } }),
  I('altar', 'Little Altar', 'floor', { w: 2, h: 1, unlock: { readings: 5 }, light: '#ffcf6e' }),
  I('tapestry_eye', 'Eye Tapestry', 'wall', { w: 2, h: 2, unlock: { readings: 10 } }),
  I('crystal_cluster', 'Amethyst Cluster', 'floor', { unlock: { readings: 15 }, light: '#c08bff' }),
  I('fl_starry', 'Starfield Floor', 'flooring', { unlock: { readings: 25 } }),
  I('orrery', 'Brass Orrery', 'floor', { unlock: { readings: 40 } }),
  I('wp_arcana', 'Arcana Wallpaper', 'wallpaper', { unlock: { readings: 60 } }),
  I('throne_moon', 'Moon Throne', 'floor', { w: 2, h: 2, unlock: { readings: 78 }, seat: true }),
  I('portal_mirror', 'Scrying Portal', 'floor', { w: 2, h: 1, unlock: { readings: 100 }, light: '#6ee7ff' }),

  // ---- deck collection
  I('lamp_moon', 'Moon Lamp', 'floor', { unlock: { card: 'moon' }, light: '#cfe3ff' }),
  I('garland_star', 'Star Garland', 'wall', { w: 2, h: 1, unlock: { card: 'star' }, light: '#fff2a8' }),
  I('sunflowers', 'Sunflower Vase', 'floor', { unlock: { card: 'sun' } }),
  I('wheel_wall', 'Fortune Wheel', 'wall', { unlock: { card: 'wheel' } }),
  I('lantern_hermit', "Hermit's Lantern", 'floor', { unlock: { card: 'hermit' }, light: '#ffd27a' }),
  I('scales', 'Brass Scales', 'floor', { unlock: { card: 'justice' } }),
  I('tower_model', 'Tower Model', 'floor', { unlock: { card: 'tower' } }),
  I('lily_pond', 'Lily Basin', 'floor', { unlock: { card: 'temperance' } }),
  I('rug_wands', 'Ember Rug', 'rug', { w: 3, h: 2, unlock: { suit: 'wands' } }),
  I('rug_cups', 'Tide Rug', 'rug', { w: 3, h: 2, unlock: { suit: 'cups' } }),
  I('rug_swords', 'Gale Rug', 'rug', { w: 3, h: 2, unlock: { suit: 'swords' } }),
  I('rug_pentacles', 'Grove Rug', 'rug', { w: 3, h: 2, unlock: { suit: 'pentacles' } }),
  I('banner_majors', 'Major Arcana Banner', 'wall', { w: 2, h: 2, unlock: { majors: 22 } }),

  // ---- kindness
  I('teaset', 'Tea Set', 'floor', { unlock: { comments: 5 } }),
  I('letters', 'Letter Rack', 'wall', { unlock: { comments: 15 } }),
  I('loveseat', 'Loveseat', 'floor', { w: 2, h: 1, unlock: { comments: 30 }, seat: true }),

  // ---- clothing: starters
  I('top_tunic', 'Linen Tunic', 'top', { starter: true }),
  I('top_sweater', 'Cozy Sweater', 'top', { starter: true }),
  I('bottom_skirt', 'Long Skirt', 'bottom', { starter: true }),
  I('bottom_trousers', 'Trousers', 'bottom', { starter: true }),
  I('shoes_boots', 'Ankle Boots', 'shoes', { starter: true }),
  I('shoes_slippers', 'Slippers', 'shoes', { starter: true }),
  I('hat_witch', 'Witch Hat', 'hat', { starter: true }),

  // ---- clothing: shop
  I('outfit_robe', 'Star Robe', 'outfit', { price: 60 }),
  I('outfit_dress', 'Moth Dress', 'outfit', { price: 55 }),
  I('outfit_overalls', 'Garden Overalls', 'outfit', { price: 45 }),
  I('top_vest', 'Embroidered Vest', 'top', { price: 30 }),
  I('top_blouse', 'Puff Blouse', 'top', { price: 30 }),
  I('bottom_shorts', 'Shorts', 'bottom', { price: 20 }),
  I('shoes_mary', 'Mary Janes', 'shoes', { price: 25 }),
  I('hat_beret', 'Beret', 'hat', { price: 25 }),
  I('hat_flowers', 'Flower Crown', 'hat', { price: 30 }),
  I('hat_hood', 'Hood', 'hat', { price: 25 }),
  I('acc_glasses', 'Round Glasses', 'acc', { price: 20 }),
  I('acc_scarf', 'Scarf', 'acc', { price: 20 }),
  I('hat_beanie', 'Pompom Beanie', 'hat', { price: 25 }),
  I('top_fairisle', 'Snowfall Jumper', 'top', { price: 30 }),
  I('cloak_green', 'Moss Cloak', 'cloak', { price: 50 }),
  I('cloak_plum', 'Plum Cloak', 'cloak', { price: 50 }),

  // ---- clothing: unlocks
  I('acc_moon_pin', 'Moon Pendant', 'acc', { unlock: { readings: 3 } }),
  I('hat_star', 'Starry Witch Hat', 'hat', { unlock: { readings: 10 } }),
  I('cloak_night', 'Night Cloak', 'cloak', { unlock: { readings: 25 } }),
  I('outfit_priestess', 'Priestess Gown', 'outfit', { unlock: { card: 'priestess' } }),
  I('hat_crown', 'Sun Crown', 'hat', { unlock: { card: 'sun' } }),
  I('acc_shawl', 'Knitted Shawl', 'acc', { unlock: { comments: 10 } }),
];

export const ITEM_BY_ID = Object.assign(Object.create(null), Object.fromEntries(ITEMS.map(i => [i.id, i])));
export const CLOTHING_SLOTS = ['hat', 'top', 'bottom', 'outfit', 'shoes', 'acc', 'cloak'];
export const isClothing = it => CLOTHING_SLOTS.includes(it.kind);
export const isDecor = it => !isClothing(it);
