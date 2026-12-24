import JourneyAttempt from "../models/journey-attempt.model.js";
import User from "../models/user.model.js";
import Interview from "../models/interview.model.js";

const averageQuestionMetric = (interview, key) => {
  const values = interview.questions.map((question) => Number(question[key]) || 0);
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)) : 0;
};

const toJourneyPayload = (journey) => ({
  journeyId: journey._id,
  role: journey.role,
  jobDescription: journey.jobDescription,
  companyName: journey.companyName,
  resumeText: journey.resumeText,
  currentLevel: journey.currentLevel,
  status: journey.status,
  createdAt: journey.createdAt,
  startedAt: journey.startedAt,
  completedAt: journey.completedAt,
  creditsDeducted: journey.creditsDeducted,
  levels: {
    aptitude: { ...journey.aptitude.toObject?.() ?? journey.aptitude, total: 30, duration: "30 minutes", qualification: "20 correct answers" },
    technical: { ...journey.technical.toObject?.() ?? journey.technical, total: 10, duration: "1 minute per question", qualification: "Existing technical criteria", warningLimit: 2 },
    hr: { ...journey.hr.toObject?.() ?? journey.hr, total: 5, duration: "1 minute per question", warningLimit: 1 },
  },
});

export const createJourney = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("credits");
    if (!user) return res.status(404).json({ message: "User not found." });
    if (user.credits < 50) return res.status(402).json({ message: "Insufficient Credits. A new journey requires 50 credits." });
    const journey = await JourneyAttempt.create({ userId: req.userId });
    return res.status(201).json(toJourneyPayload(journey));
  } catch (error) {
    console.error("Journey creation error:", error);
    return res.status(500).json({ message: "Could not create a journey attempt." });
  }
};

export const getJourney = async (req, res) => {
  try {
    const journey = await JourneyAttempt.findOne({ _id: req.params.id, userId: req.userId });
    if (!journey) return res.status(404).json({ message: "Journey not found." });
    return res.json(toJourneyPayload(journey));
  } catch (error) {
    return res.status(400).json({ message: "Invalid journey ID." });
  }
};

export const getJourneyHistory = async (req, res) => {
  try {
    const journeys = await JourneyAttempt.find({ userId: req.userId }).sort({ createdAt: -1 });
    return res.json(journeys.map(toJourneyPayload));
  } catch (error) {
    console.error("Journey history error:", error);
    return res.status(500).json({ message: "Could not load journey history." });
  }
};

export const getJourneyOverall = async (req, res) => {
  try {
    const journey = await JourneyAttempt.findOne({ _id: req.params.id, userId: req.userId, status: "Completed" });
    if (!journey || journey.currentLevel !== "Complete") return res.status(403).json({ message: "The overall dashboard is available after all three levels are complete." });
    const attempts = await Interview.find({ userId: req.userId, journeyId: journey._id, status: "completed" }).sort({ createdAt: 1 });
    const aptitude = attempts.find((item) => item.mode === "Aptitude");
    const technical = attempts.find((item) => item.mode === "Technical");
    const hr = attempts.find((item) => item.mode === "HR");
    if (!aptitude || !technical || !hr) return res.status(409).json({ message: "Journey result records are incomplete." });
    return res.json({ journeyId: journey._id, role: journey.role, status: journey.status, aptitude: { interviewId: aptitude._id, score: aptitude.finalScore, results: aptitude.aptitudeResults, qualificationStatus: aptitude.qualificationStatus }, technical: { interviewId: technical._id, score: technical.finalScore, attemptedCount: technical.attemptedCount, dashboardAnalysis: technical.dashboardAnalysis, qualificationStatus: technical.qualificationStatus }, hr: { interviewId: hr._id, score: hr.finalScore, attemptedCount: hr.attemptedCount, dashboardAnalysis: hr.dashboardAnalysis, qualificationStatus: hr.qualificationStatus, confidence: averageQuestionMetric(hr, "confidence"), communication: averageQuestionMetric(hr, "communication"), correctness: averageQuestionMetric(hr, "correctness"), relevance: averageQuestionMetric(hr, "relevance") } });
  } catch (error) {
    console.error("Journey overall dashboard error:", error);
    return res.status(500).json({ message: "Could not load the overall journey dashboard." });
  }
};
