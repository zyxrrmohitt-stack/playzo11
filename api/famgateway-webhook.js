const { creditIfPaid } = require('../lib/credit');

// FamGateway calls this when a payment is confirmed.
// We never trust the webhook body for money: creditIfPaid() re-checks the
// order directly with FamGateway using the secret key before adding balance,
// so a fake webhook cannot add money.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const orderId = req.body && req.body.order_id;
    if (orderId) await creditIfPaid(String(orderId));
    res.json({ status: 'received' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ status: 'error' }); // FamGateway will retry
  }
};
