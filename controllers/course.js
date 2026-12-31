
import crypto from "crypto";
import mongoose from "mongoose";

import { instance } from "../index.js";
import TryCatch from "../middlewares/TryCatch.js";

import { Chapter } from "../models/Chapter.js";
import { Courses } from "../models/Courses.js";
import { Lecture } from "../models/Lecture.js";
import { Payment } from "../models/Payment.js";
import { User } from "../models/User.js";

// ==========================================
// COMMON HELPERS
// ==========================================

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

const sendError = (res, status, message) => {
  return res.status(status).json({
    success: false,
    message,
  });
};

const verifySignature = (
  orderId,
  paymentId,
  signature,
  secret
) => {
  if (!orderId || !paymentId || !signature || !secret) {
    return false;
  }

  const body = `${orderId}|${paymentId}`;

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  const receivedBuffer = Buffer.from(signature, "hex");

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    expectedBuffer.length === 0
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
};

// ==========================================
// GET ALL COURSES
// ==========================================

export const getAllCourses = TryCatch(async (req, res) => {
  const courses = await Courses.find()
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    courses,
  });
});

// ==========================================
// GET SINGLE COURSE
// ==========================================

export const getSingleCourses = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid course ID.");
  }

  const course = await Courses.findById(id).lean();

  if (!course) {
    return sendError(res, 404, "Course not found.");
  }

  return res.status(200).json({
    success: true,
    course,
  });
});

// ==========================================
// FETCH ALL CHAPTERS
// PUBLIC ACCESS
// ==========================================

export const fetchChapters = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid course ID.");
  }

  const courseExists = await Courses.exists({
    _id: id,
  });

  if (!courseExists) {
    return sendError(res, 404, "Course not found.");
  }

  const chapters = await Chapter.find({
    course: id,
  })
    .sort({ createdAt: 1 })
    .lean();

  return res.status(200).json({
    success: true,
    chapters,
  });
});

// ==========================================
// FETCH SINGLE CHAPTER
// PUBLIC ACCESS
// ==========================================

export const fetchChapter = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid chapter ID.");
  }

  const chapter = await Chapter.findById(id).lean();

  if (!chapter) {
    return sendError(res, 404, "Chapter not found.");
  }

  return res.status(200).json({
    success: true,
    chapter,
  });
});

// ==========================================
// FETCH ALL LECTURES
// PUBLIC ACCESS
// VIDEO URL IS NOT RETURNED
// ==========================================

export const fetchLectures = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid course ID.");
  }

  const courseExists = await Courses.exists({
    _id: id,
  });

  if (!courseExists) {
    return sendError(res, 404, "Course not found.");
  }

  const lectures = await Lecture.find({
    course: id,
  })
    .select("-video")
    .sort({ createdAt: 1 })
    .lean();

  return res.status(200).json({
    success: true,
    lectures,
  });
});

// ==========================================
// FETCH SINGLE LECTURE
// ENROLLED USERS AND ADMINS ONLY
// ==========================================

export const fetchLecture = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!req.user?._id) {
    return sendError(res, 401, "Please log in to access this lecture.");
  }

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid lecture ID.");
  }

  const lecture = await Lecture.findById(id);

  if (!lecture) {
    return sendError(res, 404, "Lecture not found.");
  }

  // Admin and superadmin access
  if (
    req.user.role === "admin" ||
    req.user.mainrole === "superadmin"
  ) {
    return res.status(200).json({
      success: true,
      lecture,
    });
  }

  const user = await User.findById(req.user._id)
    .select("subscription");

  if (!user) {
    return sendError(res, 404, "User not found.");
  }

  const isSubscribed = user.subscription?.some(
    (courseId) =>
      String(courseId?._id || courseId) ===
      String(lecture.course)
  );

  if (!isSubscribed) {
    return sendError(
      res,
      403,
      "You have not subscribed to this course."
    );
  }

  return res.status(200).json({
    success: true,
    lecture,
  });
});

// ==========================================
// GET MY ENROLLED COURSES
// ==========================================

