process.env.NODE_ENV = "test";
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/codemate_test";
process.env.REDIS_URL =
  process.env.TEST_REDIS_URL || "redis://127.0.0.1:6379";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "codemate-test-jwt-secret-at-least-32-chars";
process.env.CORS_ORIGIN =
  process.env.CORS_ORIGIN || "http://localhost:5173";
