const { db, cors, getUid } = require('../lib/firebase');
const { creditIfPaid } = require('../lib/credit');

// Re-checks this user's unpaid orders from the last 24 hours.
// Catches payments that were made late or missed earlier.
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' });
  try {
    const uid = await getUid(req);
    const snap = await db.ref('paymentOrders').orderByChild('uid').equalTo(uid).get();
    const since = Date.now() - 24 * 60 * 60 * 1000;
    let credited = 0;
    const orders = Object.entries(snap.val() || {}).filter(([, o]) =>
      o.status !== 'success' && o.status !== 'crediting' && (o.createdAt || 0) > since);
    for (const [orderId] of orders) {
      const r = await creditIfPaid(orderId).catch(() => null);
      if (r && r.status === 'success') credited += Number(r.credited || 0);
    }
    res.json({ checked: orders.length, credited });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
};
