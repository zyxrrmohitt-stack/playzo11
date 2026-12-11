const { admin, db, cors, getUid } = require('../lib/firebase');

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' });
  try {
    const uid = await getUid(req);
    const amount = Number(req.body && req.body.amount);
    if (!Number.isFinite(amount) || amount < 10 || amount > 1000) {
      return res.status(400).json({ message: 'Amount must be between ₹10 and ₹1000' });
    }

    const r = await fetch('https://famgateway.in/api/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': process.env.FAMGATEWAY_API_KEY },
      body: JSON.stringify({
        amount,
        customer_name: uid,
        webhook_url: process.env.PUBLIC_BASE_URL + '/api/famgateway-webhook',
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (j.status !== 'success' || !j.data) {
      return res.status(502).json({ message: j.message || 'Payment gateway error' });
    }
    const d = j.data;

    await db.ref('paymentOrders/' + d.order_id).set({
      uid, amount, payableAmount: Number(d.payable_amount),
      status: 'pending',
      createdAt: admin.database.ServerValue.TIMESTAMP,
    });

    res.json({
      order_id: d.order_id,
      payable_amount: d.payable_amount,
      qr_url: d.qr_url,
      upi_intent: d.upi_intent,
      upi_id: d.upi_id,
    });
  } catch (e) {
    console.error(e);
    res.status(e.message === 'Not logged in' ? 401 : 500).json({ message: e.message });
  }
};
