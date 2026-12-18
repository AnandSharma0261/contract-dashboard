process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
const mongoose = require('mongoose');
const request = require('supertest');
const { connectDB } = require('../src/config/db');
const createApp = require('../src/app');
const { User } = require('../src/models/user.model');
const { invalidateContracts } = require('../src/services/cache.service');

const TEST_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/contracts_test';

const app = createApp();

async function setup() {
  await connectDB(TEST_URI);
}

async function reset() {
  const cols = await mongoose.connection.db.collections();
  await Promise.all(cols.map((c) => c.deleteMany({})));
  await invalidateContracts();
}

async function teardown() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

async function makeUser({ role = 'user', email, name = 'Test User', password = 'Passw0rd!' } = {}) {
  const user = await User.create({ name, email, password, role });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { user, token: res.body.data.token };
}

const api = (token) => {
  const auth = (r) => r.set('Authorization', `Bearer ${token}`);
  return {
    get: (url) => auth(request(app).get(url)),
    post: (url, body) => auth(request(app).post(url)).send(body),
    patch: (url, body) => auth(request(app).patch(url)).send(body),
    del: (url) => auth(request(app).delete(url)),
  };
};

const sampleContract = (over = {}) => ({
  title: 'Website Redesign Agreement',
  description: 'Redesign of the marketing site',
  parties: [
    { name: 'Acme Corp', email: 'legal@acme.com', role: 'Client' },
    { name: 'Pixel Studio', email: 'hi@pixel.io', role: 'Vendor' },
  ],
  startDate: '2026-01-01',
  endDate: '2027-01-01',
  ...over,
});

module.exports = { app, setup, reset, teardown, makeUser, api, sampleContract };
