import multer from "multer";
import { randomUUID } from "node:crypto";
import { open, unlink } from "node:fs/promises";

const imageTypes = {
  "image/jpeg": { extension: ".jpg", matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: ".png", matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { extension: ".webp", matches: (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
  "image/gif": { extension: ".gif", matches: (bytes) => ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6)) }
};

const matchesImageSignature = async (file) => {
  const handle = await open(file.path, "r");
  try {
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return imageTypes[file.mimetype].matches(header.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/")
  },
  filename: (req, file, cb) => {
    cb(null, `${randomUUID()}${imageTypes[file.mimetype].extension}`)
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!imageTypes[file.mimetype]) {
      cb(new Error("Upload a JPEG, PNG, WebP, or GIF image."));
      return;
    }
    cb(null, true);
  }
});

const removeUploadedFiles = async (files) => {
  const cleanupErrors = [];
  for (const file of files) {
  try {
    await unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") cleanupErrors.push(error);
  }
  }
  return cleanupErrors[0];
};

const getUploadedFiles = (req) => [
  ...(req.files?.image || []),
  ...(req.files?.images || [])
];

export const uploadListingImages = (req, res, next) => {
  upload.fields([
  { name: "image", maxCount: 1 },
  { name: "images", maxCount: 5 }
  ])(req, res, async (error) => {
  if (error) {
    const status = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
      ? 413
      : 400;
    res.status(status).json({
      success: false,
      message: error.message || "The listing photos could not be uploaded."
    });
    return;
  }

  const files = getUploadedFiles(req);
  if (files.length > 5) {
    const cleanupError = await removeUploadedFiles(files);
    if (cleanupError) {
      next(cleanupError);
      return;
    }
    res.status(400).json({
      success: false,
      message: "Upload no more than five listing photos."
    });
    return;
  }

  for (const file of files) {
    try {
      if (await matchesImageSignature(file)) continue;
    } catch (validationError) {
      const cleanupError = await removeUploadedFiles(files);
      next(cleanupError || validationError);
      return;
    }

    const cleanupError = await removeUploadedFiles(files);
    if (cleanupError) {
      next(cleanupError);
      return;
    }
    res.status(400).json({
      success: false,
      message: "One of the uploaded files is not a supported image."
    });
    return;
  }

  next();
  });
};

export const uploadImage = (fieldName) => (req, res, next) => {
  upload.single(fieldName)(req, res, async (error) => {
    if (!error) {
      if (!req.file) {
        next();
        return;
      }

      let isSupportedImage;
      try {
        isSupportedImage = await matchesImageSignature(req.file);
      } catch (error) {
        try {
          await unlink(req.file.path);
        } catch (cleanupError) {
          next(cleanupError);
          return;
        }
        next(error);
        return;
      }

      if (!isSupportedImage) {
        try {
          await unlink(req.file.path);
        } catch (error) {
          next(error);
          return;
        }
        res.status(400).json({
          success: false,
          message: "The uploaded file is not a supported image."
        });
        return;
      }

      next();
      return;
    }

    const status = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
      ? 413
      : 400;
    res.status(status).json({
      success: false,
      message: error.message || "The image could not be uploaded."
    });
  });
};