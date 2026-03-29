const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Board = require('../models/Board');
const List = require('../models/List');
const Card = require('../models/Card');
const Label = require('../models/Label');
const User = require('../models/User');
const Checklist = require('../models/Checklist');
const Comment = require('../models/Comment');

// Helper to reliably transform Mongoose documents into the JSON shape the frontend expects
const formatCard = async (cardDoc) => {
  const card = cardDoc.toObject({ virtuals: true });
  
  // Calculate checklist stats
  const checklists = await Checklist.find({ card_id: card.id });
  let totalItems = 0;
  let completedItems = 0;
  
  checklists.forEach(cl => {
    totalItems += cl.items.length;
    completedItems += cl.items.filter(item => item.is_completed).length;
  });
  
  card.checklist_total = totalItems;
  card.checklist_completed = completedItems;
  
  // Calculate comments
  card.comment_count = await Comment.countDocuments({ card_id: card.id });
  
  // Clean up populated fields to match frontend expectations
  card.labels = card.labels || [];
  card.members = card.members || [];
  
  return card;
};

// Get all boards
router.get('/', async (req, res, next) => {
  try {
    const boards = await Board.find({ closed: false }).sort('-created_at');
    res.json(boards);
  } catch (err) {
    next(err);
  }
});

// Create a board
router.post('/', async (req, res, next) => {
  try {
    const { title, background } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Board title is required' });
    }

    // Usually you'd get user_id from auth token; sticking to default user logic
    let defaultUser = await User.findOne();
    if (!defaultUser) {
      defaultUser = await User.create({
        name: 'Priyanshu Chaurasiya',
        email: 'priyanshu@example.com',
        initials: 'PC',
        avatar_color: '#0079BF'
      });
    }

    const board = await Board.create({
      title: title.trim(),
      background: background || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      members: [{ user: defaultUser._id, role: 'admin' }]
    });

    const defaultLabels = [
      { color: '#4BCE97', name: '' },
      { color: '#F5CD47', name: '' },
      { color: '#FEA362', name: '' },
      { color: '#F87462', name: '' },
      { color: '#E774BB', name: '' },
      { color: '#579DFF', name: '' },
    ];

    await Promise.all(defaultLabels.map(l => 
      Label.create({ board_id: board._id, color: l.color, name: l.name })
    ));

    res.status(201).json(board);
  } catch (err) {
    next(err);
  }
});

// Get a single board with lists and cards
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const boardDoc = await Board.findById(req.params.id)
      .populate('members.user');
      
    if (!boardDoc) return res.status(404).json({ error: 'Board not found' });
    
    const board = boardDoc.toObject({ virtuals: true });
    
    // Format members array
    board.members = board.members.map(m => {
      const user = m.user;
      user.role = m.role;
      user.id = user._id.toString();
      return user;
    });

    // Get lists with cards
    const listDocs = await List.find({ board_id: board.id, archived: false }).sort('position');
    const lists = [];

    for (const listDoc of listDocs) {
      const list = listDoc.toObject({ virtuals: true });
      
      const cardDocs = await Card.find({ list_id: list.id, is_archived: false })
        .sort('position')
        .populate('labels')
        .populate('members');
        
      const formattedCards = await Promise.all(cardDocs.map(formatCard));
      list.cards = formattedCards;
      
      lists.push(list);
    }

    board.lists = lists;

    // Get board labels
    board.labels = await Label.find({ board_id: board.id });

    res.json(board);
  } catch (err) {
    next(err);
  }
});

// Update a board
router.put('/:id', async (req, res, next) => {
  try {
    const { title, background, starred } = req.body;
    const updateData = {};
    
    if (title !== undefined) updateData.title = title;
    if (background !== undefined) updateData.background = background;
    if (starred !== undefined) updateData.starred = starred;
    
    const board = await Board.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { new: true, runValidators: true }
    );
    
    if (!board) return res.status(404).json({ error: 'Board not found' });
    res.json(board);
  } catch (err) {
    next(err);
  }
});

