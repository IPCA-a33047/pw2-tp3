const axios = require('axios');
const dotenv = require('dotenv');

dotenv.config();

const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY;
const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

if (!FINNHUB_API_KEY) {
  console.warn('FINNHUB_API_KEY not set. Finnhub integration will be disabled.');
}

const getQuote = async (symbol) => {
  if (!FINNHUB_API_KEY) {
    throw new Error('FINNHUB_API_KEY is required');
  }

  const response = await axios.get(`${FINNHUB_BASE_URL}/quote`, {
    params: {
      symbol,
      token: FINNHUB_API_KEY
    }
  });

  const data = response.data;
  if (!data || typeof data.c !== 'number') {
    throw new Error(`Failed to fetch quote for ${symbol}`);
  }

  return {
    currentPrice: Math.round(data.c * 100) / 100,
    open: data.o,
    high: data.h,
    low: data.l,
    previousClose: data.pc,
    changePercent: Math.round(data.dp * 100) / 100,
    timestamp: data.t
  };
};

const getHistoricalPrices = async (symbol, days = 30) => {
  if (!FINNHUB_API_KEY) {
    throw new Error('FINNHUB_API_KEY is required');
  }

  const to = Math.floor(Date.now() / 1000);
  const from = to - days * 24 * 60 * 60;

  const response = await axios.get(`${FINNHUB_BASE_URL}/stock/candle`, {
    params: {
      symbol,
      resolution: 'D',
      from,
      to,
      token: FINNHUB_API_KEY
    }
  });

  const data = response.data;
  if (!data || data.s !== 'ok' || !Array.isArray(data.c)) {
    throw new Error(`Failed to fetch historical prices for ${symbol}`);
  }

  return data.c.map((price) => Math.round(price * 100) / 100);
};

module.exports = {
  getQuote,
  getHistoricalPrices
};
