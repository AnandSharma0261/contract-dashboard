const { z } = require('zod');
const mongoose = require('mongoose');
const { cleanText } = require('../utils/text');

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');

// trimmed plain text, html removed
const text = (max) => z.preprocess(cleanText, z.string().max(max));

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(10);

module.exports = { z, objectId, text, page, limit };
