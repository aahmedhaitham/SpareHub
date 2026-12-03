const router = require('express').Router();
const Product = require('../models/Product');
const wrap = require('../middleware/async');
const { authenticate, admin } = require('../middleware/authenticate');
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fields = ['name','description','category','price','carMake','carModel','carYear','stock','image'];
const allowed = body => Object.fromEntries(fields.filter(k => Object.hasOwn(body, k)).map(k => [k, body[k]]));
router.get('/', wrap(async (req, res) => {
  const filter = { active: true };
  for (const key of ['category','carMake','carModel']) if (typeof req.query[key] === 'string' && req.query[key]) filter[key] = req.query[key];
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const re = new RegExp(escaped(req.query.q.trim().slice(0,100)), 'i');
    filter.$or = ['name','description','carMake','carModel','category'].map(k => ({ [k]: re }));
  }
  const sorts = { newest: { createdAt: -1 }, low: { price: 1 }, high: { price: -1 }, name: { name: 1 } };
  const sort = typeof req.query.sort === 'string' && Object.hasOwn(sorts, req.query.sort) ? sorts[req.query.sort] : sorts.newest;
  res.json(await Product.find(filter).sort(sort).limit(500));
}));
router.get('/filters', wrap(async (req, res) => {
  const products = await Product.find({ active: true }).select('category carMake carModel -_id');
  res.json(products);
}));
router.get('/admin', authenticate, admin, wrap(async (req, res) => res.json(await Product.find().sort({ createdAt: -1 }))));
router.get('/:id', wrap(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, active: true });
  if (!product) return res.status(404).json({ message: 'Part not found' });
  res.json(product);
}));
router.post('/', authenticate, admin, wrap(async (req, res) => res.status(201).json(await Product.create(allowed(req.body)))));
router.patch('/:id', authenticate, admin, wrap(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, allowed(req.body), { new: true, runValidators: true });
  if (!p) return res.status(404).json({ message: 'Part not found' });
  res.json(p);
}));
router.delete('/:id', authenticate, admin, wrap(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!p) return res.status(404).json({ message: 'Part not found' });
  res.json({ message: 'Part removed from catalog' });
}));
module.exports = router;
