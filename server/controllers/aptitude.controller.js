import Interview from "../models/interview.model.js";
import User from "../models/user.model.js";
import JourneyAttempt from "../models/journey-attempt.model.js";
import { chargeInterviewAttempt } from "../services/credits.js";
import { askAi } from "../services/openRouter.service.js";
import { canAccessInterview, getWarningLimit, isAptitudeQualified, isTechnicalQualified } from "../services/interview-qualification.js";

const questionBank = [
  { section: "Quantitative Aptitude", topic: "Percentage", difficulty: "Easy", question: "What is 25% of 240?", options: ["40", "50", "60", "80"], correctIndex: 2 },
  { section: "Quantitative Aptitude", topic: "Profit and Loss", difficulty: "Easy", question: "An item bought for â‚¹800 is sold for â‚¹920. What is the profit percentage?", options: ["10%", "12%", "15%", "20%"], correctIndex: 2 },
  { section: "Quantitative Aptitude", topic: "Ratio and Proportion", difficulty: "Easy", question: "Two quantities are in the ratio 3:5 and total 64. What is the smaller quantity?", options: ["18", "24", "32", "40"], correctIndex: 1 },
  { section: "Quantitative Aptitude", topic: "Average", difficulty: "Medium", question: "The average of 12, 18, 20 and x is 19. What is x?", options: ["24", "25", "26", "28"], correctIndex: 2 },
  { section: "Quantitative Aptitude", topic: "Time and Work", difficulty: "Medium", question: "A can finish a task in 12 days and B in 18 days. How many days do they need working together?", options: ["6", "7.2", "8", "9"], correctIndex: 1 },
  { section: "Quantitative Aptitude", topic: "Speed, Time and Distance", difficulty: "Difficult", question: "A 180 m train passes a pole in 9 seconds. What is its speed in km/h?", options: ["60", "68", "72", "80"], correctIndex: 2 },
  { section: "Logical Reasoning", topic: "Number Series", difficulty: "Easy", question: "What number comes next: 3, 8, 15, 24, 35, ?", options: ["44", "46", "48", "50"], correctIndex: 2 },
  { section: "Logical Reasoning", topic: "Coding and Decoding", difficulty: "Easy", question: "If CAT is coded as DBU by shifting each letter forward once, how is DOG coded?", options: ["EPH", "EOG", "FPH", "DPH"], correctIndex: 0 },
  { section: "Logical Reasoning", topic: "Blood Relations", difficulty: "Medium", question: "Mira says, â€˜He is the son of my mother's only daughter.â€™ How is the boy related to Mira?", options: ["Brother", "Nephew", "Son", "Cousin"], correctIndex: 2 },
  { section: "Logical Reasoning", topic: "Direction Sense", difficulty: "Medium", question: "A person walks 4 km north, 3 km east, then 4 km south. Where are they from the start?", options: ["3 km east", "3 km west", "4 km north", "5 km east"], correctIndex: 0 },
  { section: "Logical Reasoning", topic: "Seating Arrangement", difficulty: "Difficult", question: "P, Q and R sit in a row. P is not at an end, and Q is to the left of P. Who sits in the middle?", options: ["P", "Q", "R", "Cannot be determined"], correctIndex: 0 },
  { section: "Verbal Ability", topic: "Grammar", difficulty: "Easy", question: "Choose the grammatically correct sentence.", options: ["She have completed the task.", "She has completed the task.", "She is complete the task.", "She completing the task."], correctIndex: 1 },
  { section: "Verbal Ability", topic: "Synonyms and Antonyms", difficulty: "Easy", question: "Choose the closest synonym for â€˜conciseâ€™. ", options: ["Brief", "Unclear", "Detailed", "Informal"], correctIndex: 0 },
  { section: "Verbal Ability", topic: "Sentence Correction", difficulty: "Medium", question: "Choose the best correction: â€˜Neither of the solutions are suitable.â€™", options: ["Neither solutions is suitable.", "Neither of the solutions is suitable.", "Neither of solutions are suitable.", "No correction needed."], correctIndex: 1 },
  { section: "Verbal Ability", topic: "Reading Comprehension", difficulty: "Difficult", question: "A team introduced code reviews. Defects found after release fell, while review time rose slightly. What is the best conclusion?", options: ["Reviews prevented every defect.", "Reviews may reduce escaped defects at a small time cost.", "Review time caused defects.", "The team became smaller."], correctIndex: 1 },
  { section: "Technical Aptitude", topic: "Python Basics", difficulty: "Easy", question: "Which keyword defines a function in Python?", options: ["func", "define", "def", "function"], correctIndex: 2 },
  { section: "Technical Aptitude", topic: "Output Prediction", difficulty: "Medium", question: "What does Python print: print(2 ** 3 ** 2)?", options: ["64", "512", "36", "An error"], correctIndex: 1 },
  { section: "Technical Aptitude", topic: "Data Types and Operators", difficulty: "Medium", question: "In JavaScript, what is the result of typeof null?", options: ["null", "undefined", "object", "boolean"], correctIndex: 2 },
  { section: "Technical Aptitude", topic: "Basic SQL", difficulty: "Medium", question: "Which SQL clause filters rows before grouping?", options: ["HAVING", "WHERE", "ORDER BY", "JOIN"], correctIndex: 1 },
  { section: "Technical Aptitude", topic: "HTML, CSS and JavaScript Fundamentals", difficulty: "Difficult", question: "Which statement about CSS class selectors is correct?", options: ["They begin with #.", "They begin with ..", "They use @.", "They require an HTML id."], correctIndex: 1 },
  { section: "Quantitative Aptitude", topic: "Simple Interest", difficulty: "Easy", question: "What simple interest is earned on 2,000 at 5% per year for two years?", options: ["100", "200", "250", "400"], correctIndex: 1 },
  { section: "Quantitative Aptitude", topic: "Probability", difficulty: "Medium", question: "A fair six-sided die is rolled once. What is the probability of rolling a number greater than four?", options: ["1/3", "1/2", "2/3", "5/6"], correctIndex: 0 },
  { section: "Quantitative Aptitude", topic: "Ratio and Proportion", difficulty: "Medium", question: "Two values are in the ratio 4:7 and sum to 55. What is the smaller value?", options: ["15", "20", "25", "35"], correctIndex: 1 },
  { section: "Logical Reasoning", topic: "Number Series", difficulty: "Medium", question: "What number comes next in this sequence: 2, 6, 12, 20, 30, ?", options: ["40", "41", "42", "44"], correctIndex: 2 },
  { section: "Logical Reasoning", topic: "Logical Deduction", difficulty: "Difficult", question: "All analysts use dashboards, and some dashboard users are designers. What conclusion necessarily follows?", options: ["All analysts are designers.", "Some designers are analysts.", "No analyst is a designer.", "No definite relationship between analysts and designers follows."], correctIndex: 3 },
  { section: "Logical Reasoning", topic: "Coding and Decoding", difficulty: "Medium", question: "If each letter shifts forward one place, how is CHAIR written using the same rule?", options: ["DIBJS", "DIBIR", "BGZHQ", "DICJS"], correctIndex: 0 },
  { section: "Verbal Ability", topic: "Analogies", difficulty: "Easy", question: "Complete the analogy: author is to book as composer is to which creation?", options: ["Canvas", "Symphony", "Sculpture", "Blueprint"], correctIndex: 1 },
  { section: "Verbal Ability", topic: "Sentence Completion", difficulty: "Medium", question: "Choose the best connector: The proposal was expensive; ____, the team approved it because benefits were substantial.", options: ["therefore", "however", "for example", "similarly"], correctIndex: 1 },
  { section: "Technical Aptitude", topic: "Computer Networks", difficulty: "Medium", question: "Which HTTP method is commonly used to retrieve a resource without changing it?", options: ["POST", "PATCH", "GET", "CONNECT"], correctIndex: 2 },
  { section: "Technical Aptitude", topic: "Data Structures", difficulty: "Easy", question: "Which data structure processes items in the same order they were added?", options: ["Stack", "Queue", "Tree", "Graph"], correctIndex: 1 },
];

