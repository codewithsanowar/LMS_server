import mongoose from "mongoose";
import fs from "fs/promises";
import path from "path";

import TryCatch from "../middlewares/TryCatch.js";
import { Chapter } from "../models/Chapter.js";
import { Courses } from "../models/Courses.js";
import { Lecture } from "../models/Lecture.js";
import { User } from "../models/User.js";

// ==========================================
// COMMON HELPERS
// ==========================================

const uploadsPath = path.resolve(process.cwd(), "uploads");

const sendError = (res, status, message) => {
  return res.status(status).json({
    success: false,
    message,
  });
};

const getFilePath = (file) => {
  if (!file) return null;

  // Only allow a filename, never an arbitrary filesystem path.
  const filename = path.basename(
    String(file).replace(/\\/g, "/").split("?")[0],
  );

  if (!filename || filename === "." || filename === "..") {
    return null;
  }

  return path.join(uploadsPath, filename);
};

const deleteFile = async (file) => {
  const filePath = getFilePath(file);

  if (!filePath) return;

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("File deletion failed:", filePath, error);
    }
  }
};

const deleteFiles = async (files = []) => {
  await Promise.all(files.filter(Boolean).map((file) => deleteFile(file)));
};

const getUploadedFilename = (req, fieldName) => {
  return req.files?.[fieldName]?.[0]?.filename || null;
};

const isValidObjectId = (id) => {
  return mongoose.Types.ObjectId.isValid(id);
};

const getPositiveNumber = (value) => {
  const number = Number(value);

  return Number.isFinite(number) && number >= 0 ? number : null;
};

// ==========================================
// CREATE COURSE
// ==========================================

export const createCourse = TryCatch(async (req, res) => {
  const { title, description, price, oldprice, duration, language, category } =
    req.body || {};

  const image = getUploadedFilename(req, "image");
  const video = getUploadedFilename(req, "video");

  // Validate required fields
  if (
    !title?.trim() ||
    !description?.trim() ||
    !language?.trim() ||
    !category?.trim()
  ) {
    await deleteFiles([image, video]);

    return sendError(res, 400, "Please provide all required course details.");
  }

  if (!image || !video) {
    await deleteFiles([image, video]);

    return sendError(res, 400, "Please upload both course image and video.");
  }

  const coursePrice = getPositiveNumber(price);
  const courseOldPrice = getPositiveNumber(oldprice);
  const courseDuration = getPositiveNumber(duration);

  if (
    coursePrice === null ||
    courseOldPrice === null ||
    courseDuration === null
  ) {
    await deleteFiles([image, video]);

    return sendError(
      res,
      400,
      "Price, old price, and duration must be valid non-negative numbers.",
    );
  }

  try {
    const course = await Courses.create({
      title: title.trim(),
      description: description.trim(),
      price: coursePrice,
      oldprice: courseOldPrice,
      duration: courseDuration,
      language: language.trim(),
      category: category.trim(),

      // Prefer the authenticated user over client-supplied data.
      createdBy: req.user?._id || req.body.createdBy,

      image: `uploads/${image}`,
      video: `uploads/${video}`,
    });

    return res.status(201).json({
      success: true,
      message: "Course created successfully.",
      course,
    });
  } catch (error) {
    await deleteFiles([image, video]);
    throw error;
  }
});

// ==========================================
// ADD CHAPTER
// ==========================================

export const addChapter = TryCatch(async (req, res) => {
  const { id } = req.params;
  const title = req.body?.title;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid course ID.");
  }

  if (!title || typeof title !== "string" || !title.trim()) {
    return sendError(res, 400, "Chapter title is required.");
  }

  const course = await Courses.findById(id);

  if (!course) {
    return sendError(res, 404, "Course not found.");
  }

  const chapter = await Chapter.create({
    title: title.trim(),
    course: course._id,
  });

  return res.status(201).json({
    success: true,
    message: "Chapter added successfully.",
    chapter,
  });
});

// ==========================================
// ADD LECTURE
// ==========================================

export const addLecture = TryCatch(async (req, res) => {
  const { id } = req.params;

  const { title, description = "", duration } = req.body || {};

  const video = getUploadedFilename(req, "video");

  if (!isValidObjectId(id)) {
    await deleteFiles([video]);

    return sendError(res, 400, "Invalid chapter ID.");
  }

  if (!title || typeof title !== "string" || !title.trim()) {
    await deleteFiles([video]);

    return sendError(res, 400, "Lecture title is required.");
  }

  if (!video) {
    return sendError(res, 400, "Lecture video is required.");
  }

  const lectureDuration = getPositiveNumber(duration);

  if (lectureDuration === null) {
    await deleteFiles([video]);

    return sendError(
      res,
      400,
      "Lecture duration must be a valid non-negative number.",
    );
  }

  const chapter = await Chapter.findById(id);

  if (!chapter) {
    await deleteFiles([video]);

    return sendError(res, 404, "Chapter not found.");
  }

  try {
    const lecture = await Lecture.create({
      title: title.trim(),
      description: typeof description === "string" ? description.trim() : "",
      duration: lectureDuration,
      video: `uploads/${video}`,
      course: chapter.course,
      chapter: chapter._id,
    });

    return res.status(201).json({
      success: true,
      message: "Lecture added successfully.",
      lecture,
    });
  } catch (error) {
    await deleteFiles([video]);
    throw error;
  }
});

// ==========================================
// DELETE LECTURE
// ==========================================

