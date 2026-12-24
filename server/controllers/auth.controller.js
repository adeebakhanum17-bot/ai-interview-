import genToken from "../config/token.js";
import User from "../models/user.model.js";
import { getFirebaseAdminAuth } from "../config/firebase-admin.js";
import { OAuth2Client } from "google-auth-library";

const googleOAuthClient = new OAuth2Client();

export const googleAuth = async (req, res) => {
  try {
    const { idToken, platform } = req.body;
    if (typeof idToken !== "string" || !idToken.trim()) {
      return res.status(401).json({ message: "A valid Google sign-in token is required." });
    }

    const identity = await getFirebaseAdminAuth().verifyIdToken(idToken.trim());
    const email = String(identity.email || "").trim().toLowerCase();
    if (!identity.uid || !email || identity.email_verified !== true) {
      return res.status(401).json({ message: "Google must verify the account email before sign-in." });
    }

    let user = await User.findOne({ $or: [{ firebaseUid: identity.uid }, { email }] });
    if (user?.firebaseUid && user.firebaseUid !== identity.uid) {
      return res.status(409).json({ message: "This email is already linked to a different sign-in identity." });
    }
    if (!user) {
      user = await User.create({
        firebaseUid: identity.uid,
        name: String(identity.name || email.split("@")[0]).slice(0, 120),
        email,
        credits: 500,
      });
    } else {
      user.firebaseUid = identity.uid;
      user.email = email;
      if (identity.name) user.name = String(identity.name).slice(0, 120);
      await user.save();
    }

    const accessToken = await genToken(user._id);
    if (!accessToken) return res.status(500).json({ message: "Could not create a login session." });

    res.cookie("token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    const publicUser = user.toObject();
    delete publicUser.firebaseUid;
    if (platform === "native") return res.status(200).json({ user: publicUser, accessToken });
    return res.status(200).json(publicUser);
  } catch (error) {
    console.error("Google auth error:", error.message);
    return res.status(401).json({ message: "Google sign-in could not be verified. Please try again." });
  }
};

export const nativeGoogleAuth = async (req, res) => {
  try {
    const idToken = typeof req.body.idToken === "string" ? req.body.idToken.trim() : "";
    const audience = process.env.GOOGLE_WEB_CLIENT_ID;
    if (!audience) return res.status(503).json({ message: "Native Google sign-in is not configured on the server." });
    if (!idToken) return res.status(401).json({ message: "A valid Google sign-in token is required." });

    const ticket = await googleOAuthClient.verifyIdToken({ idToken, audience });
    const identity = ticket.getPayload();
    const email = String(identity?.email || "").trim().toLowerCase();
    const subject = String(identity?.sub || "");
    if (!subject || !email || identity?.email_verified !== true) {
      return res.status(401).json({ message: "Google must verify the account email before sign-in." });
    }

    let user = await User.findOne({ $or: [{ googleSub: subject }, { email }] });
    if (user?.googleSub && user.googleSub !== subject) {
      return res.status(409).json({ message: "This email is already linked to a different Google account." });
    }
    if (!user) {
      user = await User.create({ googleSub: subject, name: String(identity?.name || email.split("@")[0]).slice(0, 120), email, credits: 500 });
    } else {
      user.googleSub = subject;
      user.email = email;
      if (identity?.name) user.name = String(identity.name).slice(0, 120);
      await user.save();
    }

    const accessToken = await genToken(user._id);
    if (!accessToken) return res.status(500).json({ message: "Could not create a login session." });
    res.cookie("token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    const publicUser = user.toObject();
    delete publicUser.firebaseUid;
    delete publicUser.googleSub;
    return res.status(200).json({ user: publicUser, accessToken });
  } catch (error) {
    console.error("Native Google auth error:", error.message);
    return res.status(401).json({ message: "Google sign-in could not be verified. Please try again." });
  }
};

export const logOut = async (_req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
  return res.status(200).json({ message: "Logged out successfully." });
};
