const router = require('express').Router();
const mongoose = require('mongoose');
const { cacheKind } = require('../config/cache');

router.get('/health', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    data: { db: dbUp ? 'up' : 'down', cache: cacheKind(), uptime: Math.round(process.uptime()) },
  });
});

router.use('/auth', require('./auth.routes'));
router.use('/contracts', require('./contract.routes'));
router.use('/users', require('./user.routes'));

module.exports = router;
