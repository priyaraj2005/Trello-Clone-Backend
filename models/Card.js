const mongoose = require('mongoose');

const CardSchema = new mongoose.Schema({
  list_id: { type: mongoose.Schema.Types.ObjectId, ref: 'List', required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  position: { type: Number, required: true },
  due_date: { type: Date, default: null },
  due_complete: { type: Boolean, default: false },
  is_archived: { type: Boolean, default: false },
  labels: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Label' }],
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

CardSchema.virtual('id').get(function() { return this._id.toHexString(); });
CardSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

module.exports = mongoose.model('Card', CardSchema);
