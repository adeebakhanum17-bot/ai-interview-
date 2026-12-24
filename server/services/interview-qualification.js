import JourneyAttempt from "../models/journey-attempt.model.js";
export const APTITUDE_QUALIFYING_SCORE = 20;
export const TECHNICAL_MIN_ATTEMPTS = 7;

export const isAptitudeQualified = (correctAnswers) => Number(correctAnswers) >= APTITUDE_QUALIFYING_SCORE;
export const isTechnicalQualified = (attemptedAnswers) => Number(attemptedAnswers) >= TECHNICAL_MIN_ATTEMPTS;
export const getInterviewQuestionCount = (mode) => mode === "Technical" ? 10 : mode === "HR" ? 5 : 0;
export const getWarningLimit = (mode) => mode === "Aptitude" ? 5 : mode === "HR" ? 1 : mode === "Technical" ? 2 : 0;
export const canAccessJourneyLevel = (journey, mode) => Boolean(journey) && (mode === "Technical" ? journey.currentLevel === "Technical" && journey.aptitude?.status === "Qualified" : mode === "HR" ? journey.currentLevel === "HR" && journey.technical?.status === "Qualified" : mode === "Aptitude" ? journey.currentLevel === "Aptitude" && !["Disqualified", "Completed"].includes(journey.status) : false);

const belongsToJourney = (interview, userId, journeyId) => Boolean(interview)
  && String(interview.userId) === String(userId)
  && String(interview.journeyId || interview._id) === String(journeyId)
  && interview.status === "completed";

export const canStartTechnical = (aptitude, userId, journeyId, role) => belongsToJourney(aptitude, userId, journeyId)
  && aptitude.mode === "Aptitude"
  && aptitude.qualificationStatus === "qualified"
  && String(aptitude.role).trim().toLowerCase() === String(role).trim().toLowerCase();

export const canStartHr = (aptitude, technical, userId, journeyId, role) => canStartTechnical(aptitude, userId, journeyId, role)
  && belongsToJourney(technical, userId, journeyId)
  && technical.mode === "Technical"
  && technical.qualificationStatus === "qualified"
  && String(technical.role).trim().toLowerCase() === String(role).trim().toLowerCase();

export const canAccessInterview = async (interview, InterviewModel = null) => {
  if (!interview || interview.mode === "Aptitude") return Boolean(interview);
  if (!interview.journeyId) return true;
  const journey = await JourneyAttempt.findOne({ _id: interview.journeyId, userId: interview.userId });
  if (journey) return canAccessJourneyLevel(journey, interview.mode);
  if (!InterviewModel) return false;
  const aptitude = await InterviewModel.findOne({ journeyId: interview.journeyId, userId: interview.userId, mode: "Aptitude" });
  if (!canStartTechnical(aptitude, interview.userId, interview.journeyId, interview.role)) return false;
  if (interview.mode === "Technical") return true;
  const technical = await InterviewModel.findOne({ journeyId: interview.journeyId, userId: interview.userId, mode: "Technical" });
  return canStartHr(aptitude, technical, interview.userId, interview.journeyId, interview.role);
};
