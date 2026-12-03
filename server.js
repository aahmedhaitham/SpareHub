require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const path = require('node:path');
const app = express();
app.disable('x-powered-by');
app.use('/api/products', express.json({ limit: '2mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/users', require('./routes/users'));
app.get('/api/health', (req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found' }));
app.use((err, req, res, next) => {
  const bad = ['ValidationError', 'CastError'].includes(err.name) || err.code === 11000;
  const status = err.status || (bad ? 400 : 500);
  if (status >= 500) console.error(err.message);
  res.status(status).json({ message: status >= 500 ? 'Server error. Please try again.' : err.code === 11000 ? 'This record already exists' : err.message });
});
async function start() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-')) throw new Error('Set MONGO_URI and a random JWT_SECRET of 32+ characters in .env');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  app.listen(process.env.PORT || 5000, () => console.log('SpareHub is running: http://localhost:' + (process.env.PORT || 5000)));
}
if (require.main === module) start().catch(err => { console.error(err.message); process.exit(1); });
module.exports = app;
