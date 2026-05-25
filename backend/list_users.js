const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

(async () => {
  try {
    const mongoUri = process.env.MONGO_URI;
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    const users = await User.find({}).select('-password');
    console.log('Users:', users);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
