const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Label = require('../models/Label');

// Get all labels for a board
router.get('/boards/:boardId/labels', async (req, res, next) => {
  try {
    const { boardId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(404).json({ error: 'Board not found' });
    }
    const labels = await Label.find({ board_id: boardId });
    res.json(labels);
  } catch (err) {
    next(err);
  }
});

// Create a label
router.post('/boards/:boardId/labels', async (req, res, next) => {
  try {
    const { boardId } = req.params;
    const { name, color } = req.body;

    if (!mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const label = await Label.create({
      board_id: boardId,
      name: name || '',
      color
    });

    res.status(201).json(label);
  } catch (err) {
    next(err);
  }
});

// Update a label
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, color } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (color !== undefined) updateData.color = color;
    updateData.updated_at = Date.now();

    const label = await Label.findByIdAndUpdate(id, updateData, { new: true, runValidators: true });

    if (!label) {
      return res.status(404).json({ error: 'Label not found' });
    }

    res.json(label);
  } catch (err) {
    next(err);
  }
});

// Delete a label
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    await Label.findByIdAndDelete(id);
    
    // Specifically we also should strip this label from cards, 
    // but the frontend handles simple cascade omission well.
    const Card = require('../models/Card');
    await Card.updateMany({ labels: id }, { $pull: { labels: id } });

    res.json({ message: 'Label deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
