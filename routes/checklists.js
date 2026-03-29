const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Checklist = require('../models/Checklist');

// Create a checklist
router.post('/cards/:cardId/checklists', async (req, res, next) => {
  try {
    const { cardId } = req.params;
    const { title } = req.body;

    if (!mongoose.Types.ObjectId.isValid(cardId)) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const lastChecklist = await Checklist.findOne({ card_id: cardId }).sort('-position');
    const position = lastChecklist && lastChecklist.position !== undefined ? lastChecklist.position + 1 : 0;

    const checklistDoc = await Checklist.create({
      card_id: cardId,
      title: title || 'Checklist',
      position
    });

    const checklist = checklistDoc.toObject({ virtuals: true });
    checklist.items = [];

    res.status(201).json(checklist);
  } catch (err) {
    next(err);
  }
});

// Delete a checklist
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    await Checklist.findByIdAndDelete(id);
    res.json({ message: 'Checklist deleted' });
  } catch (err) {
    next(err);
  }
});

// Add item to checklist
router.post('/:id/items', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Item title is required' });
    }

    const checklist = await Checklist.findById(id);
    if (!checklist) {
      return res.status(404).json({ error: 'Checklist not found' });
    }

    const maxPosition = checklist.items.length > 0 
      ? Math.max(...checklist.items.map(i => i.position || 0)) 
      : -1;
      
    const newItem = {
      title: title.trim(),
      position: maxPosition + 1,
      is_completed: false
    };

    checklist.items.push(newItem);
    await checklist.save();

    // The newly pushed item gets an _id which we need to fetch
    const createdItem = checklist.items[checklist.items.length - 1].toObject({ virtuals: true });

    res.status(201).json(createdItem);
  } catch (err) {
    next(err);
  }
});

// Update checklist item (toggle, rename)
router.put('/items/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, is_completed } = req.body;

    // We search across all checklists to find the subdocument
    const checklist = await Checklist.findOne({ 'items._id': id });
    if (!checklist) {
      return res.status(404).json({ error: 'Item not found' });
    }

    const item = checklist.items.id(id);
    if (title !== undefined) item.title = title;
    if (is_completed !== undefined) item.is_completed = is_completed;

    await checklist.save();

    res.json(item.toObject({ virtuals: true }));
  } catch (err) {
    next(err);
  }
});

// Delete checklist item
router.delete('/items/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const checklist = await Checklist.findOne({ 'items._id': id });
    
    if (checklist) {
      checklist.items.pull(id);
      await checklist.save();
    }
    
    res.json({ message: 'Item deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
