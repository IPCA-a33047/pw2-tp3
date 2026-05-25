const mongoose = require('mongoose');

const StockSchema = new mongoose.Schema({
  symbol: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  price: {
    type: Number,
    required: true
  },
  change: {
    type: Number,
    default: 0.0 // Percentage change
  },
  history: {
    type: [Number],
    default: [] // Array of past prices for charts
  },
  sector: {
    type: String,
    required: true,
    trim: true
  }
});

module.exports = mongoose.model('Stock', StockSchema);
