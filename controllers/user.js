
import { User } from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";

import sendMail, {
  sendForgotMail,
} from "../middlewares/sendMail.js";

import TryCatch from "../middlewares/TryCatch.js";

// ==========================================
// CONFIGURATION
// ==========================================

const OTP_EXPIRY = "5m";
const LOGIN_TOKEN_EXPIRY = "10d";
const RESET_TOKEN_EXPIRY = "5m";
const SALT_ROUNDS = 12;

const normalizeEmail = (email) =>
  typeof email === "string"
    ? email.trim().toLowerCase()
    : "";

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const isValidPassword = (password) =>
  typeof password === "string" && password.length >= 8;

const getSafeUser = (user) => {
  const safeUser = user.toObject();

  delete safeUser.password;
  delete safeUser.__v;

  return safeUser;
};

const getSecret = (key) => {
  const secret = process.env[key];

  if (!secret) {
    throw new Error(`Server configuration missing: ${key}`);
  }

  return secret;
};

// ==========================================
// REGISTER USER
// ==========================================

export const register = TryCatch(async (req, res) => {
  const startTime = Date.now();

  const { name, password } = req.body || {};
  const email = normalizeEmail(req.body?.email);

  console.log("REGISTER: Request received");

  if (
    typeof name !== "string" ||
    !name.trim() ||
    !email ||
    !password
  ) {
    return res.status(400).json({
      message: "Name, email and password are required",
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      message: "Please enter a valid email address",
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message: "Password must be at least 8 characters long",
    });
  }

  if (name.trim().length > 100) {
    return res.status(400).json({
      message: "Name cannot exceed 100 characters",
    });
  }

  // Check database
  console.log("REGISTER: Checking database");

  const existingUser = await User.findOne({ email })
    .maxTimeMS(5000)
    .lean();

  if (existingUser) {
    return res.status(409).json({
      message: "User already exists",
    });
  }

  // Hash password
  console.log("REGISTER: Hashing password");

  const hashedPassword = await bcrypt.hash(
    password,
    SALT_ROUNDS
  );

  // Generate OTP
  const otp = crypto
    .randomInt(100000, 1000000)
    .toString();

  const activationToken = jwt.sign(
    {
      user: {
        name: name.trim(),
        email,
        password: hashedPassword,
      },
      otp,
    },
    getSecret("Activation_Secret"),
    {
      expiresIn: OTP_EXPIRY,
    }
  );

  // Send email
  console.log("REGISTER: Sending OTP email");

  try {
    await sendMail(email, "CodeWithSanowar - OTP Verification", {
      name: name.trim(),
      otp,
    });
  } catch (error) {
    console.error("REGISTER EMAIL ERROR:", error.message);

    return res.status(503).json({
      message: "Unable to send OTP email. Please try again later.",
    });
  }

  console.log(
    `REGISTER: Completed in ${Date.now() - startTime}ms`
  );

  return res.status(200).json({
    message: "OTP sent to your email",
    activationToken,
  });
});

// ==========================================
// VERIFY USER
// ==========================================

export const verifyUser = TryCatch(async (req, res) => {
  const { otp, activationToken } = req.body || {};

  if (!otp || !activationToken) {
    return res.status(400).json({
      message: "OTP and activation token are required",
    });
  }

  let decodedData;

  try {
    decodedData = jwt.verify(
      activationToken,
      getSecret("Activation_Secret")
    );
  } catch (error) {
    return res.status(400).json({
      message:
        error.name === "TokenExpiredError"
          ? "OTP expired. Please register again."
          : "Invalid activation token",
    });
  }

  if (String(decodedData.otp) !== String(otp).trim()) {
    return res.status(400).json({
      message: "Incorrect OTP",
    });
  }

  const { name, email, password } = decodedData.user || {};

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Invalid registration data",
    });
  }

  const normalizedEmail = normalizeEmail(email);

  const existingUser = await User.findOne({
    email: normalizedEmail,
  }).maxTimeMS(5000);

  if (existingUser) {
    return res.status(409).json({
      message: "User already registered",
    });
  }

  try {
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
    });

    return res.status(201).json({
      message: "User registered successfully",
      user: getSafeUser(user),
    });
  } catch (error) {
    // Handles simultaneous registration attempts when
    // a unique email index exists in MongoDB.
    if (error.code === 11000) {
      return res.status(409).json({
        message: "User already registered",
      });
    }

    throw error;
  }
});

