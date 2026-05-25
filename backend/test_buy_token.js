const axios = require('axios');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

const BASE = 'http://localhost:3000/api';

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const user = await User.findOne({ username: 'admin' });
    if (!user) throw new Error('admin not found');

    const token = jwt.sign({ id: user._id, username: user.username, email: user.email }, process.env.JWT_SECRET || 'supersecretkeyforstockspherejwttokengeneration123!', { expiresIn: '7d' });
    const headers = { Authorization: `Bearer ${token}` };

    console.log('Portfolio before:');
    const before = await axios.get(`${BASE}/portfolio`, { headers });
    console.log('holdings:', before.data.holdings.length);

    const t0 = Date.now();
    const buyRes = await axios.post(`${BASE}/portfolio/buy`, { symbol: 'AAPL', quantity: 1 }, { headers, timeout: 20000 });
    const t1 = Date.now();
    console.log('Buy response status:', buyRes.status);
    console.log('Latency ms:', t1 - t0);
    console.log('Buy body:', buyRes.data);

    const after = await axios.get(`${BASE}/portfolio`, { headers });
    console.log('Portfolio after holdings:', after.data.holdings.length);

    const tx = await axios.get(`${BASE}/portfolio/transactions`, { headers });
    console.log('Transactions count:', tx.data.length);
    if (tx.data.length > 0) console.log('Most recent tx:', tx.data[0]);

    process.exit(0);
  } catch (err) {
    if (err.response) console.error('HTTP error', err.response.status, err.response.data);
    else console.error('Error', err.message);
    process.exit(1);
  }
})();