const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);
const toPublicQuestion = ({ correctIndex, ...question }) => question;

export const startAptitude = async (req, res) => {
  try {
    const role = String(req.body.role || "").trim();
    const journeyId = req.body.journeyId || null;
    let journey = null;
    if (journeyId) {
      if (!/^[a-f\d]{24}$/i.test(String(journeyId))) return res.status(400).json({ message: "Invalid journey ID." });
      journey = await JourneyAttempt.findOne({ _id: journeyId, userId: req.userId });
      if (!journey) return res.status(404).json({ message: "Journey not found." });
      if (journey.currentLevel !== "Aptitude" || ["Disqualified", "Completed"].includes(journey.status)) return res.status(403).json({ message: "Aptitude is not available for this journey." });
      if (journey.aptitude.interviewId) {
        const existing = await Interview.findOne({ _id: journey.aptitude.interviewId, userId: req.userId, mode: "Aptitude" });
        if (existing) {
          const user = await User.findById(req.userId).select("credits");
          return res.json({ interviewId: existing._id, journeyId, mode: "Aptitude", role: existing.role, experience: existing.experience, resumeText: existing.resumeText, projects: existing.projects, skills: existing.skills, companyName: existing.companyName, startedAt: existing.startedAt, creditsLeft: user?.credits, questions: existing.questions.map(toPublicQuestion), totalQuestions: existing.totalQuestions, timeLimitSeconds: existing.timeLimitSeconds, status: existing.status });
        }
      }
    }
    const requestKey = String(req.body.requestKey || "").slice(0, 100);
    if (!requestKey) return res.status(400).json({ message: "A start request key is required." });
    const existingAttempt = await Interview.findOne({ userId: req.userId, requestKey });
    if (existingAttempt) {
      const user = await User.findById(req.userId).select("credits");
      return res.json({ interviewId: existingAttempt._id, journeyId: existingAttempt.journeyId, mode: "Aptitude", role: existingAttempt.role, experience: existingAttempt.experience, resumeText: existingAttempt.resumeText, projects: existingAttempt.projects, skills: existingAttempt.skills, companyName: existingAttempt.companyName, startedAt: existingAttempt.startedAt, creditsLeft: user?.credits, questions: existingAttempt.questions.map(toPublicQuestion), totalQuestions: existingAttempt.totalQuestions, timeLimitSeconds: existingAttempt.timeLimitSeconds });
    }
    const jobDescription = String(req.body.jobDescription || "").trim();
    const companyName = String(req.body.companyName || "").trim();
    const experience = String(req.body.experience || "").trim();
    const resumeText = String(req.body.resumeText || "").slice(0, 12000);
    const projects = Array.isArray(req.body.projects) ? req.body.projects.filter((item) => typeof item === "string").slice(0, 30) : [];
    const skills = Array.isArray(req.body.skills) ? req.body.skills.filter((item) => typeof item === "string").slice(0, 50) : [];
    if (!role) return res.status(400).json({ message: "Role is required." });
    if (role.length > 120 || jobDescription.length > 12000 || companyName.length > 120) return res.status(400).json({ message: "One or more setup fields exceed the allowed length." });

    let generatedQuestions = [];
    try {
      const response = await askAi([
        { role: "system", content: "Create exactly 30 unique aptitude assessment MCQs as strict JSON: {\"questions\":[{\"section\":string,\"topic\":string,\"difficulty\":\"Easy|Medium|Difficult\",\"question\":string,\"options\":[four strings],\"correctIndex\":integer 0-3}]}. Cover quantitative reasoning, logic, verbal reasoning, and role-relevant aptitude. Every correctIndex must point to the correct option. No markdown or extra text." },
        { role: "user", content: JSON.stringify({ role, jobDescription: jobDescription || "Not provided", companyName: companyName || "Not provided" }) },
      ], { timeout: 2500 });
      const cleaned = String(response || "").replace(/```json|```/gi, "").trim();
      const parsed = JSON.parse(cleaned);
      generatedQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
    } catch (error) {
      console.error("Role-specific Aptitude generation unavailable; using built-in bank:", error);
    }
    const generatedIsValid = generatedQuestions.length === 30
      && generatedQuestions.every((q) => typeof q.question === "string" && q.question.trim() && typeof q.topic === "string" && q.topic.trim() && typeof q.section === "string" && q.section.trim() && ["Easy", "Medium", "Difficult"].includes(q.difficulty) && Array.isArray(q.options) && q.options.length === 4 && q.options.every((option) => typeof option === "string" && option.trim()) && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
    const sourceQuestions = generatedIsValid ? generatedQuestions : shuffle(questionBank);
    const questions = sourceQuestions.map((q) => {
      const contextTerms = {
        "Python Basics": /python/i,
        "Output Prediction": /python|javascript|java|programming/i,
        "Data Types and Operators": /python|javascript|java|data|programming/i,
        "Basic SQL": /sql|database|data engineer|backend/i,
        "HTML, CSS and JavaScript Fundamentals": /html|css|javascript|frontend|web/i,
      };
      const relevantContext = q.section === "Technical Aptitude"
        ? jobDescription.match(contextTerms[q.topic] || /$a/)?.[0]
        : null;
      const contextualQuestion = q.section === "Technical Aptitude"
        ? `For the ${role} role${companyName ? ` at ${companyName}` : ""}${relevantContext ? `, with ${relevantContext} mentioned in the job description` : ""}: ${q.question}`
        : q.question;
      return {
      question: contextualQuestion, topic: q.topic, section: q.section, difficulty: q.difficulty,
      options: q.options, correctIndex: q.correctIndex, timeLimit: 60,
    };
    });
    const totalQuestions = questions.length;
    const timeLimitSeconds = 1800;
    if (totalQuestions !== 30) throw new Error("The aptitude question bank must contain exactly 30 questions.");
    const interview = await Interview.create({
      userId: req.userId, journeyId: journey?._id || null, role, experience, resumeText, projects, skills, mode: "Aptitude", jobDescription, companyName,
      totalQuestions, questions, timeLimitSeconds, startedAt: new Date(), requestKey,
    });
    if (journey) {
      journey.role = role;
      journey.jobDescription = jobDescription;
      journey.companyName = companyName;
      journey.aptitude.status = "In Progress";
      journey.aptitude.interviewId = interview._id;
      journey.aptitude.warningCount = 0;
      journey.status = "In Progress";
      journey.startedAt = journey.startedAt || new Date();
      await journey.save();
    }
    const debit = await chargeInterviewAttempt(interview);
    if (debit.insufficient) {
      await Interview.deleteOne({ _id: interview._id });
      if (journey) {
        journey.aptitude.status = "Not Started";
        journey.aptitude.interviewId = null;
        journey.status = "Not Started";
        await journey.save();
      }
      return res.status(402).json({ message: "Insufficient Credits. Starting an interview requires 50 credits." });
    }
    if (journey) {
      journey.creditsDeducted = 50;
      await journey.save();
    }
    return res.status(201).json({
      interviewId: interview._id, journeyId: interview.journeyId, mode: "Aptitude", role, experience, resumeText, projects, skills, companyName,
      startedAt: interview.startedAt, creditsLeft: debit.creditsLeft,
      questions: questions.map(toPublicQuestion), totalQuestions, timeLimitSeconds,
    });
  } catch (error) {
    console.error("Aptitude start error:", error);
    if (error.code === 11000 && req.body.requestKey) {
      const existingAttempt = await Interview.findOne({ userId: req.userId, requestKey: req.body.requestKey });
      const user = await User.findById(req.userId).select("credits");
      if (existingAttempt) return res.json({ interviewId: existingAttempt._id, journeyId: existingAttempt.journeyId, mode: "Aptitude", role: existingAttempt.role, experience: existingAttempt.experience, resumeText: existingAttempt.resumeText, projects: existingAttempt.projects, skills: existingAttempt.skills, companyName: existingAttempt.companyName, startedAt: existingAttempt.startedAt, creditsLeft: user?.credits, questions: existingAttempt.questions.map(toPublicQuestion), totalQuestions: existingAttempt.totalQuestions, timeLimitSeconds: existingAttempt.timeLimitSeconds });
    }
    return res.status(500).json({ message: "Could not start the aptitude assessment." });
  }
};

const buildResults = (interview) => {
  const questions = interview.questions;
  const attempted = questions.filter((q) => String(q.answer || "").trim());
  const correct = attempted.filter((q) => Number(q.answer) === q.correctIndex).length;
  const sections = [...new Set(questions.map((q) => q.section))].map((section) => {
    const items = questions.filter((q) => q.section === section);
    const sectionCorrect = items.filter((q) => String(q.answer || "").trim() && Number(q.answer) === q.correctIndex).length;
    return { section, total: items.length, correct: sectionCorrect, attempted: items.filter((q) => String(q.answer || "").trim()).length, score: sectionCorrect };
  });
  const accuracy = attempted.length ? Math.round((correct / attempted.length) * 100) : 0;
  const topics = [...new Set(questions.map((q) => q.topic))].map((topic) => {
    const items = questions.filter((q) => q.topic === topic);
    const topicCorrect = items.filter((q) => String(q.answer || "").trim() && Number(q.answer) === q.correctIndex).length;
    return { topic, total: items.length, correct: topicCorrect, percentage: items.length ? Math.round((topicCorrect / items.length) * 100) : 0 };
  });
  const strongest = [...sections].sort((a, b) => b.score / b.total - a.score / a.total)[0];
  const weakest = [...sections].sort((a, b) => a.score / a.total - b.score / b.total)[0];
  const summary = attempted.length === 0
    ? "No questions were attempted. Try the assessment again to get a section-by-section performance summary."
    : `You answered ${correct} of ${questions.length} correctly (${accuracy}% accuracy). ${strongest?.score ? `${strongest.section} was your strongest section.` : "Review the fundamentals across all sections."} Focus next on ${weakest?.section || "all sections"}.`;
  return {
    totalQuestions: questions.length, attempted: attempted.length, correct, incorrect: attempted.length - correct,
    unanswered: questions.length - attempted.length, totalScore: correct, accuracy,
    performancePercentage: questions.length ? Math.round((correct / questions.length) * 100) : 0,
    timeTakenSeconds: interview.durationSeconds,
    averageTimePerQuestionSeconds: questions.length ? Math.round(interview.durationSeconds / questions.length) : 0,
    questionTimeDetails: questions.map((q, index) => ({ questionNumber: index + 1, seconds: Number(q.timeSpentSeconds) || 0 })),
    topics,
    strongTopics: topics.filter((item) => item.percentage >= 70).map((item) => item.topic),
    weakTopics: topics.filter((item) => item.percentage < 70).map((item) => item.topic),
    incorrectQuestions: questions.map((q, index) => ({ q, index })).filter(({ q }) => String(q.answer || "").trim() && Number(q.answer) !== q.correctIndex).map(({ q, index }) => ({ questionNumber: index + 1, question: q.question, topic: q.topic, yourAnswer: q.options[Number(q.answer)], correctAnswer: q.options[q.correctIndex] })),
    summary,
    sections,
  };
};

export const saveAptitudeAnswers = async (req, res) => {
  try {
    const { interviewId, answers } = req.body;
    if (!Array.isArray(answers) || answers.length > 30) return res.status(400).json({ message: "Answers must be an array of at most 30 responses." });
    const interview = await Interview.findOne({ _id: interviewId, userId: req.userId, mode: "Aptitude" });
    if (!interview) return res.status(404).json({ message: "Assessment not found." });
    if (interview.status !== "Incompleted" || interview.submissionStatus !== "pending") return res.status(409).json({ message: "This assessment has already ended." });
    if (Date.now() > interview.startedAt.getTime() + interview.timeLimitSeconds * 1000 + 5000) return res.status(409).json({ message: "The assessment time has expired." });
    answers.forEach(({ questionIndex, answer, timeSpentSeconds }) => {
      if (!Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= interview.questions.length) return;
      interview.questions[questionIndex].answer = answer === null || answer === undefined ? "" : String(answer);
      if (Number.isFinite(Number(timeSpentSeconds))) interview.questions[questionIndex].timeSpentSeconds = Math.max(0, Math.min(1800, Number(timeSpentSeconds)));
    });
    await interview.save();
    return res.json({ saved: true });
  } catch (error) {
    console.error("Aptitude answer save error:", error);
    return res.status(500).json({ message: "Could not save assessment answers." });
  }
};

export const resumeAptitude = async (req, res) => {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.userId, mode: "Aptitude" });
  if (!interview) return res.status(404).json({ message: "Assessment not found." });
  return res.json({
    interviewId: interview._id, journeyId: interview.journeyId || interview._id, role: interview.role, experience: interview.experience, resumeText: interview.resumeText, projects: interview.projects, skills: interview.skills, startedAt: interview.startedAt,
    totalQuestions: interview.totalQuestions, timeLimitSeconds: interview.timeLimitSeconds, status: interview.status,
    warningCount: interview.warningCount, qualified: interview.qualified, qualificationStatus: interview.qualificationStatus,
    questions: interview.questions.map(({ question, topic, section, difficulty, options, answer, timeSpentSeconds }) => ({ question, topic, section, difficulty, options, answer: answer || "", timeSpentSeconds })),
    aptitudeResults: interview.aptitudeResults,
  });
};