// ==========================================
// LOGIN USER
// ==========================================

export const loginUser = TryCatch(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const { password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required",
    });
  }

  const user = await User.findOne({ email })
    .maxTimeMS(5000);

  if (!user) {
    return res.status(401).json({
      message: "Invalid email or password",
    });
  }

  const matchPassword = await bcrypt.compare(
    password,
    user.password
  );

  if (!matchPassword) {
    return res.status(401).json({
      message: "Invalid email or password",
    });
  }

  const token = jwt.sign(
    { _id: user._id },
    getSecret("Jwt_Secret"),
    {
      expiresIn: LOGIN_TOKEN_EXPIRY,
    }
  );

  return res.status(200).json({
    message: `Welcome back ${user.name}`,
    token,
    user: getSafeUser(user),
  });
});

// ==========================================
// MY PROFILE
// ==========================================

export const myProfile = TryCatch(async (req, res) => {
  if (!req.user?._id) {
    return res.status(401).json({
      message: "Unauthorized",
    });
  }

  const user = await User.findById(req.user._id)
    .maxTimeMS(5000);

  if (!user) {
    return res.status(404).json({
      message: "User not found",
    });
  }

  return res.status(200).json({
    user: getSafeUser(user),
  });
});

// ==========================================
// FORGOT PASSWORD
// ==========================================

export const forgotPassword = TryCatch(async (req, res) => {
  const email = normalizeEmail(req.body?.email);

  if (!email || !isValidEmail(email)) {
    return res.status(400).json({
      message: "Please enter a valid email address",
    });
  }

  const user = await User.findOne({ email })
    .maxTimeMS(5000);

  // Do not reveal whether the account exists.
  if (!user) {
    return res.status(200).json({
      message:
        "If an account exists with this email, a reset link will be sent.",
    });
  }

  const token = jwt.sign(
    { email: user.email },
    getSecret("Forgot_Secret"),
    {
      expiresIn: RESET_TOKEN_EXPIRY,
    }
  );

  try {
    await sendForgotMail(
      "CodeWithSanowar - Reset Your Password",
      {
        email: user.email,
        token,
      }
    );
  } catch (error) {
    console.error("FORGOT PASSWORD EMAIL ERROR:", error.message);

    return res.status(503).json({
      message: "Unable to send reset email. Please try again later.",
    });
  }

  user.resetPasswordExpire = Date.now() + 5 * 60 * 1000;

  await user.save();

  return res.status(200).json({
    message:
      "If an account exists with this email, a reset link will be sent.",
  });
});

// ==========================================
// RESET PASSWORD
// ==========================================

export const resetPassword = TryCatch(async (req, res) => {
  const { token } = req.query || {};
  const { password } = req.body || {};

  if (!token) {
    return res.status(400).json({
      message: "Reset token is required",
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message: "Password must be at least 8 characters long",
    });
  }

  let decodedData;

  try {
    decodedData = jwt.verify(
      token,
      getSecret("Forgot_Secret")
    );
  } catch (error) {
    return res.status(400).json({
      message:
        error.name === "TokenExpiredError"
          ? "Reset link has expired. Please request a new one."
          : "Invalid reset link",
    });
  }

  const user = await User.findOne({
    email: normalizeEmail(decodedData.email),
  }).maxTimeMS(5000);

  if (!user) {
    return res.status(404).json({
      message: "User not found",
    });
  }

  if (
    !user.resetPasswordExpire ||
    user.resetPasswordExpire < Date.now()
  ) {
    return res.status(400).json({
      message: "Reset link has expired. Please request a new one.",
    });
  }

  const hashedPassword = await bcrypt.hash(
    password,
    SALT_ROUNDS
  );

  user.password = hashedPassword;
  user.resetPasswordExpire = null;

  await user.save();

  return res.status(200).json({
    message: "Password reset successfully",
  });
});
