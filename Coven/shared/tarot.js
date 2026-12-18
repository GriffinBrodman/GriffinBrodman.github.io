// 78-card tarot deck + spreads. Pure data, shared by client and server.

const MAJORS = [
  ['fool', 'The Fool', 'beginnings, leap, innocence', 'recklessness, hesitation'],
  ['magician', 'The Magician', 'will, skill, manifestation', 'manipulation, untapped talent'],
  ['priestess', 'The High Priestess', 'intuition, mystery, inner voice', 'secrets, disconnection'],
  ['empress', 'The Empress', 'abundance, nurture, creativity', 'smothering, creative block'],
  ['emperor', 'The Emperor', 'structure, authority, stability', 'rigidity, control'],
  ['hierophant', 'The Hierophant', 'tradition, teaching, belief', 'rebellion, new paths'],
  ['lovers', 'The Lovers', 'union, choice, harmony', 'imbalance, misalignment'],
  ['chariot', 'The Chariot', 'drive, victory, direction', 'scattered, no control'],
  ['strength', 'Strength', 'courage, patience, compassion', 'self-doubt, raw emotion'],
  ['hermit', 'The Hermit', 'solitude, reflection, guidance', 'isolation, withdrawal'],
  ['wheel', 'Wheel of Fortune', 'cycles, luck, turning point', 'resistance, bad luck'],
  ['justice', 'Justice', 'truth, fairness, cause & effect', 'dishonesty, avoidance'],
  ['hanged', 'The Hanged Man', 'pause, surrender, new view', 'stalling, martyrdom'],
  ['death', 'Death', 'endings, transformation, release', 'clinging, stagnation'],
  ['temperance', 'Temperance', 'balance, moderation, patience', 'excess, discord'],
  ['devil', 'The Devil', 'attachment, shadow, temptation', 'release, breaking free'],
  ['tower', 'The Tower', 'upheaval, revelation, sudden change', 'averted disaster, fear of change'],
  ['star', 'The Star', 'hope, renewal, serenity', 'despair, lost faith'],
  ['moon', 'The Moon', 'illusion, dreams, the unknown', 'clarity, released fear'],
  ['sun', 'The Sun', 'joy, success, vitality', 'temporary clouds, ego'],
  ['judgement', 'Judgement', 'awakening, reckoning, calling', 'self-doubt, ignoring the call'],
  ['world', 'The World', 'completion, wholeness, travel', 'loose ends, delays'],
];

export const SUITS = [
  { id: 'wands', name: 'Wands', element: 'fire', theme: 'passion, energy, action' },
  { id: 'cups', name: 'Cups', element: 'water', theme: 'emotion, love, intuition' },
  { id: 'swords', name: 'Swords', element: 'air', theme: 'thought, truth, conflict' },
  { id: 'pentacles', name: 'Pentacles', element: 'earth', theme: 'work, money, body' },
];

const RANKS = [
  ['ace', 'Ace'], ['2', 'Two'], ['3', 'Three'], ['4', 'Four'], ['5', 'Five'],
  ['6', 'Six'], ['7', 'Seven'], ['8', 'Eight'], ['9', 'Nine'], ['10', 'Ten'],
  ['page', 'Page'], ['knight', 'Knight'], ['queen', 'Queen'], ['king', 'King'],
];

const MINOR_KEYS = {
  wands: [
    ['inspiration, spark, potential', 'delays, lack of direction'],
    ['planning, decisions, vision', 'fear of the unknown'],
    ['expansion, foresight, progress', 'obstacles, frustration'],
    ['celebration, home, harmony', 'transition, instability'],
    ['competition, conflict, tension', 'avoiding conflict'],
    ['victory, recognition, pride', 'ego, fall from grace'],
    ['defense, perseverance, standing firm', 'overwhelm, giving up'],
    ['speed, movement, news', 'waiting, frustration'],
    ['resilience, last stand, grit', 'exhaustion, paranoia'],
    ['burden, responsibility, effort', 'letting go, delegating'],
    ['curiosity, enthusiasm, discovery', 'impatience, false starts'],
    ['adventure, passion, impulsiveness', 'haste, scattered energy'],
    ['confidence, warmth, determination', 'jealousy, insecurity'],
    ['leadership, vision, boldness', 'impulsiveness, high expectations'],
  ],
  cups: [
    ['new feelings, love, compassion', 'blocked emotions'],
    ['partnership, connection, attraction', 'imbalance, broken ties'],
    ['friendship, celebration, community', 'gossip, overindulgence'],
    ['apathy, contemplation, reevaluation', 'new awareness'],
    ['loss, regret, grief', 'acceptance, moving on'],
    ['nostalgia, memories, innocence', 'living in the past'],
    ['choices, fantasy, illusion', 'clarity, focus'],
    ['walking away, seeking more', 'fear of change, drifting'],
    ['contentment, wishes granted', 'smugness, dissatisfaction'],
    ['harmony, family, happiness', 'disconnection, strained bonds'],
    ['creative messages, intuition', 'emotional immaturity'],
    ['romance, charm, following the heart', 'moodiness, unrealistic'],
    ['compassion, calm, emotional security', 'codependence, insecurity'],
    ['emotional balance, diplomacy', 'manipulation, volatility'],
  ],
  swords: [
    ['clarity, breakthrough, truth', 'confusion, chaos'],
    ['stalemate, difficult choice', 'indecision, information overload'],
    ['heartbreak, sorrow, hurt', 'recovery, forgiveness'],
    ['rest, recuperation, retreat', 'restlessness, burnout'],
    ['conflict, defeat, winning at a cost', 'reconciliation, regret'],
    ['transition, moving on, passage', 'unfinished business'],
    ['strategy, stealth, deception', 'coming clean, conscience'],
    ['restriction, feeling trapped', 'release, self-acceptance'],
    ['anxiety, worry, nightmares', 'hope, reaching out'],
    ['endings, rock bottom, release', 'recovery, regeneration'],
    ['curiosity, new ideas, vigilance', 'all talk, haste'],
    ['ambition, action, fast thinking', 'impulsiveness, burnout'],
    ['independence, clear boundaries', 'coldness, bitterness'],
    ['intellect, authority, truth', 'misuse of power'],
  ],
  pentacles: [
    ['opportunity, prosperity, new venture', 'missed chance, poor planning'],
    ['balance, juggling, adaptability', 'overwhelm, disorganization'],
    ['teamwork, craft, learning', 'lack of teamwork'],
    ['security, saving, control', 'greed, letting go'],
    ['hardship, worry, isolation', 'recovery, help arrives'],
    ['generosity, giving, receiving', 'debt, strings attached'],
    ['patience, investment, long view', 'impatience, little reward'],
    ['diligence, mastery, practice', 'perfectionism, no focus'],
    ['abundance, luxury, self-reliance', 'overwork, hustle'],
    ['legacy, family, wealth', 'loss, family disputes'],
    ['ambition, study, manifestation', 'procrastination'],
    ['hard work, routine, reliability', 'boredom, stagnation'],
    ['nurturing, practical, providing', 'self-neglect, work-home imbalance'],
    ['wealth, discipline, security', 'stubbornness, materialism'],
  ],
};

