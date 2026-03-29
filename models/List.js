const mongoose = require('mongoose');

const ListSchema = new mongoose.Schema({
  board_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', required: true },
  title: { type: String, required: true },
  position: { type: Number, required: true },
  archived: { type: Boolean, default: false }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

ListSchema.virtual('id').get(function() { return this._id.toHexString(); });
ListSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

module.exports = mongoose.model('List', ListSchema);
