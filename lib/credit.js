const { admin, db } = require('./firebase');

const API_KEY = process.env.FAMGATEWAY_API_KEY;

// Ask FamGateway (server-to-server, with secret key) for the real status.
async function verifyWithGateway(orderId) {
  const r = await fetch(
    'https://famgateway.in/api/verify-order.php?order_id=' + encodeURIComponent(orderId),
    { headers: { 'X-Api-Key': API_KEY } }
  );
  const j = await r.json().catch(() => ({}));
  const d = j.data && typeof j.data === 'object' ? j.data : j;
  return { status: String(d.status || j.status || 'pending').toLowerCase(), amount: Number(d.amount), utr: d.utr || null };
}

// Adds money to the wallet ONLY when FamGateway says "success".
// Safe to call many times (polling + webhook): money is added only once.
async function creditIfPaid(orderId) {
  const orderRef = db.ref('paymentOrders/' + orderId);
  const snap = await orderRef.get();
  if (!snap.exists()) return { status: 'not_found' };
  const order = snap.val();
  if (order.status === 'success') return { status: 'success', credited: order.amount };

  const g = await verifyWithGateway(orderId);

  if (g.status === 'expired' && order.status === 'pending') {
    await orderRef.update({ status: 'expired' });
    return { status: 'expired' };
  }
  if (g.status !== 'success') return { status: g.status === 'expired' ? 'expired' : 'pending' };

  // Amount received must cover the requested amount
  if (!(g.amount >= Number(order.amount))) {
    await orderRef.update({ status: 'amount_mismatch', gatewayAmount: g.amount || 0, utr: g.utr });
    return { status: 'pending' };
  }

  // Step 1: claim the order (only one caller can win this)
  // Note: Firebase first runs this with o = null (no local cache). We must
  // return null (not abort) so it retries with the real data from the server.
  const claim = await orderRef.transaction(o => {
    if (o === null) return null;
    if (o.status === 'success' || o.status === 'crediting') return; // abort: already handled
    o.status = 'crediting';
    return o;
  });
  const claimed = claim.committed && claim.snapshot.exists() && claim.snapshot.val().status === 'crediting';
  if (!claimed) {
    const now = (await orderRef.get()).val() || {};
    return now.status === 'success' ? { status: 'success', credited: order.amount } : { status: 'pending' };
  }

  // Step 2: add to wallet
  try {
    await db.ref('users/' + order.uid + '/depositBalance')
      .transaction(b => Number(b || 0) + Number(order.amount));
    await db.ref('transactions/' + order.uid).push({
      type: 'deposit',
      amount: Number(order.amount),
      description: 'Wallet recharge (UPI)',
      orderId, utr: g.utr,
      timestamp: admin.database.ServerValue.TIMESTAMP,
    });
    await orderRef.update({ status: 'success', utr: g.utr, paidAt: admin.database.ServerValue.TIMESTAMP });
    return { status: 'success', credited: order.amount };
  } catch (e) {
    await orderRef.update({ status: 'pending' }); // let the next check retry
    throw e;
  }
}

module.exports = { creditIfPaid };
