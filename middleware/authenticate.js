const jwt = require('jsonwebtoken');
const User = require('../models/User');
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return res.status(401).json({ message: 'Please sign in' });
    const token = jwt.verify(header.slice(7), process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const user = await User.findById(token.id);
    if (!user || user.isSuspended) return res.status(401).json({ message: 'Account unavailable' });
    req.user = user;
    next();
  } catch (err) { return res.status(401).json({ message: 'Invalid or expired session' }); }
}
function admin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
  next();
}
function manageProducts(req, res, next) {
  if (!['admin', 'seller'].includes(req.user.role)) return res.status(403).json({ message: 'Seller or administrator access required' });
  next();
}
module.exports = { authenticate, admin, manageProducts };
