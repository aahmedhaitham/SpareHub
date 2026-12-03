const router = require('express').Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { authenticate, admin } = require('../middleware/authenticate');
const wrap = require('../middleware/async');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
router.use(authenticate);
router.post('/', wrap(async (req, res) => {
  if (req.user.role !== 'buyer') throw fail('Use a customer account to place orders.', 403);
  const { items, shipping } = req.body;
  if (!Array.isArray(items) || !items.length || items.length > 50 || !shipping || ['name','phone','address'].some(k => typeof shipping[k] !== 'string' || !shipping[k].trim() || shipping[k].length > 250)) throw fail('Valid cart and delivery details are required');
  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item.product !== 'string' || !mongoose.isValidObjectId(item.product) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) throw fail('Invalid item quantity or ID');
    const productId = item.product.toLowerCase();
    const qty = (quantities.get(productId) || 0) + item.quantity;
    if (qty > 99) throw fail('Maximum 99 pieces per part');
    quantities.set(productId, qty);
  }
  let order;
  await mongoose.connection.transaction(async session => {
    const lines = [];
    for (const [id, quantity] of quantities) {
      const part = await Product.findOneAndUpdate({ _id: id, active: true, stock: { $gte: quantity } }, { $inc: { stock: -quantity } }, { session, new: true });
      if (!part) throw fail('A part is out of stock or unavailable', 409);
      lines.push({ product: id, quantity, name: part.name, priceAtOrder: part.price, seller: part.seller });
    }
    const totalPrice = Math.round(lines.reduce((sum, line) => sum + line.quantity * line.priceAtOrder, 0) * 100) / 100;
    [order] = await Order.create([{ buyer: req.user.id, items: lines, totalPrice, shipping: { name: shipping.name.trim(), phone: shipping.phone.trim(), address: shipping.address.trim() } }], { session });
  });
  res.status(201).json(order);
}));
router.get('/', wrap(async (req, res) => {
  const query = req.user.role === 'admin' ? {} : { buyer: req.user.id };
  res.json(await Order.find(query).populate('buyer', 'name email').sort({ createdAt: -1 }));
}));
router.get('/seller', wrap(async (req, res) => {
  if (req.user.role !== 'seller') throw fail('Seller access required', 403);
  const orders = await Order.find({'items.seller': req.user.id}).select('items status createdAt shipping.name buyer').populate('buyer', 'name').sort({createdAt: -1});
  res.json(orders.map(o => {
    const items = o.items.filter(i => String(i.seller) === req.user.id).map(i => ({name: i.name, quantity: i.quantity, priceAtOrder: i.priceAtOrder}));
    return {_id: o.id, createdAt: o.createdAt, status: o.status, customer: o.buyer?.name || o.shipping.name, items, totalPrice: Math.round(items.reduce((sum,i) => sum + i.priceAtOrder*i.quantity,0)*100)/100};
  }));
}));
router.get('/:id', wrap(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, ...(req.user.role === 'admin' ? {} : { buyer: req.user.id }) });
  if (!order) throw fail('Order not found', 404);
  res.json(order);
}));
const transitions = { pending: ['processing','cancelled'], processing: ['shipped','cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };
async function changeStatus(id, status, buyer) {
  let order;
  await mongoose.connection.transaction(async session => {
    order = await Order.findOne({ _id: id, ...(buyer ? {buyer, status: 'pending'} : {}) }).session(session);
    if (!order) throw fail('Order unavailable', 404);
    if (!transitions[order.status].includes(status)) throw fail('Invalid order status transition');
    if (status === 'cancelled') for (const line of order.items) await Product.updateOne({ _id: line.product }, { $inc: { stock: line.quantity } }, { session });
    order.status = status;
    await order.save({ session });
  });
  return order;
}
router.patch('/:id', admin, wrap(async (req, res) => res.json(await changeStatus(req.params.id, req.body.status))));
router.delete('/:id', wrap(async (req, res) => res.json(await changeStatus(req.params.id, 'cancelled', req.user.role === 'admin' ? null : req.user.id))));
module.exports = router;
