const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const wrap = require('../middleware/async');
const { authenticate } = require('../middleware/authenticate');
const userInfo = u => ({ id: u.id, name: u.name, email: u.email, role: u.role });
const session = u => ({ user: userInfo(u), token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '8h' }) });
router.post('/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (typeof name !== 'string' || !name.trim() || name.length > 80 || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).json({ message: 'Enter a valid name, email and password (8–72 bytes)' });
  const user = await User.create({ name, email: email.trim().toLowerCase(), password: await bcrypt.hash(password, 12), role: 'buyer' });
  res.status(201).json(session(user));
}));
router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string' || Buffer.byteLength(password) > 72) return res.status(400).json({ message: 'Enter email and password' });
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || user.isSuspended || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Incorrect email or password' });
  res.json(session(user));
}));
router.get('/me', authenticate, (req, res) => res.json({ user: userInfo(req.user) }));
module.exports = router;
