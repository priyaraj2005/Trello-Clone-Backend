const mongoose = require('mongoose');

const BoardSchema = new mongoose.Schema({
  title: { type: String, required: true },
  background: { type: String, default: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  closed: { type: Boolean, default: false },
  starred: { type: Boolean, default: false },
  members: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, enum: ['admin', 'normal'], default: 'normal' }
  }]
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

BoardSchema.virtual('id').get(function() { return this._id.toHexString(); });
BoardSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

module.exports = mongoose.model('Board', BoardSchema);