export const deleteLecture = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid lecture ID.");
  }

  const lecture = await Lecture.findById(id);

  if (!lecture) {
    return sendError(res, 404, "Lecture not found.");
  }

  const video = lecture.video;

  // Delete the database record first.
  await lecture.deleteOne();

  // Remove the associated video file.
  await deleteFile(video);

  return res.status(200).json({
    success: true,
    message: "Lecture deleted successfully.",
  });
});

// ==========================================
// DELETE COURSE
// ==========================================

export const deleteCourse = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid course ID.");
  }

  const course = await Courses.findById(id);

  if (!course) {
    return sendError(res, 404, "Course not found.");
  }

  const lectures = await Lecture.find({
    course: course._id,
  }).select("video");

  const chapters = await Chapter.find({
    course: course._id,
  }).select("_id");

  const lectureVideos = lectures.map((lecture) => lecture.video);

  const filesToDelete = [...lectureVideos, course.image, course.video];

  // Use a MongoDB transaction for related database changes.
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await Lecture.deleteMany({ course: course._id }, { session });

      await Chapter.deleteMany({ course: course._id }, { session });

      await User.updateMany(
        {},
        {
          $pull: {
            subscription: course._id,
          },
        },
        { session },
      );

      await Courses.deleteOne({ _id: course._id }, { session });
    });
  } finally {
    await session.endSession();
  }

  // Remove files only after the database transaction succeeds.
  await deleteFiles(filesToDelete);

  return res.status(200).json({
    success: true,
    message: "Course and associated content deleted successfully.",
  });
});

// ==========================================
// DELETE CHAPTER
// ==========================================

export const deleteChapter = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid chapter ID.");
  }

  const chapter = await Chapter.findById(id);

  if (!chapter) {
    return sendError(res, 404, "Chapter not found.");
  }

  const lectures = await Lecture.find({
    chapter: chapter._id,
  }).select("video");

  const lectureVideos = lectures.map((lecture) => lecture.video);

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await Lecture.deleteMany({ chapter: chapter._id }, { session });

      await Chapter.deleteOne({ _id: chapter._id }, { session });
    });
  } finally {
    await session.endSession();
  }

  await deleteFiles(lectureVideos);

  return res.status(200).json({
    success: true,
    message: "Chapter and its lectures deleted successfully.",
  });
});

// ==========================================
// GET ALL ADMIN DASHBOARD STATS
// ==========================================

export const getAllStats = TryCatch(async (req, res) => {
  const [totalCourses, totalChapters, totalLectures, totalUsers] =
    await Promise.all([
      Courses.countDocuments(),
      Chapter.countDocuments(),
      Lecture.countDocuments(),
      User.countDocuments(),
    ]);

  return res.status(200).json({
    success: true,
    stats: {
      totalCourses,
      totalChapters,
      totalLectures,
      totalUsers,
    },
  });
});

// ==========================================
// GET ALL USERS
// ==========================================

export const getAllUser = TryCatch(async (req, res) => {
  if (!req.user?._id) {
    return sendError(res, 401, "Authentication required.");
  }

  const users = await User.find({
    _id: { $ne: req.user._id },
  })
    .select("-password")
    .sort({ createdAt: -1 })
    .lean();

  return res.status(200).json({
    success: true,
    users,
  });
});

// ==========================================
// UPDATE USER ROLE
// ==========================================

export const updateRole = TryCatch(async (req, res) => {
  // Only superadmin can change user roles.
  if (req.user?.mainrole !== "superadmin") {
    return sendError(res, 403, "Only superadmin can update user roles.");
  }

  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return sendError(res, 400, "Invalid user ID.");
  }

  const user = await User.findById(id);

  if (!user) {
    return sendError(res, 404, "User not found.");
  }

  // Do not allow this endpoint to change superadmin accounts.
  if (user.mainrole === "superadmin") {
    return sendError(res, 403, "Superadmin roles cannot be changed here.");
  }

  if (!["user", "admin"].includes(user.role)) {
    return sendError(res, 400, "This user's role cannot be changed.");
  }

  const newRole = user.role === "user" ? "admin" : "user";

  user.role = newRole;

  await user.save();

  return res.status(200).json({
    success: true,
    message: `Role updated to ${newRole} successfully.`,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
});

export const getSubscriptionDetails = TryCatch(
  async (req, res) => {
    // Fetch users with their purchased courses
    const allUsers = await User.find({})
      .select("name email subscription")
      .populate({
        path: "subscription",
        select: "title price image",
      })
      .lean();

    // Remove empty or deleted courses
    const users = allUsers
      .map((user) => ({
        ...user,
        subscription: Array.isArray(user.subscription)
          ? user.subscription.filter(Boolean)
          : [],
      }))
      .filter((user) => user.subscription.length > 0);

    const courseMap = new Map();

    let totalEnrollments = 0;

    users.forEach((user) => {
      totalEnrollments += user.subscription.length;

      user.subscription.forEach((course) => {
        const courseId = String(course._id);

        if (!courseMap.has(courseId)) {
          courseMap.set(courseId, {
            courseId,
            title: course.title || "Untitled Course",
            price: Number(course.price) || 0,
            image: course.image || "",
            students: 0,
          });
        }

        courseMap.get(courseId).students += 1;
      });
    });




    const courseStats = Array.from(courseMap.values());

    console.log("Total users:", allUsers.length);
    console.log("Subscribed students:", users.length);
    console.log("Total enrollments:", totalEnrollments);
    console.log("Course statistics:", courseStats);

    return res.status(200).json({
      success: true,
      users,
      courseStats,
      totalStudents: users.length,
      totalEnrollments,
      totalCourses: courseStats.length,
    });
  }
);