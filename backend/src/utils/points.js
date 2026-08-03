const db = require('../db/database');

const DAILY_POINTS = 500;

// Cost per query complexity level, matching the AI engine's detected intent.
const COMPLEXITY_COST = {
  greeting: { level: 'easy', cost: 1 },
  thanks: { level: 'easy', cost: 1 },
  personality_change: { level: 'medium', cost: 5 },
  remember: { level: 'medium', cost: 5 },
  math: { level: 'medium', cost: 5 },
  general: { level: 'medium', cost: 5 },
  code: { level: 'hard', cost: 10 },
  error_explain: { level: 'very_hard', cost: 20 },
};
const DEFAULT_COST = { level: 'medium', cost: 5 };

function todayKey() {
  // Server-local calendar date, e.g. "2026-08-03"
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Resets a user's points to exactly 500 once per calendar day.
// Any unspent points do NOT carry over — the balance always becomes 500
// on the first check of a new day, never 500 + leftover.
function ensureDailyReset(user) {
  const today = todayKey();
  if (user.points_reset_date !== today) {
    db.prepare('UPDATE users SET points=?, points_reset_date=?, updated_at=? WHERE id=?')
      .run(DAILY_POINTS, today, Date.now(), user.id);
    user.points = DAILY_POINTS;
    user.points_reset_date = today;
  }
  return user;
}

function costForIntent(intent) {
  return COMPLEXITY_COST[intent] || DEFAULT_COST;
}

// Attempts to spend points for a query. Returns { ok, cost, level, remaining }.
// If the user doesn't have enough points, ok is false and nothing is deducted.
function spendPoints(user, intent) {
  ensureDailyReset(user);
  const { cost, level } = costForIntent(intent);
  if (user.points < cost) {
    return { ok: false, cost, level, remaining: user.points };
  }
  const remaining = user.points - cost;
  db.prepare('UPDATE users SET points=?, updated_at=? WHERE id=?').run(remaining, Date.now(), user.id);
  user.points = remaining;
  return { ok: true, cost, level, remaining };
}

module.exports = { DAILY_POINTS, ensureDailyReset, costForIntent, spendPoints };
