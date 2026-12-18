const mongoose = require('mongoose');

// kept in its own collection since versions keep growing over time
const contractVersionSchema = new mongoose.Schema(
  {
    contract: { type: mongoose.Schema.Types.ObjectId, ref: 'Contract', required: true },
    version: { type: Number, required: true },
    snapshot: {
      title: String,
      description: String,
      parties: [{ _id: false, name: String, email: String, role: String }],
      startDate: Date,
      endDate: Date,
      status: String,
    },
    changedFields: [String],
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, maxlength: 300 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

contractVersionSchema.index({ contract: 1, version: -1 }, { unique: true });

contractVersionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('ContractVersion', contractVersionSchema);