// Delete a board (soft close)
router.delete('/:id', async (req, res, next) => {
  try {
    const board = await Board.findByIdAndUpdate(req.params.id, { closed: true });
    if (!board) return res.status(404).json({ error: 'Board not found' });
    res.json({ message: 'Board deleted' });
  } catch (err) {
    next(err);
  }
});

// Search cards in a board
router.get('/:id/search', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { q } = req.query;

    if (!q) return res.json([]);
    if (!mongoose.Types.ObjectId.isValid(id)) return res.json([]);

    const lists = await List.find({ board_id: id }).select('_id title');
    const listIds = lists.map(l => l._id);
    const listMap = lists.reduce((acc, l) => ({ ...acc, [l._id.toString()]: l.title }), {});

    const cards = await Card.find({
      list_id: { $in: listIds },
      is_archived: false,
      title: { $regex: q, $options: 'i' }
    })
    .sort('position')
    .populate('labels')
    .populate('members');

    const formattedCards = [];
    for (const card of cards) {
      const formatted = await formatCard(card);
      formatted.list_title = listMap[card.list_id.toString()];
      formattedCards.push(formatted);
    }

    res.json(formattedCards);
  } catch (err) {
    next(err);
  }
});

// Filter cards in a board
router.get('/:id/filter', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { labels, members, noLabels, noMembers, noDates, overdue, dueDay, dueWeek, dueMonth } = req.query;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Board not found' });
    }

    const lists = await List.find({ board_id: id }).select('_id title');
    const listIds = lists.map(l => l._id);
    const listMap = lists.reduce((acc, l) => ({ ...acc, [l._id.toString()]: l.title }), {});

    const query = {
      list_id: { $in: listIds },
      is_archived: false
    };

    if (labels) {
      const labelIds = labels.split(',');
      query.labels = { $in: labelIds };
    }
    if (noLabels === 'true') {
      query.labels = { $size: 0 };
    }
    if (members) {
      const memberIds = members.split(',');
      query.members = { $in: memberIds };
    }
    if (noMembers === 'true') {
      query.members = { $size: 0 };
    }
    if (noDates === 'true') {
      query.due_date = null;
    }
    
    // Date filters
    const now = new Date();
    if (overdue === 'true') {
      query.due_date = { $lt: now };
      query.due_complete = false;
    } else if (dueDay === 'true') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      query.due_date = { $gte: now, $lte: tomorrow };
    } else if (dueWeek === 'true') {
      const week = new Date(now);
      week.setDate(week.getDate() + 7);
      query.due_date = { $gte: now, $lte: week };
    } else if (dueMonth === 'true') {
      const month = new Date(now);
      month.setDate(month.getDate() + 30);
      query.due_date = { $gte: now, $lte: month };
    }

    const cards = await Card.find(query)
      .sort('position')
      .populate('labels')
      .populate('members');

    const formattedCards = [];
    for (const card of cards) {
      const formatted = await formatCard(card);
      formatted.list_title = listMap[card.list_id.toString()];
      formattedCards.push(formatted);
    }

    res.json(formattedCards);
  } catch (err) {
    next(err);
  }
});

// Get archived items for a board
router.get('/:id/archived', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Board not found' });
    }

    // Archived lists
    const archivedListsDocs = await List.find({ board_id: id, archived: true });
    const lists = archivedListsDocs.map(l => l.toObject({ virtuals: true }));

    // Archived cards (could be in active lists OR archived lists)
    const allLists = await List.find({ board_id: id }).select('_id title');
    const listIds = allLists.map(l => l._id);
    const listMap = allLists.reduce((acc, l) => ({ ...acc, [l._id.toString()]: l.title }), {});

    const archivedCardsDocs = await Card.find({
      list_id: { $in: listIds },
      is_archived: true
    }).populate('labels').populate('members');

    const cards = [];
    for (const doc of archivedCardsDocs) {
      const card = await formatCard(doc);
      card.list_title = listMap[doc.list_id.toString()];
      cards.push(card);
    }

    res.json({ lists, cards });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
