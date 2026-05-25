const Stock = require('../models/Stock');

let intervalId = null;

const startStockSimulator = () => {
  if (intervalId) return;

  console.log('Stock Simulator service started.');

  intervalId = setInterval(async () => {
    try {
      const stocks = await Stock.find({});
      
      for (let stock of stocks) {
        const previousPrice = stock.price;
        
        // Random change factor between -1.5% and +1.7%
        // Slightly positive bias to simulate general market growth over time
        const percentChange = (Math.random() * 3.2 - 1.5) / 100;
        
        let newPrice = previousPrice * (1 + percentChange);
        
        // Ensure price doesn't go below $1.00
        if (newPrice < 1.0) {
          newPrice = 1.0 + Math.random() * 5;
        }

        newPrice = Math.round(newPrice * 100) / 100;

        // Manage history array (max 30 items)
        let updatedHistory = [...stock.history];
        if (updatedHistory.length === 0) {
          updatedHistory.push(newPrice);
        } else {
          updatedHistory.push(newPrice);
          if (updatedHistory.length > 30) {
            updatedHistory.shift();
          }
        }

        // Calculate total change percentage based on the start of the visible history
        const basePrice = updatedHistory[0] || newPrice;
        const totalChange = basePrice > 0 ? ((newPrice - basePrice) / basePrice) * 100 : 0;
        const roundedChange = Math.round(totalChange * 100) / 100;

        stock.price = newPrice;
        stock.change = roundedChange;
        stock.history = updatedHistory;

        await stock.save();
      }
    } catch (err) {
      console.error('Error simulating stock prices:', err);
    }
  }, 5000); // Runs every 5 seconds
};

const stopStockSimulator = () => {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('Stock Simulator service stopped.');
  }
};

module.exports = {
  startStockSimulator,
  stopStockSimulator
};
