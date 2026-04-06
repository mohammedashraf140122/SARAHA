const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !String(uri).trim()) {
    throw new Error(
      'MONGODB_URI is not set. Copy .env.example to .env and set MONGODB_URI (e.g. mongodb://127.0.0.1:27017/SARAHA).'
    );
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
}

module.exports = { connectDB };
