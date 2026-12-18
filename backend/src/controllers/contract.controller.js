const service = require('../services/contract.service');
const exportService = require('../services/export.service');

exports.list = async (req, res) => {
  const data = await service.list(req.user, req.query);
  res.json({ success: true, data: data.items, pagination: data.pagination });
};

exports.stats = async (req, res) => res.json({ success: true, data: await service.stats(req.user) });

exports.create = async (req, res) => {
  const contract = await service.create(req.user, req.body);
  res.status(201).location(`/api/contracts/${contract.id}`).json({ success: true, data: contract });
};

exports.get = async (req, res) => res.json({ success: true, data: await service.getById(req.user, req.params.id) });

exports.update = async (req, res) =>
  res.json({ success: true, data: await service.update(req.user, req.params.id, req.body) });

exports.changeStatus = async (req, res) =>
  res.json({ success: true, data: await service.changeStatus(req.user, req.params.id, req.body) });

exports.remove = async (req, res) => {
  await service.remove(req.user, req.params.id);
  res.status(204).end();
};

exports.restore = async (req, res) => res.json({ success: true, data: await service.restore(req.user, req.params.id) });

exports.versions = async (req, res) =>
  res.json({ success: true, data: await service.listVersions(req.user, req.params.id) });

exports.version = async (req, res) =>
  res.json({ success: true, data: await service.getVersion(req.user, req.params.id, req.params.version) });

exports.compare = async (req, res) =>
  res.json({
    success: true,
    data: await service.compareVersions(req.user, req.params.id, req.query.from, req.query.to),
  });

exports.activity = async (req, res) => {
  const data = await service.activity(req.user, req.params.id, req.query);
  res.json({ success: true, data: data.items, pagination: data.pagination });
};

exports.exportCsv = async (req, res) => exportService.streamCsv(req.user, req.query, res);

exports.exportPdf = async (req, res) => exportService.streamPdf(req.user, req.params.id, res);
