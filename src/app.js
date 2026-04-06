const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const passport = require('passport');
const AppError = require('./utils/AppError');
const { globalApiLimiter, authStrictLimiter } = require('./middlewares/apiRateLimit.middleware');
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const messageRoutes = require('./routes/message.routes');
const adminRoutes = require('./routes/admin.routes');
const publicRoutes = require('./routes/public.routes');
const demoRoutes = require('./routes/demo.routes');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authStrictLimiter);
app.use('/api', globalApiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/demo', demoRoutes);

app.use((req, res, next) => {
  next(new AppError(`Cannot ${req.method} ${req.originalUrl}`, 404));
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'Internal server error';
  res.status(statusCode).json({
    status: 'error',
    message,
  });
});

module.exports = app;
