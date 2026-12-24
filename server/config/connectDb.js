import mongoose from "mongoose";

const connectDb = async () => {
    const mongoUri = process.env.MONGO_URI || process.env.MONGO_URL;
    if (!mongoUri) throw new Error("MONGO_URI is required to connect to MongoDB.");
    await mongoose.connect(mongoUri);
    console.log("DataBase Connected");
    return mongoose.connection;
}

export default connectDb
