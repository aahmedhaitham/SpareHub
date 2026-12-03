const router = require('express').Router();
const Product = require('../models/Product');
const User = require('../models/User');
const mongoose = require('mongoose');
const wrap = require('../middleware/async');
const { authenticate, admin, manageProducts } = require('../middleware/authenticate');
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
  res.json(await Product.find(filter).populate('seller', 'name storeName').sort(sort).limit(500));
}));
router.get('/filters', wrap(async (req, res) => {
  const products = await Product.find({ active: true }).select('category carMake carModel -_id');
  res.json(products);
}));
router.get('/admin', authenticate, admin, wrap(async (req, res) => res.json(await Product.find().populate('seller', 'name storeName').sort({ createdAt: -1 }))));
router.get('/mine', authenticate, manageProducts, wrap(async (req, res) => {
  res.json(await Product.find({seller: req.user.id}).sort({ createdAt: -1 }));
}));
router.get('/:id/image', wrap(async (req, res) => {
  const p = await Product.findOne({_id: req.params.id, active: true, hasImage: true}).select('+imageData +imageType');
  if (!p?.imageData || !p.imageType) return res.status(404).json({message: 'Image not found'});
  res.set('X-Content-Type-Options', 'nosniff').type(p.imageType).send(p.imageData);
}));
router.get('/:id', wrap(async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, active: true }).populate('seller', 'name storeName');
  if (!product) return res.status(404).json({ message: 'Part not found' });
  res.json(product);
}));
// Images are stored in MongoDB, not on the seller's computer.
function productInput(body) {
  const data = allowed(body);
  if (Object.hasOwn(body, 'uploadImage')) {
    const upload = body.uploadImage;
    const match = typeof upload === 'string' && /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(upload);
    const invalid = () => Object.assign(new Error('Upload a valid JPG, PNG or WebP image up to 1 MB.'), {status: 400});
    if (!match || match[2].length > 1398104) throw invalid();
    const bytes = Buffer.from(match[2], 'base64');
    if (!bytes.length || bytes.length > 1048576) throw invalid();
    const type = match[1];
    const valid = type === 'image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
      type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 :
      bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP';
    if (!valid) throw invalid();
    Object.assign(data, {hasImage: true, imageData: bytes, imageType: type, image: null});
  }
  return data;
}
const owned = req => ({_id: req.params.id, ...(req.user.role === 'seller' ? {seller: req.user.id, active: true} : {})});
const publicFields = p => { const result = p.toObject(); delete result.imageData; delete result.imageType; return result; };
router.post('/', authenticate, manageProducts, wrap(async (req, res) => {
  const data = productInput(req.body);
  let product;
  if (req.user.role === 'seller') {
    data.seller = req.user.id;
    // Serialize new listings with account removal to avoid orphan listings.
    await mongoose.connection.transaction(async session => {
      const result = await User.updateOne({_id: req.user.id, role: 'seller', isSuspended: {$ne: true}}, {$currentDate: {updatedAt: true}}, {session, timestamps: false});
      if (!result.matchedCount) throw Object.assign(new Error('Seller account unavailable'), {status: 403});
      [product] = await Product.create([data], {session});
    });
  } else product = await Product.create(data);
  res.status(201).json(publicFields(product));
}));
router.patch('/:id', authenticate, manageProducts, wrap(async (req, res) => {
  const p = await Product.findOneAndUpdate(owned(req), productInput(req.body), {new: true, runValidators: true});
  if (!p) return res.status(404).json({message: 'Part not found or not yours'});
  res.json(publicFields(p));
}));
router.delete('/:id', authenticate, manageProducts, wrap(async (req, res) => {
  const p = await Product.findOneAndUpdate(owned(req), {active: false}, {new: true});
  if (!p) return res.status(404).json({message: 'Part not found or not yours'});
  res.json({message: 'Part removed from catalog'});
}));
module.exports = router;
