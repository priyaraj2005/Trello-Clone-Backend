const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const List = require('../models/List');
const Board = require('../models/Board');

// Create a list
router.post('/boards/:boardId/lists', async (req, res, next) => {
  try {
    const { boardId } = req.params;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'List title is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(404).json({ error: 'Board not found' });
    }

    // Get max position
    const lastList = await List.findOne({ board_id: boardId }).sort('-position');
    const position = lastList && lastList.position !== undefined ? lastList.position + 1 : 0;

    const listDoc = await List.create({
      board_id: boardId,
      title: title.trim(),
      position
    });

    const list = listDoc.toObject({ virtuals: true });
    list.cards = [];

    // Skip activity logs for Mongo migration to keep it simple, frontend doesn't rely on it

    res.status(201).json(list);
  } catch (err) {
    next(err);
  }
});

// Update a list
router.put('/:id', async (req, res, next) => {
  try {
    const { title, archived } = req.body;
    const updateData = { updated_at: Date.now() };
    if (title !== undefined) updateData.title = title;
    if (archived !== undefined) updateData.archived = archived;

    const list = await List.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!list) return res.status(404).json({ error: 'List not found' });
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// Delete a list
router.delete('/:id', async (req, res, next) => {
  try {
    const list = await List.findByIdAndDelete(req.params.id);
    if (!list) return res.status(404).json({ error: 'List not found' });
    // Cleanup cards
    const Card = require('../models/Card');
    await Card.deleteMany({ list_id: req.params.id });

    res.json({ message: 'List deleted' });
  } catch (err) {
    next(err);
  }
});

// Reorder lists
router.put('/reorder/batch', async (req, res, next) => {
  // Using a bulkWrite to update them transactionally/concurrently
  try {
    const { lists } = req.body;

    const bulkOps = lists.map(list => ({
      updateOne: {
        filter: { _id: list.id },
        update: { $set: { position: list.position } }
      }
    }));

    if (bulkOps.length > 0) {
      await List.collection.bulkWrite(bulkOps);
    }

    res.json({ message: 'Lists reordered' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
