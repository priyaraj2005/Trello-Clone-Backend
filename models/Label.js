const mongoose = require('mongoose');

const LabelSchema = new mongoose.Schema({
  board_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true },
  name: { type: String, default: '' },
  color: { type: String, required: true }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

LabelSchema.virtual('id').get(function() { return this._id.toHexString(); });
LabelSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

module.exports = mongoose.model('Label', LabelSchema);
