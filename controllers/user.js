
import { User } from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";

import sendMail, {
  sendForgotMail,
} from "../middlewares/sendMail.js";

import TryCatch from "../middlewares/TryCatch.js";



export const register = TryCatch(async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const { name, password } = req.body;

  let user = await User.findOne({ email }).maxTimeMS(5000);
  if (user) {
    return res.status(400).json({ message: "User Already exists" });
  }

  const hashPassword = await bcrypt.hash(password, 10);
  const otp = Math.floor(100000 + Math.random() * 900000); // always 6 digits

  const activationToken = jwt.sign(
    {
      user: { name, email, password: hashPassword },
      otp,
    },
    process.env.Activation_Secret,
    { expiresIn: "5m" }
  );

  // Respond quickly so Axios doesn't time out on slow/blocked SMTP
  res.status(200).json({
    message: "Otp send to your mail",
    activationToken,
  });

  sendMail(email, "E learning", { name, otp }).catch((err) => {
    console.error("REGISTER MAIL ERROR:", err.message);
  });
});


export const verifyUser = TryCatch(async (req, res) => {
  const { otp, activationToken } = req.body;

  const verify = jwt.verify(activationToken, process.env.Activation_Secret);

  if (!verify)
    return res.status(400).json({
      message: "Otp Expired",
    });

  if (verify.otp !== otp)
    return res.status(400).json({
      message: "Wrong Otp",
    });

  await User.create({
    name: verify.user.name,
    email: verify.user.email,
    password: verify.user.password,
  });

  res.json({
    message: "User Registered",
  });
});

export const loginUser = TryCatch(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });

  if (!user)
    return res.status(400).json({
      message: "No User with this email",
    });

  const mathPassword = await bcrypt.compare(password, user.password);

  if (!mathPassword)
    return res.status(400).json({
      message: "wrong Password",
    });

  const token = jwt.sign({ _id: user._id }, process.env.Jwt_Sec, {
    expiresIn: "15d",
  });

  res.json({
    message: `Welcome back ${user.name}`,
    token,
    user,
  });
});

export const myProfile = TryCatch(async (req, res) => {
  const user = await User.findById(req.user._id);

  res.json({ user });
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
