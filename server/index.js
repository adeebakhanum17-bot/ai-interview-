import express from "express"
import dotenv from "dotenv"
import dns from "node:dns";
import connectDb from "./config/connectDb.js"
import cookieParser from "cookie-parser"
dotenv.config()
import cors from "cors"
import authRouter from "./routes/auth.route.js"
import userRouter from "./routes/user.route.js"
import interviewRouter from "./routes/interview.route.js"
import paymentRouter from "./routes/payment.route.js"
import journeyRouter from "./routes/journey.route.js"

const app = express()
const allowedOrigins = new Set([
    "http://localhost:5173",
    "http://localhost:4173",
    "http://localhost",
    "https://localhost",
    "capacitor://localhost",
    ...(process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean),
])
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) return callback(null, true)
        return callback(new Error("This application origin is not allowed."))
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
}))



app.use(express.json())
app.use(cookieParser())

app.use("/api/auth" , authRouter)
app.use("/api/user", userRouter)
app.use("/api/interview" , interviewRouter)
app.use("/api/payment" , paymentRouter)
app.use("/api/journey" , journeyRouter)

const PORT = process.env.PORT || 6000
app.listen(PORT , ()=>{
    console.log(`Server running on port ${PORT}`)
    connectDb()
})

dns.setServers(["1.1.1.1", "8.8.8.8"]);
