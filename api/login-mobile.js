const { admin, cors } = require('../lib/firebase');
const { normMobile, findByChild } = require('../lib/users');

const WEB_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyDDPz4dMLvGaiK9lA8vqODia6MvaCRWRpk';

// Login with mobile number + password. The email is never sent to the browser.
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' });
  const fail = () => res.status(401).json({ message: 'Invalid mobile number or password' });
  try {
    const mobile = normMobile(req.body && req.body.mobile);
    const password = String((req.body && req.body.password) || '');
    if (!mobile || !password) return fail();
    const user = await findByChild('mobile', mobile);
    if (!user || !user.email) return fail();
    const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + WEB_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: (process.env.PUBLIC_BASE_URL || 'https://playzo11.vercel.app') + '/' },
      body: JSON.stringify({ email: user.email, password, returnSecureToken: false }),
    });
    if (!r.ok) return fail();
    res.json({ token: await admin.auth().createCustomToken(user.uid) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Login failed. Try again.' });
  }
};
