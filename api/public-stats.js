const { topPlayers } = require('../lib/users');

// Public, read-only numbers for the download page (no emails or ids).
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
  try {
    const d = await topPlayers();
    res.json({
      totalUsers: d.totalUsers,
      totalWalletCash: d.totalMoney,
      top: d.top.map(p => ({ rank: p.rank, name: p.name, earnings: p.total })),
      updatedAt: Date.now(),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'stats unavailable' });
  }
};
