
import nodemailer from "nodemailer";

// ==========================================
// EMAIL CONFIGURATION
// ==========================================

const EMAIL_TIMEOUT = 10000;

const requiredEnv = ["Gmail", "Password"];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`Email configuration missing: ${key}`);
  }
}

// Reusable SMTP transporter.
// Do not create a new transporter for every email.
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,

  auth: {
    user: process.env.Gmail,
    pass: process.env.Password,
  },

  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: EMAIL_TIMEOUT,

  pool: true,
  maxConnections: 2,
  maxMessages: 50,

  tls: {
    minVersion: "TLSv1.2",
  },
});

// ==========================================
// HTML ESCAPE
// ==========================================

const escapeHTML = (value = "") => {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
};

// ==========================================
// SEND EMAIL
// ==========================================

const sendMail = async (email, subject, data = {}) => {
  if (!process.env.Gmail || !process.env.Password) {
    throw new Error("Email service is not configured");
  }

  if (!email || !data.otp) {
    throw new Error("Recipient email and OTP are required");
  }

  const safeName = escapeHTML(data.name || "User");
  const safeOTP = escapeHTML(data.otp);

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OTP Verification</title>
  </head>

  <body style="
    margin:0;
    padding:30px 15px;
    background:#f4f4f4;
    font-family:Arial,sans-serif;
  ">

    <div style="
      max-width:500px;
      margin:auto;
      background:#ffffff;
      padding:35px 25px;
      border-radius:12px;
      text-align:center;
      border:1px solid #eeeeee;
    ">

      <h1 style="color:#111111;">
        CodeWithSanowar
      </h1>

      <h2 style="color:#7c3aed;">
        OTP Verification
      </h2>

      <p style="color:#555555;font-size:15px;">
        Hello ${safeName},
      </p>

      <p style="color:#555555;font-size:15px;">
        Use the following One-Time Password to verify your account.
      </p>

      <div style="
        display:inline-block;
        margin:20px 0;
        padding:15px 30px;
        background:#f3e8ff;
        border-radius:10px;
        color:#7c3aed;
        font-size:34px;
        font-weight:bold;
        letter-spacing:8px;
      ">
        ${safeOTP}
      </div>

      <p style="color:#777777;font-size:13px;">
        This OTP expires in 5 minutes.
      </p>

      <p style="
        margin-top:30px;
        color:#999999;
        font-size:12px;
      ">
        If you did not request this verification, please ignore this email.
      </p>

      <hr style="border:none;border-top:1px solid #eeeeee;">

      <p style="color:#999999;font-size:12px;">
        © ${new Date().getFullYear()} CodeWithSanowar. All rights reserved.
      </p>

    </div>
  </body>
  </html>
  `;

  try {
    const info = await transporter.sendMail({
      from: {
        name: "CodeWithSanowar",
        address: process.env.Gmail,
      },

      to: email,
      subject,
      html,

      text: `Hello ${data.name || "User"}, your OTP is ${data.otp}. It expires in 5 minutes.`,
    });

    console.log("OTP EMAIL: Successfully sent", {
      messageId: info.messageId,
      accepted: info.accepted,
    });

    if (!info.accepted?.length) {
      throw new Error("Email was not accepted by the mail server");
    }

    return info;
  } catch (error) {
    console.error("OTP EMAIL ERROR:", error.message);
    throw new Error("Unable to deliver OTP email");
  }
};

// ==========================================
// FORGOT PASSWORD EMAIL
// ==========================================

export const sendForgotMail = async (subject, data = {}) => {
  if (!process.env.Gmail || !process.env.Password) {
    throw new Error("Email service is not configured");
  }

  if (!data.email || !data.token || !process.env.frontendurl) {
    throw new Error("Password reset email configuration is incomplete");
  }

  const frontendURL = process.env.frontendurl.replace(/\/+$/, "");

  // Prevent malformed or unexpected reset URLs.
  const resetURL = `${frontendURL}/reset-password/${encodeURIComponent(
    data.token
  )}`;

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Your Password</title>
  </head>

  <body style="
    margin:0;
    padding:30px 15px;
    background:#f4f4f4;
    font-family:Arial,sans-serif;
  ">

    <div style="
      max-width:550px;
      margin:auto;
      padding:35px 25px;
      background:#ffffff;
      border-radius:12px;
      text-align:center;
      border:1px solid #eeeeee;
    ">

      <h1 style="color:#111111;">
        CodeWithSanowar
      </h1>

      <h2 style="color:#7c3aed;">
        Reset Your Password
      </h2>

      <p style="color:#555555;line-height:1.7;">
        Hello,
      </p>

      <p style="color:#555555;line-height:1.7;">
        You requested to reset your account password.
        Click the button below to create a new password.
      </p>

      <a
        href="${resetURL}"
        style="
          display:inline-block;
          margin:25px 0;
          padding:15px 30px;
          background:#7c3aed;
          color:#ffffff;
          text-decoration:none;
          border-radius:8px;
          font-weight:bold;
        "
      >
        Reset Password
      </a>

      <p style="color:#777777;font-size:13px;">
        This password reset link expires in 5 minutes.
      </p>

      <p style="color:#777777;font-size:13px;">
        If you did not request this, please ignore this email.
      </p>

      <hr style="border:none;border-top:1px solid #eeeeee;">

      <p style="color:#999999;font-size:12px;">
        © ${new Date().getFullYear()} CodeWithSanowar. All rights reserved.
      </p>

    </div>
  </body>
  </html>
  `;

  try {
    const info = await transporter.sendMail({
      from: {
        name: "CodeWithSanowar",
        address: process.env.Gmail,
      },

      to: data.email,
      subject,
      html,

      text: `Reset your password using this link: ${resetURL}`,
    });

    console.log("RESET EMAIL: Successfully sent", {
      messageId: info.messageId,
      accepted: info.accepted,
    });

    if (!info.accepted?.length) {
      throw new Error("Reset email was not accepted");
    }

    return info;
  } catch (error) {
    console.error("RESET EMAIL ERROR:", error.message);
    throw new Error("Unable to deliver password reset email");
  }
};

export default sendMail;
