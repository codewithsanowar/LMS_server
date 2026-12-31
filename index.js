import express from "express";
import dotenv from "dotenv";
import Razorpay from "razorpay";
import cors from "cors";

import progressRoutes from "./routes/progress.js";

dotenv.config();

export const instance = new Razorpay({
  key_id: process.env.Razorpay_key,
  key_secret: process.env.Razorpay_Secret,
});

const app = express();

const PORT = process.env.PORT;

app.get("/", (req, res) => {
  res.send("Server is running successfully!");
});

app.use("/uploads", express.static("uploads"));

// using mifflewares
import cors from "cors";

app.use(
  cors({
    origin: [
      "https://lms-fontend-592x-g8rwwfc75-sanowar-ali-s-projects.vercel.app",
      "http://localhost:5173",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "token"],
  })
);
app.use(express.json());

app.use(express.urlencoded({ extended: true }));

// importing routes
import userRoutes from "./routes/user.js";
import courseRoutes from "./routes/course.js";
import adminRoutes from "./routes/admin.js";
import connectDb from "./database/db.js";
import certificateRoutes from "./routes/certificateRoutes.js";

//using routes
app.use("/api", userRoutes);
app.use("/api", courseRoutes);
app.use("/api", adminRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api", adminRoutes);
app.use("/api", certificateRoutes)


app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  connectDb();
});
