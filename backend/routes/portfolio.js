const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const User = require('../models/User');
const Stock = require('../models/Stock');
const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');
const { getQuote } = require('../services/finnhubService');

// @route   GET api/portfolio
// @desc    Get user's portfolio holdings with real-time value and profit/loss
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const holdings = await Portfolio.find({ userId: req.user.id });
    
    // Fetch current prices of all held stocks to calculate real-time values
    const enrichedHoldings = [];
    let totalPortfolioValue = 0;
    let totalInvestedValue = 0;

    for (let holding of holdings) {
      const stock = await Stock.findOne({ symbol: holding.symbol });
      let currentPrice = stock ? stock.price : holding.averageBuyPrice;
      let changePercent = stock ? stock.change : 0;

      if (stock) {
        try {
          const quote = await getQuote(stock.symbol);
          currentPrice = quote.currentPrice;
          changePercent = quote.changePercent;
        } catch (err) {
          console.warn(`Finnhub price fallback for portfolio symbol ${stock.symbol}:`, err.message);
        }
      }
      
      const totalCost = holding.averageBuyPrice * holding.quantity;
      const currentValue = currentPrice * holding.quantity;
      const profitLoss = currentValue - totalCost;
      const profitLossPercent = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;

      totalPortfolioValue += currentValue;
      totalInvestedValue += totalCost;

      enrichedHoldings.push({
        _id: holding._id,
        symbol: holding.symbol,
        name: stock ? stock.name : holding.symbol,
        quantity: holding.quantity,
        averageBuyPrice: Math.round(holding.averageBuyPrice * 100) / 100,
        currentPrice: Math.round(currentPrice * 100) / 100,
        changePercent: Math.round(changePercent * 100) / 100,
        totalCost: Math.round(totalCost * 100) / 100,
        currentValue: Math.round(currentValue * 100) / 100,
        profitLoss: Math.round(profitLoss * 100) / 100,
        profitLossPercent: Math.round(profitLossPercent * 100) / 100
      });
    }

    const totalProfitLoss = totalPortfolioValue - totalInvestedValue;
    const totalProfitLossPercent = totalInvestedValue > 0 ? (totalProfitLoss / totalInvestedValue) * 100 : 0;

    res.json({
      holdings: enrichedHoldings,
      summary: {
        totalPortfolioValue: Math.round(totalPortfolioValue * 100) / 100,
        totalInvestedValue: Math.round(totalInvestedValue * 100) / 100,
        totalProfitLoss: Math.round(totalProfitLoss * 100) / 100,
        totalProfitLossPercent: Math.round(totalProfitLossPercent * 100) / 100
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error retrieving portfolio' });
  }
});

// @route   POST api/portfolio/buy
// @desc    Buy shares of a stock
// @access  Private
router.post('/buy', auth, async (req, res) => {
  const { symbol, quantity } = req.body;
  const numQuantity = Number(quantity);

  if (!symbol || !numQuantity || numQuantity <= 0) {
    return res.status(400).json({ message: 'Valid symbol and positive quantity are required' });
  }

  try {
    // 1. Get stock details & current price
    const stock = await Stock.findOne({ symbol: symbol.toUpperCase() });
    if (!stock) {
      return res.status(404).json({ message: `Stock ${symbol} not found` });
    }

    let currentPrice = stock.price;
    try {
      const quote = await getQuote(stock.symbol);
      currentPrice = quote.currentPrice;
    } catch (err) {
      console.warn(`Finnhub quote fallback for buy ${stock.symbol}:`, err.message);
    }

    const totalCost = currentPrice * numQuantity;

    // 2. Fetch User & check balance
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.balance < totalCost) {
      return res.status(400).json({ 
        message: `Insufficient balance. Required: $${totalCost.toFixed(2)}, Available: $${user.balance.toFixed(2)}` 
      });
    }

    // 3. Deduct balance
    user.balance = Math.round((user.balance - totalCost) * 100) / 100;
    await user.save();

    // 4. Update Portfolio Holdings
    let holding = await Portfolio.findOne({ userId: user._id, symbol: stock.symbol });

    if (holding) {
      // Calculate new average buy price
      const existingCost = holding.averageBuyPrice * holding.quantity;
      const newCost = totalCost;
      const newQuantity = holding.quantity + numQuantity;
      
      holding.averageBuyPrice = (existingCost + newCost) / newQuantity;
      holding.quantity = newQuantity;
      await holding.save();
    } else {
      // Create new holding
      holding = new Portfolio({
        userId: user._id,
        symbol: stock.symbol,
        quantity: numQuantity,
        averageBuyPrice: currentPrice
      });
      await holding.save();
    }

    // 5. Log Transaction
    const transaction = new Transaction({
      userId: user._id,
      symbol: stock.symbol,
      quantity: numQuantity,
      price: currentPrice,
      type: 'BUY'
    });
    await transaction.save();

    res.json({
      message: `Successfully purchased ${numQuantity} shares of ${stock.symbol}`,
      balance: user.balance,
      holding
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error processing buy order' });
  }
});

// @route   POST api/portfolio/sell
// @desc    Sell shares of a stock
// @access  Private
router.post('/sell', auth, async (req, res) => {
  const { symbol, quantity } = req.body;
  const numQuantity = Number(quantity);

  if (!symbol || !numQuantity || numQuantity <= 0) {
    return res.status(400).json({ message: 'Valid symbol and positive quantity are required' });
  }

  try {
    const uppercaseSymbol = symbol.toUpperCase();

    // 1. Check if user owns the stock and has enough shares
    const holding = await Portfolio.findOne({ userId: req.user.id, symbol: uppercaseSymbol });
    if (!holding || holding.quantity < numQuantity) {
      return res.status(400).json({ 
        message: `Insufficient shares. Owned: ${holding ? holding.quantity : 0}, Attempted to sell: ${numQuantity}` 
      });
    }

    // 2. Get current stock price
    const stock = await Stock.findOne({ symbol: uppercaseSymbol });
    if (!stock) {
      return res.status(404).json({ message: `Stock ${symbol} not found in database` });
    }

    let currentPrice = stock.price;
    try {
      const quote = await getQuote(stock.symbol);
      currentPrice = quote.currentPrice;
    } catch (err) {
      console.warn(`Finnhub quote fallback for sell ${stock.symbol}:`, err.message);
    }

    const saleRevenue = currentPrice * numQuantity;

    // 3. Update User Balance
    const user = await User.findById(req.user.id);
    user.balance = Math.round((user.balance + saleRevenue) * 100) / 100;
    await user.save();

    // 4. Update/Delete Holding
    if (holding.quantity === numQuantity) {
      await Portfolio.deleteOne({ _id: holding._id });
    } else {
      holding.quantity = holding.quantity - numQuantity;
      await holding.save();
    }

    // 5. Log Transaction
    const transaction = new Transaction({
      userId: user._id,
      symbol: stock.symbol,
      quantity: numQuantity,
      price: currentPrice,
      type: 'SELL'
    });
    await transaction.save();

    res.json({
      message: `Successfully sold ${numQuantity} shares of ${stock.symbol}`,
      balance: user.balance,
      holdingUpdated: holding.quantity === numQuantity ? null : holding
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error processing sell order' });
  }
});

// @route   GET api/portfolio/transactions
// @desc    Get user transaction history
// @access  Private
router.get('/transactions', auth, async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.user.id }).sort({ timestamp: -1 });
    res.json(transactions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching transaction history' });
  }
});

module.exports = router;
