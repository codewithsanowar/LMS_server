import PDFDocument from "pdfkit";
import crypto from "crypto";
import path from "path";
import fs from "fs";

import { Lecture } from "../models/Lecture.js";
import Progress from "../models/Progress.js";
import { Certificate } from "../models/Certificate.js";
import { Courses } from "../models/Courses.js";
import { User } from "../models/User.js";

// =====================================================
// CERTIFICATE HELPERS
// =====================================================

const generateCertificateId = () => {
  return `CWS-${crypto
    .randomBytes(6)
    .toString("hex")
    .toUpperCase()}`;
};

const getUserId = (req) => {
  return req.user?._id || req.user?.id || req.userId;
};

const getAssetPath = (filename) => {
  return path.join(process.cwd(), "assets", filename);
};

const formatDate = (date) => {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

// =====================================================
// CERTIFICATE PDF DESIGN
// =====================================================

const drawCornerMarks = (doc, width, height) => {
  const len = 18;
  const inset = 12;

  doc.save();
  doc.lineWidth(1.2).strokeColor("#C5C9CE");

  // Top-left
  doc
    .moveTo(inset, inset + len)
    .lineTo(inset, inset)
    .lineTo(inset + len, inset)
    .stroke();

  // Bottom-left
  doc
    .moveTo(inset, height - inset - len)
    .lineTo(inset, height - inset)
    .lineTo(inset + len, height - inset)
    .stroke();

  doc.restore();
};

const generateCertificatePDF = ({
  studentName,
  courseName,
  certificateId,
  issuedAt,
  res,
}) => {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margins: 0,
    autoFirstPage: false,
    bufferPages: false,
    compress: true,
  });

  const WIDTH = 841.89;
  const HEIGHT = 595.28;

  const LEFT_WIDTH = 510;
  const RIGHT_WIDTH = WIDTH - LEFT_WIDTH;

  const NAVY = "#101D2C";
  const GOLD = "#C9AD45";
  const DARK = "#142235";
  const GREY = "#656565";
  const LIGHT = "#F5F6F8";

  const logoPath = getAssetPath("sanowar-logo.webp.png");
  const signaturePath = getAssetPath("sanowar-signature.png.png");

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="CodeWithSanowar-Certificate.pdf"`
  );
  res.setHeader("Cache-Control", "no-store");

  doc.on("error", (err) => {
    console.error("PDFDocument Stream Error:", err);
    if (!res.writableEnded) {
      res.end();
    }
  });

  doc.pipe(res);

  doc.addPage({
    size: "A4",
    layout: "landscape",
    margins: 0,
  });

  // ===================================================
  // BACKGROUND & OUTER FRAME
  // ===================================================

  doc.rect(0, 0, WIDTH, HEIGHT).fill("#FFFFFF");

  doc.rect(LEFT_WIDTH, 0, RIGHT_WIDTH, HEIGHT).fill(LIGHT);

  doc
    .lineWidth(1.2)
    .strokeColor("#D5D9DE")
    .rect(1, 1, WIDTH - 2, HEIGHT - 2)
    .stroke();

  drawCornerMarks(doc, WIDTH, HEIGHT);

  // ===================================================
  // LEFT SECTION
  // ===================================================

  if (fs.existsSync(logoPath)) {
    doc.save();
    doc.circle(63, 62, 21).clip();
    doc.image(logoPath, 42, 41, {
      width: 42,
      height: 42,
      fit: [42, 42],
    });
    doc.restore();
  } else {
    doc.circle(63, 62, 21).fillAndStroke("#F2E8DC", GOLD);
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(NAVY)
      .text("CWS", 44, 57, {
        width: 38,
        align: "center",
      });
  }

  // Completion date
  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor("#5A6068")
    .text(formatDate(issuedAt), 43, 108);

  // Student name
  doc
    .font("Times-Bold")
    .fontSize(35)
    .fillColor(NAVY)
    .text(studentName, 43, 136, {
      width: 445,
      height: 62,
      ellipsis: true,
    });

  // Completion message
  doc
    .font("Times-Roman")
    .fontSize(12)
    .fillColor(GREY)
    .text("has successfully completed", 43, 198);

  // Course name
  doc
    .font("Times-Bold")
    .fontSize(20)
    .fillColor(NAVY)
    .text(courseName, 43, 222, {
      width: 445,
      height: 76,
      lineGap: 3,
      ellipsis: true,
    });

  // Course description
  doc
    .font("Times-Roman")
    .fontSize(10.5)
    .fillColor("#555555")
    .text(
      "An online course offered through CodeWithSanowar.",
      43,
      292,
      {
        width: 445,
      }
    );

  // ===================================================
  // INSTRUCTOR SIGNATURE (HORIZONTAL)
  // ===================================================

  const signatureY = 472;

  if (fs.existsSync(signaturePath)) {
    doc.save();
    doc.image(signaturePath, 43, signatureY - 12, {
      width: 170,
      height: 44,
      fit: [170, 44],
      align: "left",
      valign: "center",
    });
    doc.restore();
  } else {
    doc
      .font("Times-Italic")
      .fontSize(24)
      .fillColor(DARK)
      .text("Sanowar Ali", 43, signatureY);
  }

  doc
    .font("Times-Bold")
    .fontSize(11)
    .fillColor(NAVY)
    .text("Sanowar Ali", 43, 514);

  doc
    .font("Times-Roman")
    .fontSize(9.5)
    .fillColor(GREY)
    .text("Instructor, CodeWithSanowar", 43, 529);

  // ===================================================
  // CERTIFICATE ID
  // ===================================================

  doc
    .moveTo(43, 551)
    .lineTo(473, 551)
    .lineWidth(0.7)
    .strokeColor("#D8C67A")
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#555555")
    .text(`CERTIFICATE ID: ${certificateId}`, 43, 561, {
      width: 435,
      characterSpacing: 0.7,
    });

  // ===================================================
  // RIGHT SECTION - DIAGONAL PATTERN
  // ===================================================

  doc.save();
  doc.rect(LEFT_WIDTH, 0, RIGHT_WIDTH, HEIGHT).clip();

  for (let x = LEFT_WIDTH - 260; x < WIDTH + 260; x += 22) {
    doc
      .moveTo(x, HEIGHT)
      .lineTo(x + 360, 140)
      .lineWidth(0.8)
      .strokeColor("#E5E7EB")
      .stroke();
  }

  doc.restore();

  // ===================================================
  // RIGHT SECTION - CHEVRON NAVY HEADER
  // ===================================================

  const chevronTipY = 216;
  const headerSideY = 172;
  const headerCenterX = LEFT_WIDTH + RIGHT_WIDTH / 2;

  doc
    .moveTo(LEFT_WIDTH, 0)
    .lineTo(WIDTH, 0)
    .lineTo(WIDTH, headerSideY)
    .lineTo(headerCenterX, chevronTipY)
    .lineTo(LEFT_WIDTH, headerSideY)
    .closePath()
    .fill(NAVY);

  // Top gold rule + diamond
  doc
    .moveTo(headerCenterX - 66, 68)
    .lineTo(headerCenterX + 66, 68)
    .lineWidth(0.9)
    .strokeColor(GOLD)
    .stroke();

  doc
    .save()
    .translate(headerCenterX, 68)
    .rotate(45)
    .rect(-3.5, -3.5, 7, 7)
    .fill(GOLD)
    .restore();

  // Certificate heading
  doc
    .font("Times-Roman")
    .fontSize(15)
    .fillColor(GOLD)
    .text("C O U R S E", LEFT_WIDTH + 20, 84, {
      width: RIGHT_WIDTH - 40,
      align: "center",
    });

  doc
    .font("Times-Roman")
    .fontSize(15)
    .fillColor(GOLD)
    .text("C E R T I F I C A T E", LEFT_WIDTH + 20, 111, {
      width: RIGHT_WIDTH - 40,
      align: "center",
    });

  // Bottom gold rule + diamond
  doc
    .moveTo(headerCenterX - 66, 140)
    .lineTo(headerCenterX + 66, 140)
    .lineWidth(0.9)
    .strokeColor(GOLD)
    .stroke();

  doc
    .save()
    .translate(headerCenterX, 140)
    .rotate(45)
    .rect(-3.5, -3.5, 7, 7)
    .fill(GOLD)
    .restore();

  // ===================================================
  // CIRCULAR CERTIFICATION SEAL
  // ===================================================

  const centerX = LEFT_WIDTH + RIGHT_WIDTH / 2;
  const centerY = 306;

  // Outer gold ring
  doc
    .circle(centerX, centerY, 59)
    .lineWidth(1.3)
    .strokeColor(GOLD)
    .stroke();

  // Inner gold ring
  doc
    .circle(centerX, centerY, 51)
    .lineWidth(0.9)
    .strokeColor(GOLD)
    .stroke();

  // Dashed inner ring
  doc
    .save()
    .circle(centerX, centerY, 45)
    .lineWidth(0.8)
    .dash(2.2, { space: 2.2 })
    .strokeColor("#C9AD45")
    .stroke()
    .restore();

  // Outer tick marks
  for (let i = 0; i < 48; i++) {
    const angle = (i * Math.PI * 2) / 48;
    const r1 = 59;
    const r2 = i % 4 === 0 ? 63.5 : 61.5;

    doc
      .moveTo(centerX + Math.cos(angle) * r1, centerY + Math.sin(angle) * r1)
      .lineTo(centerX + Math.cos(angle) * r2, centerY + Math.sin(angle) * r2)
      .lineWidth(0.7)
      .strokeColor(GOLD)
      .stroke();
  }

  // Seal top label
  doc
    .font("Times-Roman")
    .fontSize(6.5)
    .fillColor("#A88D35")
    .text("CODE WITH SANOWAR", centerX - 44, centerY - 36, {
      width: 88,
      align: "center",
    });

  // Seal center text
  doc
    .font("Helvetica")
    .fontSize(6.5)
    .fillColor(NAVY)
    .text("CODE WITH", centerX - 34, centerY - 14, {
      width: 68,
      align: "center",
    });

  doc
    .font("Times-Bold")
    .fontSize(12.5)
    .fillColor(NAVY)
    .text("SANOWAR", centerX - 44, centerY - 4, {
      width: 88,
      align: "center",
    });

  // Three gold stars
  for (let i = -1; i <= 1; i++) {
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(GOLD)
      .text("✦", centerX + i * 11 - 4, centerY + 13, {
        width: 8,
        align: "center",
      });
  }

  // Seal bottom text
  doc
    .font("Times-Roman")
    .fontSize(6.8)
    .fillColor("#A88D35")
    .text("C E R T I F I E D", centerX - 42, centerY + 31, {
      width: 84,
      align: "center",
    });

  // ===================================================
  // FINISH PDF
  // ===================================================

  doc.end();
};

// =====================================================
// CHECK CERTIFICATE COMPLETION
// =====================================================

const checkCourseCompletion = async (userId, courseId) => {
  const lectures = await Lecture.find({
    course: courseId,
  }).select("_id");

  if (!lectures.length) {
    return false;
  }

  const progress = await Progress.findOne({
    user: userId,
    course: courseId,
  });

  if (!progress) {
    return false;
  }

  const completedIds = new Set(
    (progress.completedLectures || []).map((item) =>
      String(item?._id || item)
    )
  );

  return lectures.every((lec) =>
    completedIds.has(String(lec._id))
  );
};

// =====================================================
// GENERATE CERTIFICATE
// POST /api/certificate/:courseId
// =====================================================

export const generateCertificate = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { courseId } = req.params;
    const { studentName } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first",
      });
    }

    const name = String(studentName || "").trim();

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid full name",
      });
    }

    const [user, course] = await Promise.all([
      User.findById(userId).select("name subscription"),
      Courses.findById(courseId),
    ]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    const isSubscribed = (user.subscription || []).some(
      (item) => String(item?._id || item) === String(courseId)
    );

    if (!isSubscribed) {
      return res.status(403).json({
        success: false,
        message: "You are not enrolled in this course",
      });
    }

    const completed = await checkCourseCompletion(
      userId,
      courseId
    );

    if (!completed) {
      return res.status(403).json({
        success: false,
        message: "Please complete all lectures first",
      });
    }

    let certificate = await Certificate.findOne({
      user: userId,
      course: courseId,
    });

    if (!certificate) {
      try {
        certificate = await Certificate.create({
          user: userId,
          course: courseId,
          studentName: name,
          courseName: course.title,
          certificateId: generateCertificateId(),
          issuedAt: new Date(),
        });
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }

        certificate = await Certificate.findOne({
          user: userId,
          course: courseId,
        });

        if (!certificate) {
          throw error;
        }
      }
    }

    return generateCertificatePDF({
      studentName: certificate.studentName,
      courseName: certificate.courseName,
      certificateId: certificate.certificateId,
      issuedAt: certificate.issuedAt,
      res,
    });
  } catch (error) {
    console.error("Generate Certificate Error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Unable to generate certificate",
      });
    }

    if (!res.writableEnded) {
      res.end();
    }
  }
};

// =====================================================
// GET EXISTING CERTIFICATE
// GET /api/certificate/:courseId
// =====================================================

export const getCertificate = async (req, res) => {
  try {
    const userId = getUserId(req);
    const { courseId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Please login first",
      });
    }

    const certificate = await Certificate.findOne({
      user: userId,
      course: courseId,
    });

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found",
      });
    }

    return generateCertificatePDF({
      studentName: certificate.studentName,
      courseName: certificate.courseName,
      certificateId: certificate.certificateId,
      issuedAt: certificate.issuedAt,
      res,
    });
  } catch (error) {
    console.error("Get Certificate Error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Unable to fetch certificate",
      });
    }

    if (!res.writableEnded) {
      res.end();
    }
  }
};

// =====================================================
// VERIFY CERTIFICATE
// GET /api/verify/:certificateId
// =====================================================

export const verifyCertificate = async (req, res) => {
  try {
    const { certificateId } = req.params;

    const certificate = await Certificate.findOne({
      certificateId,
    }).populate("user", "name");

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Invalid certificate",
      });
    }

    return res.status(200).json({
      success: true,
      certificate: {
        studentName: certificate.studentName,
        courseName: certificate.courseName,
        certificateId: certificate.certificateId,
        issuedAt: certificate.issuedAt,
        valid: true,
      },
    });
  } catch (error) {
    console.error("Verify Certificate Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify certificate",
    });
  }
};