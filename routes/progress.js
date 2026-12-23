
import express from "express";

import {
  getProgress,
  markProgress,
  removeProgress,
} from "../controllers/progress.js";

import { isAuth } from "../middlewares/isAuth.js";

const router = express.Router();

router.get("/:id", isAuth, getProgress);

router.post("/:id", isAuth, markProgress);

router.delete("/:id", isAuth, removeProgress);

export default router;
