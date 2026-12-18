// The Coven Spread: one shared five-card spread a week. Each friend draws one card for the next open
// position; when everyone has drawn, the spread is complete and everyone who drew gets a bonus.
export const WEEKLY_POSITIONS = ['The coven’s heart', 'What we carry', 'What to release', 'What’s coming', 'Guidance'];
export const WEEKLY_THEMES = [
  'What does the coven need this week?', 'Where should we put our energy?', 'What are we learning together?',
  'What wants to bloom?', 'What can we let go of?', 'How can we look after each other?', 'What is the moon asking of us?',
  'What story are we in right now?', 'Where is the magic hiding?', 'What should we celebrate?', 'What are we not seeing?',
  'What would make this week gentler?',
];
/** Local Monday of the week containing ms, as YYYY-MM-DD. */
export function weekKey(ms) {
  const d = new Date(ms); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function weekTheme(week) {
  const [y, m, d] = week.split('-').map(Number);
  const n = Math.round(Date.UTC(y, m - 1, d) / (7 * 86400e3));
  return WEEKLY_THEMES[((n % WEEKLY_THEMES.length) + WEEKLY_THEMES.length) % WEEKLY_THEMES.length];
}
export const isWeekKey = w => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w);