export const finishAptitude = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.body.interviewId, userId: req.userId, mode: "Aptitude" });
    if (!interview) return res.status(404).json({ message: "Assessment not found." });
    if (interview.status === "completed") return res.json({ interviewId: interview._id, journeyId: interview.journeyId || interview._id, role: interview.role, experience: interview.experience, resumeText: interview.resumeText, projects: interview.projects, skills: interview.skills, jobDescription: interview.jobDescription, companyName: interview.companyName, qualified: interview.qualified, qualificationStatus: interview.qualificationStatus, aptitudeResults: interview.aptitudeResults, questions: interview.questions.map(({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds }) => ({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds })) });
    if (interview.status !== "Incompleted" || interview.submissionStatus !== "pending") return res.status(409).json({ message: "This assessment has already ended." });
    if (!interview.startedAt) return res.status(409).json({ message: "Assessment start time is missing. Please reopen Interview Setup." });
    const deadline = interview.startedAt.getTime() + interview.timeLimitSeconds * 1000;
    if (req.body.autoSubmit && Date.now() < deadline) return res.status(409).json({ message: "The assessment timer has not expired yet." });
    if (!req.body.autoSubmit && Date.now() > deadline + 5000) return res.status(409).json({ message: "The assessment time has expired." });
    if (Array.isArray(req.body.answers)) {
      if (req.body.answers.length > 30) return res.status(400).json({ message: "Too many answers." });
      req.body.answers.forEach(({ questionIndex, answer, timeSpentSeconds }) => {
        if (Number.isInteger(questionIndex) && questionIndex >= 0 && questionIndex < interview.questions.length) {
          interview.questions[questionIndex].answer = answer === null || answer === undefined ? "" : String(answer);
          if (Number.isFinite(Number(timeSpentSeconds))) interview.questions[questionIndex].timeSpentSeconds = Math.max(0, Math.min(1800, Number(timeSpentSeconds)));
        }
      });
    }
    interview.durationSeconds = Math.max(0, Math.min(interview.timeLimitSeconds, Math.floor((Date.now() - interview.startedAt.getTime()) / 1000)));
    interview.aptitudeResults = buildResults(interview);
    interview.finalScore = interview.aptitudeResults.totalScore;
    interview.attemptedCount = interview.aptitudeResults.attempted;
    interview.qualified = isAptitudeQualified(interview.aptitudeResults.correct);
    interview.qualificationStatus = interview.qualified ? "qualified" : "disqualified";
    interview.status = "completed";
    interview.submissionStatus = "submitted";
    interview.endedAt = new Date();
    await interview.save();
    if (interview.journeyId) {
      await JourneyAttempt.updateOne({ _id: interview.journeyId, userId: req.userId }, {
        $set: {
          "aptitude.status": interview.qualified ? "Qualified" : "Disqualified",
          "aptitude.interviewId": interview._id,
          "aptitude.score": interview.aptitudeResults.totalScore,
          "aptitude.correct": interview.aptitudeResults.correct,
          "aptitude.warningCount": interview.warningCount,
          currentLevel: interview.qualified ? "Technical" : "Failed",
          status: interview.qualified ? "In Progress" : "Disqualified",
          "technical.status": interview.qualified ? "Start Available" : "Locked",
        },
      });
    }
    try {
      const advice = await askAi([
        { role: "system", content: "Give three practical, encouraging aptitude practice suggestions based only on the supplied section scores. Return only a JSON array of short strings." },
        { role: "user", content: JSON.stringify(interview.aptitudeResults.sections.map(({ section, total, score }) => ({ section, total, score }))) },
      ]);
      const cleanedAdvice = String(advice || "").replace(/```json|```/gi, "").trim();
      const recommendations = JSON.parse(cleanedAdvice);
      if (Array.isArray(recommendations)) {
        interview.aptitudeResults.recommendations = recommendations.filter((item) => typeof item === "string").slice(0, 3);
        await interview.save();
      }
    } catch (error) { console.error("Aptitude recommendations unavailable:", error); }
    return res.json({ interviewId: interview._id, journeyId: interview.journeyId || interview._id, role: interview.role, experience: interview.experience, resumeText: interview.resumeText, projects: interview.projects, skills: interview.skills, jobDescription: interview.jobDescription, companyName: interview.companyName, qualified: interview.qualified, qualificationStatus: interview.qualificationStatus, aptitudeResults: interview.aptitudeResults, questions: interview.questions.map(({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds }) => ({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds })) });
  } catch (error) {
    console.error("Aptitude finish error:", error);
    return res.status(500).json({ message: "Could not submit the aptitude assessment." });
  }
};

