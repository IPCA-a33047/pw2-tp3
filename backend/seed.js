const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Stock = require('./models/Stock');
const Portfolio = require('./models/Portfolio');
const Transaction = require('./models/Transaction');

dotenv.config();

const initialStocks = [
  { symbol: 'AAPL', name: 'Apple Inc.', price: 189.50, sector: 'Technology' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', price: 421.90, sector: 'Technology' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 173.50, sector: 'Technology' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', price: 924.80, sector: 'Semiconductors' },
  { symbol: 'TSLA', name: 'Tesla Inc.', price: 179.20, sector: 'Automotive' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', price: 180.10, sector: 'E-commerce' },
  { symbol: 'META', name: 'Meta Platforms Inc.', price: 475.40, sector: 'Social Media' },
  { symbol: 'NFLX', name: 'Netflix Inc.', price: 610.50, sector: 'Entertainment' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', price: 166.30, sector: 'Semiconductors' },
  { symbol: 'COIN', name: 'Coinbase Global Inc.', price: 218.00, sector: 'Finance' },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', price: 195.40, sector: 'Finance' },
  { symbol: 'DIS', name: 'The Walt Disney Company', price: 112.90, sector: 'Entertainment' }
];

const seedDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/stock_portfolio';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB for seeding.');

    // Create collections and indexes if they do not already exist
    await Promise.all([
      User.init(),
      Stock.init(),
      Portfolio.init(),
      Transaction.init()
    ]);
    console.log('Collections initialized.');

    // Seed a default admin user
    const defaultUsername = 'admin';
    const defaultEmail = 'admin@example.com';
    const defaultPassword = 'admin123';

    const existingAdmin = await User.findOne({ username: defaultUsername });
    if (!existingAdmin) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(defaultPassword, salt);

      await User.create({
        username: defaultUsername,
        email: defaultEmail,
        password: hashedPassword,
        balance: 100000
      });
      console.log(`Created default admin user: ${defaultUsername}`);
    } else {
      console.log(`Default admin user already exists: ${defaultUsername}`);
    }

    // Clear existing stocks and insert initial list
    await Stock.deleteMany({});
    console.log('Cleared existing stocks.');

    for (let stockData of initialStocks) {
      const history = [];
      let tempPrice = stockData.price;
      for (let i = 0; i < 30; i++) {
        const devPercent = (Math.random() * 2 - 1) / 100; // -1% to +1%
        tempPrice = tempPrice * (1 + devPercent);
        history.push(Math.round(tempPrice * 100) / 100);
      }

      history[history.length - 1] = stockData.price;
      const basePrice = history[0];
      const change = basePrice > 0 ? ((stockData.price - basePrice) / basePrice) * 100 : 0;

      const newStock = new Stock({
        symbol: stockData.symbol,
        name: stockData.name,
        price: stockData.price,
        change: Math.round(change * 100) / 100,
        history: history,
        sector: stockData.sector
      });

      await newStock.save();
    }

    console.log('Stocks successfully seeded with historical data!');
    process.exit(0);

  } catch (err) {
    console.error('Error seeding database:', err);
    process.exit(1);
  }
};

seedDB();
