const { cors, getUid } = require('../lib/firebase');
const { topPlayers } = require('../lib/users');

// Top 10 players with the most money in the app. Logged-in users only.
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  try {
    await getUid(req);
    const { top } = await topPlayers();
    res.json({ items: top });
  } catch (e) {
    res.status(e.message === 'Not logged in' ? 401 : 500).json({ message: e.message });
  }
};
