const service = require('../services/user.service');

exports.list = async (req, res) => {
  const data = await service.list(req.query);
  res.json({ success: true, data: data.items, pagination: data.pagination });
};

exports.update = async (req, res) =>
  res.json({ success: true, data: await service.update(req.user, req.params.id, req.body) });