export const recordWarning = async (req, res) => {
  try {
    const { interviewId, incidentId, answers, questionIndex, answer } = req.body;
    if (!incidentId || String(incidentId).length > 100) return res.status(400).json({ message: "A warning incident ID is required." });
    const interview = await Interview.findOne({ _id: interviewId, userId: req.userId });
    if (!interview) return res.status(404).json({ message: "Assessment not found." });
    if (interview.mode !== "Aptitude" && !await canAccessInterview(interview, Interview)) return res.status(403).json({ message: "This interview level is locked until the previous level is qualified." });
    if (interview.status !== "Incompleted") return res.status(409).json({ message: "This assessment has already ended." });
    if ((interview.warningIncidents || []).includes(incidentId)) return res.json({ warningCount: interview.warningCount, duplicate: true, terminated: interview.status === "terminated" });
    if (interview.mode === "Aptitude" && Array.isArray(answers)) {
      if (answers.length > 30) return res.status(400).json({ message: "Too many answers in warning checkpoint." });
      answers.forEach((item) => {
        if (Number.isInteger(item?.questionIndex) && item.questionIndex >= 0 && item.questionIndex < interview.questions.length) {
          interview.questions[item.questionIndex].answer = item.answer === null || item.answer === undefined ? "" : String(item.answer).slice(0, 100);
          if (Number.isFinite(Number(item.timeSpentSeconds))) interview.questions[item.questionIndex].timeSpentSeconds = Math.max(0, Math.min(1800, Number(item.timeSpentSeconds)));
        }
      });
    } else if (["Technical", "HR"].includes(interview.mode) && Number.isInteger(questionIndex) && questionIndex >= 0 && questionIndex < interview.questions.length && typeof answer === "string") {
      interview.questions[questionIndex].answer = answer.slice(0, 12000);
    }
    const maxWarnings = getWarningLimit(interview.mode, interview.journeyId);
    interview.warningIncidents.push(incidentId);
    interview.warningCount += 1;
    const terminated = interview.mode === "HR"
      ? interview.warningCount > maxWarnings
      : interview.warningCount >= maxWarnings;
    if (terminated) {
      interview.status = interview.mode === "Aptitude" ? "completed" : "terminated";
      interview.submissionStatus = "terminated";
      interview.terminationReason = "warning_limit_exceeded";
      interview.endedAt = new Date();
      interview.durationSeconds = Math.max(0, Math.min(interview.timeLimitSeconds || 1800, Math.floor((Date.now() - interview.startedAt.getTime()) / 1000)));
      interview.questions.forEach((q) => { if (q.answer === undefined) q.answer = ""; });
      if (interview.mode === "Aptitude") {
        interview.aptitudeResults = buildResults(interview);
        interview.finalScore = interview.aptitudeResults.totalScore;
        interview.attemptedCount = interview.aptitudeResults.attempted;
        interview.qualified = false;
        interview.qualificationStatus = interview.qualified ? "qualified" : "disqualified";
      } else {
        interview.attemptedCount = interview.questions.filter((q) => String(q.answer || "").trim()).length;
        interview.qualified = interview.mode === "Technical" ? false : true;
        interview.qualificationStatus = interview.qualified ? "qualified" : "disqualified";
      }
    }
    await interview.save();
    if (interview.mode === "Aptitude" && interview.journeyId && terminated) {
      await JourneyAttempt.updateOne({ _id: interview.journeyId, userId: req.userId }, {
        $set: {
          "aptitude.status": "Disqualified",
          "aptitude.interviewId": interview._id,
          "aptitude.score": interview.aptitudeResults?.totalScore || 0,
          "aptitude.correct": interview.aptitudeResults?.correct || 0,
          "aptitude.warningCount": interview.warningCount,
          currentLevel: "Failed",
          status: "Disqualified",
        },
      });
    }
    const result = interview.mode === "Aptitude" && terminated ? {
      interviewId: interview._id, journeyId: interview.journeyId || interview._id, role: interview.role,
      jobDescription: interview.jobDescription, companyName: interview.companyName, qualified: interview.qualified,
      qualificationStatus: interview.qualificationStatus, aptitudeResults: interview.aptitudeResults,
      questions: interview.questions.map(({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds }) => ({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds })),
    } : null;
    return res.json({ warningCount: interview.warningCount, maxWarnings, terminated, status: interview.status, result });
  } catch (error) {
    console.error("Warning record error:", error);
    return res.status(500).json({ message: "Could not record this warning." });
  }
};

