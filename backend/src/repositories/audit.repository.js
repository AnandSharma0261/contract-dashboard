const { AuditLog } = require('../models/auditLog.model');

async function create(data, session) {
  const [doc] = await AuditLog.create([data], { session });
  return doc;
}

async function listByContract(contractId, { page, limit }) {
  const filter = { contract: contractId };
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('actor', 'name email'),
    AuditLog.countDocuments(filter),
  ]);
  return { items, total };
}

module.exports = { create, listByContract };
