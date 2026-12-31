import express from "express";
import { isAdmin, isAuth } from "../middlewares/isAuth.js";
import {
  addChapter,
  addLecture,
  createCourse,
  deleteChapter,
  deleteCourse,
  deleteLecture,
  getAllStats,
  getAllUser,
  getSubscriptionDetails,
  updateRole,
} from "../controllers/admin.js";
import { uploadFiles } from "../middlewares/multer.js";

const router = express.Router();

router.post("/course/new", isAuth, isAdmin, uploadFiles, createCourse);
router.post("/course/:id", isAuth, isAdmin, addChapter);
router.post("/course/:id/lecture", isAuth, isAdmin, uploadFiles, addLecture);
router.delete("/lecture/:id", isAuth, isAdmin, deleteLecture);
router.delete("/course/:id", isAuth, isAdmin, deleteCourse);
router.delete("/chapter/:id", isAuth, isAdmin, deleteChapter);
router.get("/stats", isAuth, isAdmin, getAllStats);
router.put("/user/:id", isAuth, updateRole);
router.get("/users", isAuth, isAdmin, getAllUser);
router.get("/admin/subscriptions", isAuth, isAdmin, getSubscriptionDetails);

export default router;
