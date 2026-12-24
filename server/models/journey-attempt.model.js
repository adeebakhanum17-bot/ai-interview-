import mongoose from "mongoose";

const journeyLevelSchema = new mongoose.Schema({
  status: { type: String, default: "Locked" },
  interviewId: { type: mongoose.Schema.Types.ObjectId, ref: "Interview", default: null },
  score: { type: Number, default: null },
  correct: { type: Number, default: null },
  qualified: { type: Boolean, default: null },
  warningCount: { type: Number, default: 0 },
}, { _id: false });

const journeyAttemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  role: { type: String, default: "", maxlength: 120 },
  jobDescription: { type: String, default: "", maxlength: 12000 },
  companyName: { type: String, default: "", maxlength: 120 },
  resumeText: { type: String, default: "", maxlength: 12000 },
  currentLevel: { type: String, enum: ["Aptitude", "Technical", "HR", "Complete", "Failed"], default: "Aptitude" },
  status: { type: String, enum: ["Not Started", "In Progress", "Completed", "Disqualified"], default: "Not Started" },
  aptitude: { type: journeyLevelSchema, default: () => ({ status: "Not Started" }) },
  technical: { type: journeyLevelSchema, default: () => ({ status: "Locked" }) },
  hr: { type: journeyLevelSchema, default: () => ({ status: "Locked" }) },
  creditsDeducted: { type: Number, default: 0 },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.model("JourneyAttempt", journeyAttemptSchema);
