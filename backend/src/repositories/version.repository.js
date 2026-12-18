const ContractVersion = require('../models/contractVersion.model');

async function create(data, session) {
  const [doc] = await ContractVersion.create([data], { session });
  return doc;
}

const listByContract = (contractId) =>
  ContractVersion.find({ contract: contractId })
    .sort({ version: -1 })
    .select('-snapshot.description')
    .populate('changedBy', 'name email');

const findOne = (contractId, version) =>
  ContractVersion.findOne({ contract: contractId, version }).populate('changedBy', 'name email');

module.exports = { create, listByContract, findOne };
