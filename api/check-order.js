const { db, cors, getUid } = require('../lib/firebase');
const { creditIfPaid } = require('../lib/credit');

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' });
  try {
    const uid = await getUid(req);
    const orderId = String((req.body && req.body.order_id) || '');
    const snap = await db.ref('paymentOrders/' + orderId).get();
    if (!snap.exists() || snap.val().uid !== uid) return res.status(404).json({ message: 'Order not found' });
    res.json(await creditIfPaid(orderId));
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: e.message });
  }
};
