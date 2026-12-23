
import Progress from "../models/Progress.js";
import {Lecture} from "../models/Lecture.js";
import TryCatch from "../middlewares/TryCatch.js";

// GET USER COURSE PROGRESS
export const getProgress = TryCatch(async (req, res) => {
  const { id: courseId } = req.params;
  const userId = req.user._id;

  const progress = await Progress.findOne({
    user: userId,
    course: courseId,
  });

  const completedLectures = progress
    ? progress.completedLectures.map((id) => String(id))
    : [];

  const totalLectures = await Lecture.countDocuments({
    course: courseId,
  });

  const completedCount = completedLectures.length;

  const percentage = totalLectures
    ? Math.round((completedCount / totalLectures) * 100)
    : 0;

  res.status(200).json({
    success: true,
    completedLectures,
    totalLectures,
    completedCount,
    percentage,
  });
});

// MARK LECTURE COMPLETE
export const markProgress = TryCatch(async (req, res) => {
  const { id: courseId } = req.params;
  const { lectureId } = req.body;
  const userId = req.user._id;

  if (!lectureId) {
    return res.status(400).json({
      message: "Lecture ID is required",
    });
  }

  const lecture = await Lecture.findOne({
    _id: lectureId,
    course: courseId,
  });

  if (!lecture) {
    return res.status(404).json({
      message: "Lecture not found in this course",
    });
  }

  let progress = await Progress.findOne({
    user: userId,
    course: courseId,
  });

  if (!progress) {
    progress = await Progress.create({
      user: userId,
      course: courseId,
      completedLectures: [lectureId],
    });
  } else {
    const alreadyCompleted = progress.completedLectures.some(
      (id) => String(id) === String(lectureId)
    );

    if (!alreadyCompleted) {
      progress.completedLectures.push(lectureId);
      await progress.save();
    }
  }

  const totalLectures = await Lecture.countDocuments({
    course: courseId,
  });

  const completedCount = progress.completedLectures.length;

  const percentage = totalLectures
    ? Math.round((completedCount / totalLectures) * 100)
    : 0;

  res.status(200).json({
    success: true,
    message: "Lecture marked as completed",
    completedLectures: progress.completedLectures.map((id) =>
      String(id)
    ),
    completedCount,
    totalLectures,
    percentage,
  });
});

// UNMARK LECTURE COMPLETE
export const removeProgress = TryCatch(async (req, res) => {
  const { id: courseId } = req.params;
  const { lectureId } = req.body;
  const userId = req.user._id;

  if (!lectureId) {
    return res.status(400).json({
      message: "Lecture ID is required",
    });
  }

  const progress = await Progress.findOne({
    user: userId,
    course: courseId,
  });

  if (!progress) {
    return res.status(404).json({
      message: "Progress not found",
    });
  }

  progress.completedLectures = progress.completedLectures.filter(
    (id) => String(id) !== String(lectureId)
  );

  await progress.save();

  const totalLectures = await Lecture.countDocuments({
    course: courseId,
  });

  const completedCount = progress.completedLectures.length;

  const percentage = totalLectures
    ? Math.round((completedCount / totalLectures) * 100)
    : 0;

  res.status(200).json({
    success: true,
    message: "Lecture completion removed",
    completedLectures: progress.completedLectures.map((id) =>
      String(id)
    ),
    completedCount,
    totalLectures,
    percentage,
  });
});
