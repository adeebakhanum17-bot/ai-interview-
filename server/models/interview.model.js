import mongoose from "mongoose";

const questionsSchema = new mongoose.Schema({
     question: String,
  difficulty: String,
     topic: String,
  section: String,
  options: { type: [String], default: undefined },
  correctIndex: Number,
  timeLimit: Number,
  timeSpentSeconds: { type: Number, default: 0 },
  submittedAt: { type: Date, default: null },
  answer: String,
  feedback: String,
  score: { type: Number, default: 0 },
  confidence: { type: Number, default: 0 },
communication: { type: Number, default: 0 },
correctness: { type: Number, default: 0 },
  relevance: { type: Number, default: 0 },
  technicalDepth: { type: Number, default: 0 },
  completeness: { type: Number, default: 0 },
  answerScore: { type: Number, default: 0 },
})


const interviewSchema = new mongoose.Schema({
    userId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },
    journeyId: { type: mongoose.Schema.Types.ObjectId, index: true, default: null },
    role:{
        type:String,
        required:true
    },
    experience:{ type:String, default:"" },
    jobDescription: { type:String, default:"" },
    companyName: { type:String, default:"" },
    mode:{
        type:String,
        enum:["HR" ,"Technical", "Aptitude"],
        required:true
    },
    resumeText:{
     type:String
    },
    projects: [{ type: String }],
    skills: [{ type: String }],
    totalQuestions: { type: Number, default: 30 },
    adaptiveState: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        startingDifficulty: "Intermediate",
        currentDifficulty: "Intermediate",
        highestDifficulty: "Intermediate",
        scores: [],
        topicsCovered: [],
        strongAreas: [],
        weakAreas: [],
        performanceTrend: "Stable",
      },
    },
    dashboardAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    monitoringSummary: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    questions:[questionsSchema],

    finalScore: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ["Incompleted", "completed", "terminated"],
      default: "Incompleted",
    },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    durationSeconds: { type: Number, default: 0 },
    timeLimitSeconds: { type: Number, default: 1800 },
    warningCount: { type: Number, default: 0 },
    creditCharged: { type: Boolean, default: false },
    requestKey: { type: String, default: null },
    warningIncidents: { type: [String], default: [] },
    terminationReason: { type: String, default: "" },
    submissionStatus: { type: String, enum: ["pending", "submitted", "terminated"], default: "pending" },
    aptitudeResults: { type: mongoose.Schema.Types.Mixed, default: null },
    qualified: { type: Boolean, default: null },
    qualificationStatus: { type: String, enum: ["pending", "qualified", "disqualified"], default: "pending" },
    attemptedCount: { type: Number, default: 0 },
},{timestamps:true})

interviewSchema.index({ userId: 1, requestKey: 1 }, { unique: true, partialFilterExpression: { requestKey: { $type: "string" } } });

const Interview = mongoose.model("Interview" , interviewSchema)


export default Interview
