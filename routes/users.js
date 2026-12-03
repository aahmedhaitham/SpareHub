const router = require('express').Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const { authenticate, admin } = require('../middleware/authenticate');
const wrap = require('../middleware/async');
router.use(authenticate, admin);
router.get('/', wrap(async (req, res) => {
  res.json(await User.find({role: {$in: ['buyer','seller']}}).select('name email role storeName createdAt').sort({createdAt: -1}));
}));
router.delete('/:id', wrap(async (req, res) => {
  await mongoose.connection.transaction(async session => {
    const user = await User.findOneAndDelete({_id: req.params.id, role: {$in: ['buyer','seller']}}, {session});
    if (!user) throw Object.assign(new Error('Customer or seller not found; administrators cannot be removed.'), {status: 404});
    if (user.role === 'seller') await Product.updateMany({seller: user._id}, {active: false}, {session});
  });
  res.json({message: 'Account removed'});
}));
module.exports = router;
