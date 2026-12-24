import express from "express"
import { googleAuth, nativeGoogleAuth, logOut } from "../controllers/auth.controller.js"

const authRouter = express.Router()


authRouter.post("/google",googleAuth)
authRouter.post("/google-native",nativeGoogleAuth)
authRouter.get("/logout",logOut)


export default authRouter