export const CARDS = [];
MAJORS.forEach(([id, name, up, rev], i) => {
  CARDS.push({ id, name, arcana: 'major', number: i, suit: null, rank: null, up, rev });
});
for (const s of SUITS) {
  RANKS.forEach(([rid, rname], i) => {
    const [up, rev] = MINOR_KEYS[s.id][i];
    CARDS.push({
      id: `${rid}-${s.id}`, name: `${rname} of ${s.name}`, arcana: 'minor',
      number: i + 1, suit: s.id, rank: rid, up, rev,
    });
  });
}
export const CARD_BY_ID = Object.assign(Object.create(null), Object.fromEntries(CARDS.map(c => [c.id, c])));

// Spreads: positions are laid out on a small grid (x, y in card units; rot for crossing card).
export const SPREADS = [
  { id: 'single', name: 'Single Card', positions: [
    { label: 'The Message', x: 0, y: 0 }] },
  { id: 'ppf', name: 'Past · Present · Future', positions: [
    { label: 'Past', x: 0, y: 0 }, { label: 'Present', x: 1, y: 0 }, { label: 'Future', x: 2, y: 0 }] },
  { id: 'sao', name: 'Situation · Action · Outcome', positions: [
    { label: 'Situation', x: 0, y: 0 }, { label: 'Action', x: 1, y: 0 }, { label: 'Outcome', x: 2, y: 0 }] },
  { id: 'mbs', name: 'Mind · Body · Spirit', positions: [
    { label: 'Mind', x: 0, y: 0 }, { label: 'Body', x: 1, y: 0 }, { label: 'Spirit', x: 2, y: 0 }] },
  { id: 'horseshoe', name: 'Horseshoe', positions: [
    { label: 'Past', x: 0, y: 0 }, { label: 'Present', x: 0.5, y: 1 }, { label: 'Hidden influences', x: 1.5, y: 1.6 },
    { label: 'Obstacles', x: 3, y: 1.9 }, { label: 'External influences', x: 4.5, y: 1.6 },
    { label: 'Advice', x: 5.5, y: 1 }, { label: 'Outcome', x: 6, y: 0 }] },
  { id: 'celtic', name: 'Celtic Cross', positions: [
    { label: 'Present', x: 1, y: 1.5 }, { label: 'Challenge', x: 1, y: 1.5, rot: true },
    { label: 'Foundation', x: 1, y: 2.5 }, { label: 'Recent past', x: 0, y: 1.5 },
    { label: 'Potential', x: 1, y: 0.5 }, { label: 'Near future', x: 2, y: 1.5 },
    { label: 'Self', x: 3.3, y: 3 }, { label: 'Environment', x: 3.3, y: 2 },
    { label: 'Hopes & fears', x: 3.3, y: 1 }, { label: 'Outcome', x: 3.3, y: 0 }] },
  { id: 'custom', name: 'Custom', custom: true, positions: [] },
];
export const SPREAD_BY_ID = Object.assign(Object.create(null), Object.fromEntries(SPREADS.map(s => [s.id, s])));

export const MOODS = ['hopeful', 'curious', 'unsettled', 'peaceful', 'determined', 'tender', 'mysterious', 'joyful'];

export function customPositions(n) {
  n = Math.max(1, Math.min(12, n | 0));
  const cols = Math.min(n, 6);
  return Array.from({ length: n }, (_, i) => ({ label: `Card ${i + 1}`, x: i % cols, y: Math.floor(i / cols) * 1.15 }));
}
