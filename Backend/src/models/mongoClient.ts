import mongoose from "mongoose";
import dotenv from 'dotenv';
dotenv.config()

export const connectMongo = async () => {
    if (mongoose.connection.readyState >= 1) return;

    try {
        await mongoose.connect(process.env.MONGO_URL!);
        console.log("MongoDB connected");
    } catch (err) {
        console.error(" Mongo connection error:", err);
        process.exit(1);
    }
}