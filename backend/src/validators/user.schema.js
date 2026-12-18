const { z, objectId, text, page, limit } = require('./common');

const list = { query: z.object({ page, limit, search: text(100).optional() }) };

const updateUser = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      role: z.enum(['admin', 'user']).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((b) => b.role !== undefined || b.isActive !== undefined, 'Nothing to update'),
};

module.exports = { list, updateUser };
