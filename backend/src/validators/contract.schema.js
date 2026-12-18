const { z, objectId, text, page, limit } = require('./common');
const { STATUSES, CREATE_STATUSES } = require('../utils/statusFlow');

const party = z.object({
  name: text(120).pipe(z.string().min(1, 'Party name is required')),
  email: z
    .preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v), z.union([z.email(), z.literal('')]))
    .optional(),
  role: text(60).optional(),
});

const date = z.coerce.date({ error: 'Invalid date' });
const optionalDate = z.preprocess((v) => (v === '' ? null : v), date.nullable().optional());

const datesInOrder = (d) => !d.startDate || !d.endDate || d.endDate >= d.startDate;
const dateOrderMsg = { message: 'End date must be on or after start date', path: ['endDate'] };

const contractFields = {
  title: text(200).pipe(z.string().min(3, 'Title must be at least 3 characters')),
  description: text(10000).optional(),
  parties: z.array(party).min(1, 'Add at least one party').max(20, 'Too many parties'),
  startDate: optionalDate,
  endDate: optionalDate,
};

const idParams = z.object({ id: objectId });

const create = {
  body: z
    .object({
      ...contractFields,
      status: z.enum(CREATE_STATUSES).default('Draft'),
    })
    .refine(datesInOrder, dateOrderMsg),
};

const update = {
  params: idParams,
  body: z
    .object({
      title: contractFields.title.optional(),
      description: contractFields.description,
      parties: contractFields.parties.optional(),
      startDate: optionalDate,
      endDate: optionalDate,
      status: z.enum(STATUSES).optional(),
      // version the client last saw, needed to catch clashes
      version: z.coerce.number().int().min(1),
      note: text(300).optional(),
    })
    .refine(datesInOrder, dateOrderMsg),
};

const statusChange = {
  params: idParams,
  body: z.object({
    status: z.enum(STATUSES),
    version: z.coerce.number().int().min(1),
    note: text(300).optional(),
  }),
};

const csv = (allowed) =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined))
    .pipe(z.array(z.enum(allowed)).optional());

const listQuery = {
  query: z
    .object({
      page,
      limit,
      search: text(100).optional(),
      status: csv(STATUSES),
      dateField: z.enum(['startDate', 'endDate', 'createdAt']).default('startDate'),
      from: optionalDate,
      to: optionalDate,
      sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'endDate']).default('createdAt'),
      order: z.enum(['asc', 'desc']).default('desc'),
      deleted: z.enum(['exclude', 'only']).default('exclude'),
      mine: z.enum(['true', 'false']).optional(),
    })
    .refine((q) => !q.from || !q.to || q.to >= q.from, { message: '"to" must be after "from"', path: ['to'] }),
};

const byId = { params: idParams };

const versionParams = {
  params: z.object({ id: objectId, version: z.coerce.number().int().min(1) }),
};

const compare = {
  params: idParams,
  query: z.object({
    from: z.coerce.number().int().min(1),
    to: z.coerce.number().int().min(1),
  }),
};

const activity = { params: idParams, query: z.object({ page, limit }) };

module.exports = { create, update, statusChange, listQuery, byId, versionParams, compare, activity };
