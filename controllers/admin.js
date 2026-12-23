import TryCatch from "../middlewares/TryCatch.js";
import { Chapter } from "../models/Chapter.js";
import { Courses } from "../models/Courses.js";
import { Lecture } from "../models/Lecture.js";
import fs from "fs/promises";
import path from "path";
import { User } from "../models/User.js";

export const createCourse = TryCatch(async (req, res) => {
  const {
    title,
    description,
    price,
    oldprice,
    duration,
    language,
    category,
    createdBy,
  } = req.body;

  const image = req.files?.image?.[0]?.filename;
  const video = req.files?.video?.[0]?.filename;

  if (!image || !video) {
    return res.status(400).json({
      message: "Please upload both image and video",
    });
  }
  await Courses.create({
    title,
    description,
    price,
    oldprice,
    duration,
    language,
    category,
    createdBy,
    image: `uploads/${image}`,
    video: `uploads/${video}`,
  });

  res.status(201).json({
    message: "Course Created successfully",
  });
});

// add Chapter
export const addChapter = TryCatch(async (req, res) => {
  const course = await Courses.findById(req.params.id);

  if (!course) {
    return res.status(404).json({
      message: "No course with this id",
    });
  }

  const title = req.body?.title;

  if (!title || !title.trim()) {
    return res.status(400).json({
      message: "Chapter title is required",
    });
  }

  const chapter = await Chapter.create({
    title: title.trim(),
    course: course._id,
  });

  res.status(201).json({
    message: "Chapter Added",
    chapter,
  });
});

// add lectute
export const addLecture = TryCatch(async (req, res) => {
  const chapter = await Chapter.findById(req.params.id);

  if (!chapter) {
    return res.status(404).json({
      message: "No chapter with this id",
    });
  }

  const { title, description, duration } = req.body || {};

  const video = req.files?.video?.[0]?.filename;

  if (!title || !title.trim()) {
    return res.status(400).json({
      message: "Lecture title is required",
    });
  }

  if (!video) {
    return res.status(400).json({
      message: "Video file is required",
    });
  }

  const lecture = await Lecture.create({
    title,
    description,
    duration: Number(duration) || 0,
    video: `uploads/${video}`,
    course: chapter.course,
    chapter: chapter._id,
  });

  res.status(201).json({
    message: "Lecture Added Successfully",
    lecture,
  });
});

export const deleteLecture = TryCatch(async (req, res) => {
  const lecture = await Lecture.findById(req.params.id);

  if (!lecture) {
    return res.status(404).json({
      message: "No lecture with this id",
    });
  }

  // Delete video from uploads folder
  if (lecture.video) {
    const videoPath = path.join(
      process.cwd(),
      "uploads",
      path.basename(lecture.video),
    );

    try {
      await fs.unlink(videoPath);
      console.log("Video deleted successfully");
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
      console.log("Video file not found");
    }
  }

  // Delete lecture from database
  await lecture.deleteOne();

  res.status(200).json({
    success: true,
    message: "Lecture Deleted Successfully",
  });
});

export const deleteCourse = TryCatch(async (req, res) => {
  const course = await Courses.findById(req.params.id);

  if (!course) {
    return res.status(404).json({
      success: false,
      message: "Course not found",
    });
  }

  const lectures = await Lecture.find({
    course: course._id,
  });

  // Your actual uploads folder
  const uploadsPath = path.join(process.cwd(), "uploads");

  // DELETE ALL LECTURE VIDEOS
  for (const lecture of lectures) {
    if (lecture.video) {
      try {
        const filename = path.basename(
          String(lecture.video).replace(/\\/g, "/").split("?")[0],
        );

        const filePath = path.join(uploadsPath, filename);

        await fs.unlink(filePath);

        console.log("Video Deleted:", filePath);
      } catch (error) {
        if (error.code === "ENOENT") {
          console.log("Video not found:", lecture.video);
        } else {
          throw error;
        }
      }
    }
  }

  // DELETE COURSE IMAGE
  if (course.image) {
    try {
      const filename = path.basename(
        String(course.image).replace(/\\/g, "/").split("?")[0],
      );

      const imagePath = path.join(uploadsPath, filename);

      await fs.unlink(imagePath);

      console.log("Course Image Deleted:", imagePath);
    } catch (error) {
      if (error.code === "ENOENT") {
        console.log("Course image not found:", course.image);
      } else {
        throw error;
      }
    }
  }

  // DELETE COURSE VIDEO
  if (course.video) {
    try {
      const videoFilename = path.basename(course.video);
      const videoPath = path.join(uploadsPath, videoFilename);

      await fs.unlink(videoPath);

      console.log("Course Video Deleted:", videoPath);
    } catch (error) {
      if (error.code === "ENOENT") {
        console.log("Course Video Not Found:", course.video);
      } else {
        throw error;
      }
    }
  }

  // DELETE LECTURES FROM DATABASE
  await Lecture.deleteMany({
    course: course._id,
  });

  // REMOVE COURSE FROM USERS
  await User.updateMany(
    {},
    {
      $pull: {
        subscription: course._id,
      },
    },
  );

  // DELETE COURSE
  await Courses.findByIdAndDelete(course._id);

  res.status(200).json({
    success: true,
    message: "Course and associated files deleted successfully",
  });
});

export const deleteChapter = TryCatch(async (req, res) => {
  const chapter = await Chapter.findById(req.params.id);

  if (!chapter) {
    return res.status(404).json({
      success: false,
      message: "Chapter not found",
    });
  }

  // Find all lectures of this chapter
  const lectures = await Lecture.find({
    chapter: chapter._id,
  });

  const uploadsPath = path.join(process.cwd(), "uploads");

  // Delete lecture videos
  for (const lecture of lectures) {
    if (lecture.video) {
      try {
        const filename = path.basename(
          String(lecture.video).replace(/\\/g, "/").split("?")[0],
        );

        const filePath = path.join(uploadsPath, filename);

        await fs.unlink(filePath);

        console.log("Lecture Video Deleted:", filePath);
      } catch (error) {
        if (error.code === "ENOENT") {
          console.log("Video not found:", lecture.video);
        } else {
          throw error;
        }
      }
    }
  }

  // Delete lectures from database
  await Lecture.deleteMany({
    chapter: chapter._id,
  });

  // Delete chapter
  await chapter.deleteOne();

  res.status(200).json({
    success: true,
    message: "Chapter and its lectures deleted successfully",
  });
});


export const getAllStats = TryCatch(async (req, res) => {
  const totalCourses = await Courses.countDocuments();
  const totalLectures = await Lecture.countDocuments();
  const totalUsers = await User.countDocuments();
  const totalChapters = await Chapter.countDocuments();

  const stats = {
    totalCourses,
    totalChapters,
    totalLectures,
    totalUsers,
  };

  res.json({
    stats,
  });
});





export const getAllUser = TryCatch(async(req, res) => {
  const users = await User.find({_id: {$ne: req.user._id} }).select(
    "-password"
  );

  res.json({ users });
});


export const updateRole = TryCatch(async(req, res)=> {
  if(req.user.mainrole !== "superadmin") return res.status(403).json({
        message: "Only superadmin can update roles",
    })
  const user = await User.findById(req.params.id)

  if(user.role === "user"){
    user.role = "admin";
    await user.save();

    return res.status(200).json({
      message: "Role updated to admin"
    });
  }
  if(user.role === "admin"){
    user.role = "user";
    await user.save();

    return res.status(200).json({
      message: "Role updated to user"
    });
  }

})