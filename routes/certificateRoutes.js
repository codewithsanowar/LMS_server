
import express from "express";

import {
  generateCertificate,
  getCertificate,
  verifyCertificate,
} from "../controllers/certificate.js";
import { isAuth } from "../middlewares/isAuth.js";

// Import the same authentication middleware
// used by your other working routes.

const router = express.Router();

router.post("/:courseId", isAuth, generateCertificate);

router.get("/:courseId", isAuth, getCertificate);

router.get("/verify/:certificateId", verifyCertificate);

export default router;
