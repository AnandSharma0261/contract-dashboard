const router = require('express').Router();
const c = require('../controllers/user.controller');
const validate = require('../middlewares/validate');
const schema = require('../validators/user.schema');
const { requireAuth, requireRole } = require('../middlewares/auth');
const wrap = require('../utils/asyncHandler');

router.use(requireAuth, requireRole('admin'));

router.get('/', validate(schema.list), wrap(c.list));
router.patch('/:id', validate(schema.updateUser), wrap(c.update));

module.exports = router;
