const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne({ username: 'admin' });
  if (!user) {
    console.error('Admin user not found');
    process.exit(1);
  }
  const token = jwt.sign({ id: user._id, username: user.username, email: user.email }, process.env.JWT_SECRET || 'supersecretkeyforstockspherejwttokengeneration123!', { expiresIn: '7d' });
  console.log('TOKEN:', token);
  process.exit(0);
})();
