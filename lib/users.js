const { db } = require('./firebase');

// 10-digit Indian mobile number, or '' if invalid
function normMobile(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length > 10) d = d.slice(-10);
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}

async function findByChild(child, value) {
  const snap = await db.ref('users').orderByChild(child).equalTo(value).limitToFirst(1).get();
  const v = snap.val();
  if (!v) return null;
  const uid = Object.keys(v)[0];
  return { uid, ...v[uid] };
}

// Top 10 players by money inside the app (deposit + winning + bonus)
let lbCache = null, lbAt = 0;
async function topPlayers() {
  if (lbCache && Date.now() - lbAt < 30000) return lbCache;
  const users = Object.values((await db.ref('users').get()).val() || {});
  const total = u => (Number(u.depositBalance) || 0) + (Number(u.winningCash) || 0) + (Number(u.bonusCash) || 0);
  lbCache = {
    totalUsers: users.length,
    totalMoney: users.reduce((s, u) => s + total(u || {}), 0),
    top: users.filter(u => u && total(u) > 0).sort((a, b) => total(b) - total(a)).slice(0, 10)
      .map((u, i) => ({
        rank: i + 1,
        name: String(u.displayName || u.username || 'Player').slice(0, 18),
        photoURL: u.photoURL || '',
        total: Math.round(total(u) * 100) / 100,
      })),
  };
  lbAt = Date.now();
  return lbCache;
}

module.exports = { normMobile, findByChild, topPlayers };
