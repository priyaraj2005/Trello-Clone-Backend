const mongoose = require('mongoose');

const ChecklistItemSchema = new mongoose.Schema({
  title: { type: String, required: true },
  is_completed: { type: Boolean, default: false },
  position: { type: Number, required: true }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

ChecklistItemSchema.virtual('id').get(function() { return this._id.toHexString(); });
ChecklistItemSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

const ChecklistSchema = new mongoose.Schema({
  card_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Card', required: true },
  title: { type: String, required: true },
  position: { type: Number, required: true },
  items: [ChecklistItemSchema]
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

ChecklistSchema.virtual('id').get(function() { return this._id.toHexString(); });
ChecklistSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

module.exports = mongoose.model('Checklist', ChecklistSchema);
