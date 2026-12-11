// Runs before every test file (jest "setupFiles"). Fixed, fake values so tests never depend
// on a developer's .env. Integration tests replace the database with an in-memory server.
process.env.NODE_ENV = 'test';
process.env.PORT = '5099';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/marketpulse-test-unused';
process.env.JWT_SECRET = 'test-only-secret-that-is-longer-than-32-characters';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.DEMO_SITE_URL = 'http://localhost:3000';
process.env.TRACKING_SITE_KEY = 'test-site-key';
process.env.SEED_DEFAULT_PASSWORD = 'test-seed-password';
