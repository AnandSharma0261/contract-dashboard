const { z, text } = require('./common');

const email = z.preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v), z.email('Invalid email'));

const signup = {
  body: z.object({
    name: text(80).pipe(z.string().min(2, 'Name is too short')),
    email,
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Password needs a letter')
      .regex(/\d/, 'Password needs a number'),
  }),
};

const login = {
  body: z.object({
    email,
    password: z.string().min(1, 'Password is required').max(72),
  }),
};

module.exports = { signup, login };
