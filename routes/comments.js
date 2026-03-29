const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const User = require('../models/User');

// Get comments for a card
router.get('/cards/:cardId/comments', async (req, res, next) => {
  try {
    const { cardId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(cardId)) return res.json([]);

    const commentsDocs = await Comment.find({ card_id: cardId })
      .sort('-created_at')
      .populate('user_id');

    const comments = commentsDocs.map(c => {
      const obj = c.toObject({ virtuals: true });
      if (obj.user_id) {
        obj.user_name = obj.user_id.name;
        obj.user_initials = obj.user_id.initials;
        obj.user_avatar_color = obj.user_id.avatar_color;
      }
      return obj;
    });

    res.json(comments);
  } catch (err) {
    next(err);
  }
});

// Add a comment
router.post('/cards/:cardId/comments', async (req, res, next) => {
  try {
    const { cardId } = req.params;
    const { text, user_id } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Comment text is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(cardId)) {
      return res.status(404).json({ error: 'Card not found' });
    }

    let userId = user_id;
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      const defaultUser = await User.findOne();
      if (!defaultUser) return res.status(400).json({ error: 'No default user found' });
      userId = defaultUser._id;
    }

    const commentDoc = await Comment.create({
      card_id: cardId,
      user_id: userId,
      text: text.trim()
    });

    const populated = await Comment.findById(commentDoc._id).populate('user_id');
    const comment = populated.toObject({ virtuals: true });
    
    if (comment.user_id) {
      comment.user_name = comment.user_id.name;
      comment.user_initials = comment.user_id.initials;
      comment.user_avatar_color = comment.user_id.avatar_color;
    }

    // Skipping activity log for Mongo migration as decided before

    res.status(201).json(comment);
  } catch (err) {
    next(err);
  }
});

// Update a comment
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { text } = req.body;

    const comment = await Comment.findByIdAndUpdate(
      id,
      { text, updated_at: Date.now() },
      { new: true, runValidators: true }
    );

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    res.json(comment.toObject({ virtuals: true }));
  } catch (err) {
    next(err);
  }
});

// Delete a comment
router.delete('/:id', async (req, res, next) => {
  try {
    await Comment.findByIdAndDelete(req.params.id);
    res.json({ message: 'Comment deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