export const saveInterviewProgress = async (req, res) => {
  try {
    const { interviewId, questionIndex, answer } = req.body;
    if (!Number.isInteger(questionIndex) || questionIndex < 0 || typeof answer !== "string" || answer.length > 12000) return res.status(400).json({ message: "Invalid answer progress." });
    const interview = await Interview.findOne({ _id: interviewId, userId: req.userId, mode: { $in: ["Technical", "HR"] }, status: "Incompleted" });
    if (!interview) return res.status(404).json({ message: "Active interview not found." });
    if (!await canAccessInterview(interview, Interview)) return res.status(403).json({ message: "This interview level is locked until the previous level is qualified." });
    if (questionIndex >= interview.questions.length) return res.status(400).json({ message: "Invalid question index." });
    interview.questions[questionIndex].answer = answer;
    await interview.save();
    return res.json({ saved: true });
  } catch (error) {
    console.error("Interview progress save error:", error);
    return res.status(500).json({ message: "Could not save your current answer." });
  }
};

export const getAptitudeReport = async (req, res) => {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.userId, mode: "Aptitude" });
  if (!interview) return res.status(404).json({ message: "Assessment not found." });
  if (interview.status !== "completed") return res.status(409).json({ message: "This assessment has not been completed." });
  return res.json({ interviewId: interview._id, journeyId: interview.journeyId || interview._id, role: interview.role, experience: interview.experience, resumeText: interview.resumeText, projects: interview.projects, skills: interview.skills, jobDescription: interview.jobDescription, companyName: interview.companyName, qualified: interview.qualified, qualificationStatus: interview.qualificationStatus, aptitudeResults: interview.aptitudeResults, questions: interview.questions.map(({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds }) => ({ question, topic, section, difficulty, options, answer, correctIndex, timeSpentSeconds })) });
};



