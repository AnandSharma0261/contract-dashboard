const router = require('express').Router();
const c = require('../controllers/contract.controller');
const validate = require('../middlewares/validate');
const schema = require('../validators/contract.schema');
const { requireAuth, requireRole } = require('../middlewares/auth');
const wrap = require('../utils/asyncHandler');

router.use(requireAuth);

router.get('/', validate(schema.listQuery), wrap(c.list));
router.post('/', validate(schema.create), wrap(c.create));
router.get('/stats', wrap(c.stats));
router.get('/export/csv', validate(schema.listQuery), wrap(c.exportCsv));

router.get('/:id', validate(schema.byId), wrap(c.get));
router.patch('/:id', validate(schema.update), wrap(c.update));
router.patch('/:id/status', validate(schema.statusChange), wrap(c.changeStatus));
router.delete('/:id', validate(schema.byId), wrap(c.remove));
router.post('/:id/restore', requireRole('admin'), validate(schema.byId), wrap(c.restore));

router.get('/:id/export/pdf', validate(schema.byId), wrap(c.exportPdf));
router.get('/:id/activity', validate(schema.activity), wrap(c.activity));
router.get('/:id/versions', validate(schema.byId), wrap(c.versions));
router.get('/:id/versions/compare', validate(schema.compare), wrap(c.compare));
router.get('/:id/versions/:version', validate(schema.versionParams), wrap(c.version));

module.exports = router;
