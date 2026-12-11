const { z } = require('zod');
const authService = require('../services/authService');

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .refine(
      (val) => val.toLowerCase() === 'admin' || z.string().email().safeParse(val).success,
      'Valid email is required'
    ),
  password: z.string().min(1, 'Password is required'),
});

async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    const result = await authService.register(data);
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);
    const result = await authService.login(data);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login };
