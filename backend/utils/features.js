import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { v4 as uuid } from "uuid";
import { v2 as cloudinary } from "cloudinary";
import { getBase64, getSockets } from "../lib/helper.js";

const cookieOptions = {
  maxAge: 15 * 24 * 60 * 60 * 1000,
  sameSite: process.env.NODE_ENV === "DEVELOPMENT" ? "lax" : "none",
  httpOnly: true,
  secure: process.env.NODE_ENV === "DEVELOPMENT" ? false : true,
};

const connectDB = (uri) => {
  mongoose
    .connect(uri, { dbName: "Chattu" })
    .then((data) => console.log(`Connected to DB: ${data.connection.host}`))
    .catch((err) => {
      throw err;
    });
};

const sendToken = (res, user, code, message) => {
  const token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);

  return res.status(code).cookie("chattu-token", token, cookieOptions).json({
    success: true,
    user,
    message,
  });
};

const emitEvent = (req, event, users, data) => {
  const io = req.app.get("io");
  const usersSocket = getSockets(users);
  io.to(usersSocket).emit(event, data);
};

const uploadFilesToCloudinary = async (files = []) => {
  // If Cloudinary keys are not provided or empty, return default working avatar URLs
  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    return files.map((file, idx) => ({
      public_id: uuid(),
      url: `https://api.dicebear.com/7.x/bottts/svg?seed=${uuid()}`,
    }));
  }

  const uploadPromises = files.map((file) => {
    return new Promise((resolve) => {
      cloudinary.uploader.upload(
        getBase64(file),
        {
          resource_type: "auto",
          public_id: uuid(),
        },
        (error, result) => {
          if (error) {
            return resolve({
              public_id: uuid(),
              secure_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${uuid()}`,
            });
          }
          resolve(result);
        }
      );
    });
  });

  try {
    const results = await Promise.all(uploadPromises);

    const formattedResults = results.map((result) => ({
      public_id: result.public_id,
      url: result.secure_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${uuid()}`,
    }));
    return formattedResults;
  } catch (err) {
    return files.map(() => ({
      public_id: uuid(),
      url: `https://api.dicebear.com/7.x/bottts/svg?seed=${uuid()}`,
    }));
  }
};

const deletFilesFromCloudinary = async (public_ids) => {
  // Delete files from cloudinary
};

export {
  connectDB,
  sendToken,
  cookieOptions,
  emitEvent,
  deletFilesFromCloudinary,
  uploadFilesToCloudinary,
};
