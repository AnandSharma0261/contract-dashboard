const mongoose = require('mongoose');
const { STATUSES, STATUS } = require('../utils/statusFlow');

// parties are embedded: few per contract and always shown with it
const partySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 160 },
    role: { type: String, trim: true, maxlength: 60 },
  },
  { _id: false }
);

const contractSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 10000, default: '' },
    parties: { type: [partySchema], default: [] },
    startDate: { type: Date },
    endDate: { type: Date },
    status: { type: String, enum: STATUSES, default: STATUS.DRAFT },

    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // bumped on every update, used to catch two people editing at once
    version: { type: Number, default: 1 },

    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, versionKey: false }
);

// list page: filter by status / owner and sort by date
contractSchema.index({ isDeleted: 1, status: 1, createdAt: -1 });
contractSchema.index({ isDeleted: 1, updatedAt: -1 });
contractSchema.index({ owner: 1, isDeleted: 1, createdAt: -1 });
// date range filter + expiry job
contractSchema.index({ isDeleted: 1, startDate: 1, endDate: 1 });
// search by title / party name
contractSchema.index({ title: 1 });
contractSchema.index({ 'parties.name': 1 });
// so a user can see contracts where they are a party
contractSchema.index({ 'parties.email': 1 });

contractSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Contract', contractSchema);
