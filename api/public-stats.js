const { db } = require('../lib/firebase');

// Public, read-only numbers for the download page.
// Only totals and display names are shared — no emails, phone numbers or ids.
let cache = null, cachedAt = 0;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
  try {
    if (!cache || Date.now() - cachedAt > 30000) {
      const users = Object.values((await db.ref('users').get()).val() || {});
      const players = users.map(u => ({
        name: String(u.displayName || u.username || u.name || 'Player').slice(0, 18),
        earnings: Number(u.totalEarnings) || 0,
        wins: Number(u.wonMatches) || 0,
      }));
      cache = {
        totalUsers: users.length,
        totalWinnings: players.reduce((s, p) => s + p.earnings, 0),
        totalWins: players.reduce((s, p) => s + p.wins, 0),
        top: players.filter(p => p.earnings > 0 || p.wins > 0)
          .sort((a, b) => b.earnings - a.earnings || b.wins - a.wins).slice(0, 10),
        updatedAt: Date.now(),
      };
      cachedAt = Date.now();
    }
    res.json(cache);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'stats unavailable' });
  }
};
