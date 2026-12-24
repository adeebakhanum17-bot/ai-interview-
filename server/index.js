import express from "express"
import dotenv from "dotenv"
import dns from "node:dns";
import path from "node:path";
import { fileURLToPath } from "node:url";
import connectDb from "./config/connectDb.js"
import mongoose from "mongoose";
import cookieParser from "cookie-parser"
dotenv.config()
// Some Windows DNS forwarders reject Node's SRV lookups used by mongodb+srv.
// Keep the public resolver fallback local-only; Render should use its own DNS.
if (process.env.NODE_ENV !== "production") {
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
}
import cors from "cors"
import authRouter from "./routes/auth.route.js"
import userRouter from "./routes/user.route.js"
import interviewRouter from "./routes/interview.route.js"
import paymentRouter from "./routes/payment.route.js"
import journeyRouter from "./routes/journey.route.js"

const app = express()
const configuredOrigins = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => {
        try { return new URL(origin.includes("://") ? origin : `https://${origin}`).origin; }
        catch { return ""; }
    })
    .filter(Boolean);
const allowedOrigins = new Set([
    "http://localhost:5173",
    "http://localhost:4173",
    "http://localhost",
    "https://localhost",
    "capacitor://localhost",
    ...configuredOrigins,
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

app.get("/health", (_req, res) => {
    const databaseConnected = mongoose.connection.readyState === 1;
    return res.status(databaseConnected ? 200 : 503).json({ status: databaseConnected ? "ok" : "database-unavailable" });
});

app.use("/api/auth" , authRouter)
app.use("/api/user", userRouter)
app.use("/api/interview" , interviewRouter)
app.use("/api/payment" , paymentRouter)
app.use("/api/journey" , journeyRouter)

const clientDistPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client/dist");
app.use(express.static(clientDistPath));
app.use((req, res, next) => {
    if (req.method !== "GET" || req.path === "/api" || req.path.startsWith("/api/")) return next();
    return res.sendFile(path.join(clientDistPath, "index.html"), (error) => {
        if (error) next(error);
    });
});

const PORT = process.env.PORT || 8000
const startServer = async () => {
    try {
        await connectDb();
        app.listen(PORT, "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
    } catch (error) {
        console.error("Server startup failed:", error.message);
        await mongoose.disconnect().catch(() => {});
        process.exitCode = 1;
    }
};

startServer();
