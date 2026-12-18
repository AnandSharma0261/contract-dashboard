const router = require('express').Router();
const c = require('../controllers/auth.controller');
const validate = require('../middlewares/validate');
const schema = require('../validators/auth.schema');
const { requireAuth } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimit');
const wrap = require('../utils/asyncHandler');

router.post('/signup', authLimiter, validate(schema.signup), wrap(c.signup));
router.post('/login', authLimiter, validate(schema.login), wrap(c.login));
router.post('/logout', wrap(c.logout));
router.get('/me', requireAuth, wrap(c.me));

module.exports = router;
