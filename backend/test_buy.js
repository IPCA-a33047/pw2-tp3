const axios = require('axios');

const BASE = 'http://localhost:3000/api';

(async () => {
  try {
    console.log('Logging in as admin...');
    const loginRes = await axios.post(`${BASE}/auth/login`, { email: 'admin@example.com', password: 'admin123' }, { timeout: 10000 });
    const token = loginRes.data.token;
    console.log('Token length:', token.length);

    const headers = { Authorization: `Bearer ${token}` };

    console.log('\nFetching portfolio before buy...');
    const before = await axios.get(`${BASE}/portfolio`, { headers, timeout: 10000 });
    console.log('Holdings before:', before.data.holdings.length);

    console.log('\nPlacing buy order for AAPL x1...');
    const t0 = Date.now();
    const buyRes = await axios.post(`${BASE}/portfolio/buy`, { symbol: 'AAPL', quantity: 1 }, { headers, timeout: 20000 });
    const t1 = Date.now();
    console.log('Buy response:', buyRes.data);
    console.log('Buy latency (ms):', t1 - t0);

    console.log('\nFetching portfolio after buy...');
    const after = await axios.get(`${BASE}/portfolio`, { headers, timeout: 10000 });
    console.log('Holdings after:', after.data.holdings.length);

    console.log('\nFetching transactions...');
    const tx = await axios.get(`${BASE}/portfolio/transactions`, { headers, timeout: 10000 });
    console.log('Transactions count:', tx.data.length);
    if (tx.data.length > 0) console.log('Most recent tx:', tx.data[0]);

  } catch (err) {
    if (err.response) {
      console.error('HTTP error', err.response.status, err.response.data);
    } else {
      console.error('Error', err.message);
    }
    process.exit(1);
  }
})();
