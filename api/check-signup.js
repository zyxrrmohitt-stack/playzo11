const { cors } = require('../lib/firebase');
const { normMobile, findByChild } = require('../lib/users');

// Before sign-up: is this mobile number / username already used?
module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ message: 'POST only' });
  try {
    const mobile = normMobile(req.body && req.body.mobile);
    const username = String((req.body && req.body.username) || '').trim().toLowerCase();
    res.json({
      mobileTaken: mobile ? !!(await findByChild('mobile', mobile)) : false,
      usernameTaken: username ? !!(await findByChild('usernameLower', username)) : false,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Could not check details: ' + (e && e.message ? e.message : 'unknown') });
  }
};
