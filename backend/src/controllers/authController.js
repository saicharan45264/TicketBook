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

const sendRegisterOtpSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Confirm password is required'),
});

const verifyRegisterOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  otp: z.string().trim().length(6, 'OTP must be 6 digits'),
});

const forgotPasswordOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  otp: z.string().trim().length(6, 'OTP must be 6 digits'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
  confirmPassword: z.string().min(6, 'Confirm password is required'),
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

async function sendRegisterOtp(req, res, next) {
  try {
    const data = sendRegisterOtpSchema.parse(req.body);
    const result = await authService.sendRegisterOtp(data);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function verifyRegisterOtp(req, res, next) {
  try {
    const data = verifyRegisterOtpSchema.parse(req.body);
    const result = await authService.verifyRegisterOtp(data);
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

async function sendForgotPasswordOtp(req, res, next) {
  try {
    const data = forgotPasswordOtpSchema.parse(req.body);
    const result = await authService.sendForgotPasswordOtp(data);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function resetPasswordWithOtp(req, res, next) {
  try {
    const data = resetPasswordSchema.parse(req.body);
    const result = await authService.resetPasswordWithOtp(data);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  sendRegisterOtp,
  verifyRegisterOtp,
  sendForgotPasswordOtp,
  resetPasswordWithOtp,
};