export const getMyCourses = TryCatch(async (req, res) => {
  if (!req.user?._id) {
    return sendError(res, 401, "Authentication required.");
  }

  const user = await User.findById(req.user._id)
    .select("subscription");

  if (!user) {
    return sendError(res, 404, "User not found.");
  }

  const courses = await Courses.find({
    _id: {
      $in: user.subscription || [],
    },
  })
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    courses,
  });
});

// ==========================================
// RAZORPAY CHECKOUT
// ==========================================

export const checkout = TryCatch(async (req, res) => {
  if (!req.user?._id) {
    return sendError(res, 401, "Please log in first.");
  }

  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid course ID.");
  }

  const [user, course] = await Promise.all([
    User.findById(req.user._id).select("subscription"),
    Courses.findById(id),
  ]);

  if (!user) {
    return sendError(res, 404, "User not found.");
  }

  if (!course) {
    return sendError(res, 404, "Course not found.");
  }

  const isSubscribed = user.subscription?.some(
    (courseId) =>
      String(courseId?._id || courseId) ===
      String(course._id)
  );

  if (isSubscribed) {
    return sendError(
      res,
      400,
      "You already have this course."
    );
  }

  const price = Number(course.price);

  if (!Number.isFinite(price) || price <= 0) {
    return sendError(res, 400, "Invalid course price.");
  }

  const amount = Math.round(price * 100);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return sendError(res, 400, "Invalid payment amount.");
  }

  if (
    !process.env.Razorpay_key ||
    !process.env.Razorpay_Secret
  ) {
    console.error("Razorpay environment variables are missing.");

    return sendError(
      res,
      500,
      "Payment service is temporarily unavailable."
    );
  }

  const options = {
    amount,
    currency: "INR",
    receipt: `course_${course._id}_${Date.now()}`,

    // Bind this Razorpay order to the logged-in user and course.
    notes: {
      userId: String(user._id),
      courseId: String(course._id),
    },
  };

  const order = await instance.orders.create(options);

  return res.status(201).json({
    success: true,
    order,
    course,
    keyId: process.env.Razorpay_key,
  });
});

// ==========================================
// RAZORPAY PAYMENT VERIFICATION
// ==========================================

export const paymentVerification = TryCatch(
  async (req, res) => {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const courseId = req.params.id;
    const userId = req.user?._id;

    // Validate required information
    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details are missing",
      });
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first",
      });
    }

    // Find course
    const course = await Courses.findById(courseId);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    // Find user
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Verify Razorpay signature
    const generatedSignature = crypto
      .createHmac("sha256", process.env.Razorpay_Secret)
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    const signatureBuffer = Buffer.from(
      generatedSignature,
      "hex"
    );

    const receivedSignatureBuffer = Buffer.from(
      razorpay_signature,
      "hex"
    );

    if (
      signatureBuffer.length !== receivedSignatureBuffer.length ||
      !crypto.timingSafeEqual(
        signatureBuffer,
        receivedSignatureBuffer
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    // Verify order directly with Razorpay
    const order = await instance.orders.fetch(
      razorpay_order_id
    );

    if (
      order.id !== razorpay_order_id ||
      order.status === "attempted" ||
      String(order.notes?.userId) !== String(userId) ||
      String(order.notes?.courseId) !== String(courseId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment order",
      });
    }

    // Verify captured payment
    const payment = await instance.payments.fetch(
      razorpay_payment_id
    );

    if (
      payment.order_id !== razorpay_order_id ||
      payment.status !== "captured" ||
      Number(payment.amount) !== Number(order.amount) ||
      payment.currency !== order.currency
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment has not been captured",
      });
    }

    // Add course to user's subscription
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
      },
      {
        $addToSet: {
          subscription: course._id,
        },
      },
      {
        new: true,
      }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "Unable to update user subscription",
      });
    }

    // Save payment record only if it does not already exist
    await Payment.updateOne(
      {
        razorpay_payment_id,
      },
      {
        $setOnInsert: {
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
          user: userId,
          course: course._id,
          amount: payment.amount,
          currency: payment.currency,
          status: "captured",
        },
      },
      {
        upsert: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Payment verified and course subscribed successfully",
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        subscription: updatedUser.subscription,
      },
    });
  }
);