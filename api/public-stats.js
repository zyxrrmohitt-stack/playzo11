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
      // Same leaderboard as the app: users with leaderboardRank, lowest rank first
      const top = users.filter(u => u && u.leaderboardRank)
        .sort((a, b) => a.leaderboardRank - b.leaderboardRank).slice(0, 10)
        .map(u => ({
          rank: u.leaderboardRank,
          name: String(u.displayName || 'Player').slice(0, 18),
          earnings: Number(u.leaderboardDisplayEarnings) || 0,
        }));
      cache = {
        totalUsers: users.length,
        // Same total the app shows in each wallet: deposit + winning + bonus
        totalWalletCash: users.reduce((sum, u) => sum + (Number(u && u.depositBalance) || 0)
          + (Number(u && u.winningCash) || 0) + (Number(u && u.bonusCash) || 0), 0),
        top,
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
