import { instance } from "../index.js";
import TryCatch from "../middlewares/TryCatch.js";
import { Chapter } from "../models/Chapter.js";
import { Courses } from "../models/Courses.js";
import { Lecture } from "../models/Lecture.js";
import { Payment } from "../models/Payment.js";
import { User } from "../models/User.js";
import crypto from "crypto";

export const getAllCourses = TryCatch(async (req, res) => {
  const courses = await Courses.find();
  res.json({
    courses,
  });
});

export const getSingleCourses = TryCatch(async (req, res) => {
  const course = await Courses.findById(req.params.id);

  if (!course) {
    return res.status(404).json({
      message: "Course not found",
    });
  }

  res.status(200).json({
    success: true,
    course,
  });
});


// FETCH ALL CHAPTERS - PUBLIC ACCESS
export const fetchChapters = TryCatch(async (req, res) => {
  const chapters = await Chapter.find({
    course: req.params.id,
  });

  res.json({ chapters });
});


// FETCH SINGLE CHAPTER - PUBLIC ACCESS
export const fetchChapter = TryCatch(async (req, res) => {
  const chapter = await Chapter.findById(req.params.id);

  if (!chapter) {
    return res.status(404).json({
      message: "Chapter not found",
    });
  }

  res.json({ chapter });
});


// FETCH ALL LECTURES - PUBLIC ACCESS
// Only lecture details are returned, NOT video access.
export const fetchLectures = TryCatch(async (req, res) => {
  const lectures = await Lecture.find({
    course: req.params.id,
  }).select("-video");

  res.json({ lectures });
});


// FETCH SINGLE LECTURE - ENROLLED USERS ONLY
export const fetchLecture = TryCatch(async (req, res) => {
  const lecture = await Lecture.findById(req.params.id);

  if (!lecture) {
    return res.status(404).json({
      message: "Lecture not found",
    });
  }

  // Check logged-in user
  const user = await User.findById(req.user._id);

  if (!user) {
    return res.status(404).json({
      message: "User not found",
    });
  }

  // Admin can access all lectures
  if (user.role === "admin") {
    return res.json({ lecture });
  }

  // Check course subscription
  const isSubscribed = user.subscription?.some(
    (id) => String(id) === String(lecture.course)
  );

  if (!isSubscribed) {
    return res.status(403).json({
      message: "You have not subscribed to this course",
    });
  }

  // Enrolled user can access lecture and video
  res.json({ lecture });
});



export const getMyCourses = TryCatch(async(req,res) => {
    const courses = await Courses.find({_id: req.user.subscription})

    res.json({
      courses,
    })
});

export const checkout = TryCatch(async(req,res)=> {
  const user = await User.findById(req.user._id);
  const course = await Courses.findById(req.params.id);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (!course) {
    return res.status(404).json({ message: "Course not found" });
  }

  if (user.subscription.some((courseId) => courseId.toString() === course._id.toString())) {
    return res.status(400).json({
      message: "You already have this course",
    });
  }

  const options = {
    amount: Math.round(Number(course.price) * 100),
    currency: "INR",
    receipt: `course_${course._id}_${Date.now()}`,
  };

  const order = await instance.orders.create(options);

  res.status(201).json({
    order,
    course,
    keyId: process.env.Razorpay_key,
  });
});


export const paymentVerification = TryCatch(async(req,res) => {
  const {razorpay_order_id, razorpay_payment_id, razorpay_signature} = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ message: "Incomplete payment details" });
  }

  const body = razorpay_order_id + "|" + razorpay_payment_id;

  const expectedSignature = crypto
  .createHmac("sha256", process.env.Razorpay_Secret)
  .update(body)
  .digest("hex");

  const isAuthentic = expectedSignature === razorpay_signature;
  if(isAuthentic){
      await Payment.create({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      });

      const user = await User.findById(req.user._id)
      const course = await Courses.findById(req.params.id)

      if (!user || !course) {
        return res.status(404).json({ message: "User or course not found" });
      }

      if (user.subscription.some((courseId) => courseId.toString() === course._id.toString())) {
        return res.status(409).json({ message: "You already have this course" });
      }

      user.subscription.push(course._id)
      await user.save()

      res.status(200).json({
        message: "Course Purchased Successfully"
      })
  }else{
    return res.status(400).json({
      message: "Payment Failed",
    });
  }

});