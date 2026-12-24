import mongoose from "mongoose";

const creditTransactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  transactionId: { type: String, required: true, unique: true },
  interviewAttemptId: { type: mongoose.Schema.Types.ObjectId, ref: "Interview", required: true, unique: true },
  creditsDeducted: { type: Number, required: true },
  previousBalance: { type: Number, required: true },
  newBalance: { type: Number, required: true },
  description: { type: String, required: true },
}, { timestamps: { createdAt: "transactionDate", updatedAt: false } });

export default mongoose.model("CreditTransaction", creditTransactionSchema);
