const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  initials: { type: String, required: true },
  avatar_color: { type: String, default: '#0079BF' }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

// Virtual to expose id instead of _id for frontend compatibility
UserSchema.virtual('id').get(function() { return this._id.toHexString(); });
UserSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret._id; delete ret.__v; } });

module.exports = mongoose.model('User', UserSchema);
