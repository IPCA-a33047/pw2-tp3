const express = require('express');
const router = express.Router();
const Stock = require('../models/Stock');
const { getQuote, getHistoricalPrices } = require('../services/finnhubService');

// @route   GET api/stocks
// @desc    Get all stocks with current price and trend
// @access  Public (or Private, let's keep it public so anyone can view prices)
router.get('/', async (req, res) => {
  try {
    const stocks = await Stock.find({}).sort({ symbol: 1 });

    const enrichedStocks = await Promise.all(stocks.map(async (stock) => {
      try {
        const quote = await getQuote(stock.symbol);
        return {
          ...stock.toObject(),
          price: quote.currentPrice,
          change: quote.changePercent
        };
      } catch (err) {
        return stock;
      }
    }));

    res.json(enrichedStocks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching stocks' });
  }
});

// @route   GET api/stocks/:symbol
// @desc    Get detailed stock information, including full price history
// @access  Public
router.get('/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();

  try {
    const stock = await Stock.findOne({ symbol });
    if (!stock) {
      return res.status(404).json({ message: `Stock with symbol ${symbol} not found` });
    }

    let detailedStock = stock.toObject();

    try {
      const quote = await getQuote(symbol);
      const history = await getHistoricalPrices(symbol, 30);
      detailedStock = {
        ...detailedStock,
        price: quote.currentPrice,
        change: quote.changePercent,
        history: history.length ? history : detailedStock.history
      };
    } catch (err) {
      console.warn(`Finnhub fallback for ${symbol}:`, err.message);
    }

    res.json(detailedStock);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error fetching stock details' });
  }
});

module.exports = router;
