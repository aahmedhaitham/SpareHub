const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ['Engine', 'Brakes', 'Suspension', 'Electrical', 'Body', 'Other'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: 0,
    },
    carMake: {
      type: String,
      required: [true, 'Car make is required'],
    },
    carModel: {
      type: String,
      required: [true, 'Car model is required'],
    },
    carYear: {
      type: Number,
      required: [true, 'Car year is required'], min: 1980, max: 2100, validate: Number.isInteger,
    },
    stock: {
      type: Number,
      default: 0,
      min: 0, validate: Number.isInteger,
    },
    active: { type: Boolean, default: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    hasImage: { type: Boolean, default: false },
    imageData: { type: Buffer, select: false },
    imageType: { type: String, enum: ['image/png','image/jpeg','image/webp'], select: false },
    image: {
      type: String,
      default: null, validate: { validator: v => !v || /^\/images\/[a-zA-Z0-9._-]+$/.test(v), message: 'Choose a local product image' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
