const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Card = require('../models/Card');
const List = require('../models/List');
const Label = require('../models/Label');
const User = require('../models/User');
const Checklist = require('../models/Checklist');
const Comment = require('../models/Comment');

// Create a card
router.post('/lists/:listId/cards', async (req, res, next) => {
  try {
    const { listId } = req.params;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Card title is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(listId)) {
      return res.status(404).json({ error: 'List not found' });
    }

    // Get max position
    const lastCard = await Card.findOne({ list_id: listId }).sort('-position');
    const position = lastCard && lastCard.position !== undefined ? lastCard.position + 1 : 0;

    const cardDoc = await Card.create({
      list_id: listId,
      title: title.trim(),
      position
    });

    const card = cardDoc.toObject({ virtuals: true });
    card.labels = [];
    card.members = [];
    card.checklist_total = 0;
    card.checklist_completed = 0;
    card.comment_count = 0;

    res.status(201).json(card);
  } catch (err) {
    next(err);
  }
});

// Get card details
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const cardDoc = await Card.findById(id)
      .populate('labels')
      .populate('members');

    if (!cardDoc) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const card = cardDoc.toObject({ virtuals: true });

    // Append list info natively
    const list = await List.findById(card.list_id);
    if (list) {
      card.list_title = list.title;
      card.board_id = list.board_id.toString();
    }

    // Get checklists
    const checklistsDocs = await Checklist.find({ card_id: id }).sort('position');
    card.checklists = checklistsDocs.map(doc => doc.toObject({ virtuals: true }));

    // Get comments with user populated
    const commentsDocs = await Comment.find({ card_id: id })
      .sort('-created_at')
      .populate('user_id', 'name initials avatar_color');
      
    card.comments = commentsDocs.map(c => {
      const obj = c.toObject({ virtuals: true });
      if (obj.user_id) {
        obj.user_name = obj.user_id.name;
        obj.user_initials = obj.user_id.initials;
        obj.user_avatar_color = obj.user_id.avatar_color;
      }
      return obj;
    });

    res.json(card);
  } catch (err) {
    next(err);
  }
});

// Update a card
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, due_date, due_complete, cover_color, list_id } = req.body;

    const updateData = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (due_date !== undefined) updateData.due_date = due_date;
    if (due_complete !== undefined) updateData.due_complete = due_complete;
    if (cover_color !== undefined) updateData.cover_color = cover_color;
    if (list_id !== undefined && mongoose.Types.ObjectId.isValid(list_id)) updateData.list_id = list_id;
    
    updateData.updated_at = Date.now();

    const card = await Card.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    res.json(card);
  } catch (err) {
    next(err);
  }
});

// Archive a card
router.put('/:id/archive', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { is_archived } = req.body;

    const card = await Card.findByIdAndUpdate(
      id, 
      { is_archived: is_archived !== undefined ? is_archived : true, updated_at: Date.now() }, 
      { new: true }
    );
    
    if (!card) return res.status(404).json({ error: 'Card not found' });
    res.json(card);
  } catch (err) {
    next(err);
  }
});

// Delete a card
router.delete('/:id', async (req, res, next) => {
  try {
    await Card.findByIdAndDelete(req.params.id);
    res.json({ message: 'Card deleted' });
  } catch (err) {
    next(err);
  }
});

// Move/reorder cards
router.put('/reorder/batch', async (req, res, next) => {
  try {
    const { cards } = req.body;

    const bulkOps = cards.map(c => ({
      updateOne: {
        filter: { _id: c.id },
        update: { $set: { list_id: c.list_id, position: c.position, updated_at: Date.now() } }
      }
    }));

    if (bulkOps.length > 0) {
      await Card.collection.bulkWrite(bulkOps);
    }

    res.json({ message: 'Cards reordered' });
  } catch (err) {
    next(err);
  }
});

// Add label to card
router.post('/:cardId/labels/:labelId', async (req, res, next) => {
  try {
    const { cardId, labelId } = req.params;
    await Card.findByIdAndUpdate(cardId, { $addToSet: { labels: labelId } });
    res.json({ message: 'Label added' });
  } catch (err) {
    next(err);
  }
});

// Remove label from card
router.delete('/:cardId/labels/:labelId', async (req, res, next) => {
  try {
    const { cardId, labelId } = req.params;
    await Card.findByIdAndUpdate(cardId, { $pull: { labels: labelId } });
    res.json({ message: 'Label removed' });
  } catch (err) {
    next(err);
  }
});

// Add member to card
router.post('/:cardId/members/:userId', async (req, res, next) => {
  try {
    const { cardId, userId } = req.params;
    await Card.findByIdAndUpdate(cardId, { $addToSet: { members: userId } });
    res.json({ message: 'Member added' });
  } catch (err) {
    next(err);
  }
});

// Remove member from card
router.delete('/:cardId/members/:userId', async (req, res, next) => {
  try {
    const { cardId, userId } = req.params;
    await Card.findByIdAndUpdate(cardId, { $pull: { members: userId } });
    res.json({ message: 'Member removed' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
