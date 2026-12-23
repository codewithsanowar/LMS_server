
import multer from "multer";
import { v4 as uuid } from "uuid";
import path from "path";
import fs from "fs";

const uploadDir = "uploads";

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination(req, file, cb) {
        cb(null, uploadDir);
    },

    filename(req, file, cb) {
        cb(null, `${uuid()}${path.extname(file.originalname)}`);
    }
});

const upload = multer({ storage });

export const uploadFiles = upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 }
]);

export const uploadImage = upload.single("image");
export const uploadVideo = upload.single("video");
