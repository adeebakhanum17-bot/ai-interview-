import fs from "fs"
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { askAi } from "../services/openRouter.service.js";
import User from "../models/user.model.js";
import Interview from "../models/interview.model.js";
import CreditTransaction from "../models/credit-transaction.model.js";
import JourneyAttempt from "../models/journey-attempt.model.js";
import { chargeInterviewAttempt } from "../services/credits.js";
import { canAccessInterview, getInterviewQuestionCount, isTechnicalQualified } from "../services/interview-qualification.js";

const parseAiJson = (content) => {
  const cleaned = content.replace(/```json|```/gi, "").trim();
  const objectStart = cleaned.indexOf("{");
  const objectEnd = cleaned.lastIndexOf("}");
  const jsonText = objectStart >= 0 && objectEnd > objectStart
    ? cleaned.slice(objectStart, objectEnd + 1)
    : cleaned;
  return JSON.parse(jsonText);
};

const buildFallbackQuestions = ({ mode, role, skills = [], projects = [] }) => {
  const safeRole = String(role || "this role").trim().slice(0, 120);
  const skill = (Array.isArray(skills) ? skills : []).map((value) => String(value || "").trim()).find(Boolean)?.slice(0, 100) || "your strongest skill";
  const project = (Array.isArray(projects) ? projects : []).map((value) => String(value || "").trim()).find(Boolean)?.slice(0, 100) || "a project from your resume";
  const technical = [
    [`For a ${safeRole} role, how would you use ${skill} to solve a practical problem from your experience?`, "Role skills"],
    [`Walk me through ${project} and explain the decisions you made and your contribution to the result.`, "Resume project"],
    [`When a feature using ${skill} fails in production, what steps would you take to find and fix the cause?`, "Troubleshooting"],
    [`How do you compare two technical approaches when both could meet the requirements for a ${safeRole} task?`, "Technical decisions"],
    [`How would you test a change involving ${skill} before releasing it to users?`, "Testing"],
    [`What would you do to keep a ${safeRole} solution secure, reliable, and easy for teammates to maintain?`, "Quality and security"],
    [`Describe a difficult technical problem from your resume and how you confirmed that your solution worked.`, "Problem solving"],
    [`How would you improve ${project} while keeping its code clear, reliable, and maintainable?`, "Performance"],
    [`How would you split a large ${safeRole} task into smaller steps and track progress with teammates?`, "Planning"],
    [`What recent change in ${skill} have you learned, and where could you apply it in this role?`, "Learning"],
  ];
  const hr = [
    [`Tell me about a challenge you faced while working on ${project} and how you handled it.`, "Resilience"],
    [`Describe a disagreement with a teammate and how you reached a respectful, practical outcome.`, "Teamwork"],
    [`How do you prioritize work when several deadlines compete in a ${safeRole} role?`, "Prioritization"],
    [`Tell me about feedback you received and what you changed after considering it.`, "Growth"],
    [`What interests you about this ${safeRole} role, and what would you contribute to the team?`, "Motivation"],
  ];
  return (mode === "HR" ? hr : technical).map(([question, topic], index) => ({
    question, topic, difficulty: index < 3 ? "Beginner" : index < 7 ? "Intermediate" : "Advanced",
  }));
};

const difficultyLevels = ["Beginner", "Intermediate", "Advanced"];

const normalizeDifficulty = (value, fallback = "Intermediate") => {
  const normalized = String(value || "").toLowerCase();
  if (normalized.includes("advanced") || normalized === "hard") return "Advanced";
  if (normalized.includes("beginner") || normalized === "easy") return "Beginner";
  if (normalized.includes("intermediate") || normalized === "medium") return "Intermediate";
  return fallback;
};

const buildAdaptiveState = (interview, answerScore, topic) => {
  const previous = interview.adaptiveState || {};
  const scores = [...(previous.scores || []), Number(answerScore) || 0];
  const recentScores = scores.slice(-3);
  const recentAverage = recentScores.reduce((sum, value) => sum + value, 0) / recentScores.length;
  const previousDifficulty = normalizeDifficulty(previous.currentDifficulty);
  let nextIndex = difficultyLevels.indexOf(previousDifficulty);

  // Require sustained evidence before increasing difficulty, and cap movement to one level.
  if (scores.length >= 2 && recentAverage >= 80) nextIndex = Math.min(nextIndex + 1, difficultyLevels.length - 1);
  if (recentAverage < 55) nextIndex = Math.max(nextIndex - 1, 0);

  const topicsCovered = Array.from(new Set([...(previous.topicsCovered || []), topic].filter(Boolean)));
  const topicScores = {};
  interview.questions.forEach((item) => {
    if (item.topic && item.answerScore > 0) {
      topicScores[item.topic] = topicScores[item.topic] || [];
      topicScores[item.topic].push(item.answerScore);
    }
  });
  if (topic && !topicScores[topic]) topicScores[topic] = [answerScore];

  const strongAreas = Object.entries(topicScores).filter(([, values]) => values.reduce((a, b) => a + b, 0) / values.length >= 78).map(([name]) => name);
  const weakAreas = Object.entries(topicScores).filter(([, values]) => values.reduce((a, b) => a + b, 0) / values.length < 60).map(([name]) => name);
  const highestIndex = Math.max(difficultyLevels.indexOf(normalizeDifficulty(previous.highestDifficulty)), nextIndex);

  return {
    ...previous,
    startingDifficulty: previous.startingDifficulty || normalizeDifficulty(interview.questions[0]?.difficulty),
    currentDifficulty: difficultyLevels[nextIndex],
    highestDifficulty: difficultyLevels[highestIndex],
    scores,
    topicsCovered,
    strongAreas,
    weakAreas,
    averageScore: Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length),
    performanceTrend: recentAverage >= (scores.length > 3 ? scores[scores.length - 4] : recentAverage) + 5 ? "Improving" : recentAverage < 60 ? "Needs practice" : "Stable",
  };
};

export const chatWithAgent = async (req, res) => {
  try {
    const { message, history = [], conversation = [], mode = "general" } = req.body;

    if (!message?.trim()) {
      return res.status(400).json({ message: "Chat message is required." });
    }

    const requestedHistory = Array.isArray(conversation) && conversation.length ? conversation : history;
    const safeHistory = Array.isArray(requestedHistory)
      ? requestedHistory
          .filter((item) => (item?.role === "user" || item?.role === "assistant") && typeof item.content === "string")
          .slice(-12)
          .map((item) => ({ role: item.role, content: item.content.trim().slice(0, 1600) }))
      : [];

    const safeMode = ["HR", "Technical", "general"].includes(mode) ? mode : "general";

    const aiResponse = await askAi([
      {
        role: "system",
        content: `You are the AI Assistant for an AI Interview Platform${safeMode === "general" ? "" : ` (${safeMode} interview mode)`}. Understand natural follow-up questions using the conversation history. You can explain technical interviews, HR interviews, resume-based interviews, interview questions, candidate answers, evaluation, technical skills, communication, and interview preparation, but you may also answer reasonable general questions. Answer the user's actual intent, use examples or bullets when helpful, and keep simple answers concise. Do not claim scientific accuracy for assessments.`,
      },
      ...safeHistory,
      { role: "user", content: message.trim().slice(0, 1600) },
    ]);

    return res.json({ reply: aiResponse });
  } catch (error) {
    console.error("Interview chat error:", error);
    return res.status(500).json({ message: "The AI assistant is temporarily unavailable." });
  }
};

export const analyzeResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Resume required" });
    }
    const filepath = req.file.path

    const fileBuffer = await fs.promises.readFile(filepath)
    const uint8Array = new Uint8Array(fileBuffer)

    const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;

    let resumeText = "";

    // Extract text from all pages
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();

      const pageText = content.items.map(item => item.str).join(" ");
      resumeText += pageText + "\n";
    }


    resumeText = resumeText
      .replace(/\s+/g, " ")
      .trim();

    const messages = [
      {
        role: "system",
        content: `
Extract structured data from resume.

Return strictly JSON:

{
  "role": "string",
  "experience": "string",
  "projects": ["project1", "project2"],
  "skills": ["skill1", "skill2"]
}
`
      },
      {
        role: "user",
        content: resumeText
      }
    ];


    let parsed = { role: "", experience: "", projects: [], skills: [] };
    try {
      const aiResponse = await askAi(messages, { timeout: 2500 });
      parsed = JSON.parse(aiResponse);
    } catch (error) {
      console.warn("Resume AI analysis unavailable; keeping extracted resume text for setup:", error.message);
    }

    fs.unlinkSync(filepath)


    res.json({
      role: typeof parsed.role === "string" ? parsed.role : "",
      experience: typeof parsed.experience === "string" ? parsed.experience : "",
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      resumeText
    });

  } catch (error) {
    console.error(error);

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    return res.status(500).json({ message: error.message });
  }
};

export const generateJobDescription = async (req, res) => {
  try {
    const role = String(req.body.role || "").trim();
    if (!role || role.length > 120) return res.status(400).json({ message: "Enter a valid job role first." });
    const jobDescription = await askAi([
      { role: "system", content: "Write a realistic, concise job description for the specified role. Include responsibilities and core qualifications. Return only plain text, 120 to 180 words, and do not invent a company." },
      { role: "user", content: `Job role: ${role}` },
    ]);
    if (!jobDescription?.trim()) return res.status(502).json({ message: "Could not generate a job description. Please enter one manually." });
    return res.json({ jobDescription: jobDescription.trim().slice(0, 12000) });
  } catch (error) {
    console.error("Job description generation error:", error);
    return res.status(502).json({ message: "Could not generate a job description. Please enter one manually." });
  }
};


export const generateQuestion = async (req, res) => {
  try {
    let { role, experience, mode, resumeText, projects, skills, journeyId, requestKey } = req.body

    role = role?.trim();
    experience = String(experience || "").trim();
    mode = mode?.trim();

    if (!role || !mode) {
      return res.status(400).json({ message: "Role and interview mode are required." })
    }
    if (role.length > 120 || experience.length > 2000) return res.status(400).json({ message: "Job role must be 120 characters or less and experience summary must be 2,000 characters or less." });
    if (!["Technical", "HR"].includes(mode)) return res.status(400).json({ message: "Choose Technical or HR interview mode." });
    const hasJourney = typeof journeyId === "string" && journeyId.length > 0;
    if (hasJourney && !/^[a-f\d]{24}$/i.test(journeyId)) return res.status(400).json({ message: "Invalid interview journey." });
    const standaloneRequestKey = hasJourney ? null : String(requestKey || "").trim();
    if (!hasJourney && (!standaloneRequestKey || standaloneRequestKey.length > 100)) return res.status(400).json({ message: "A valid interview start request key is required." });
    if (!hasJourney) {
      const existingAttempt = await Interview.findOne({ userId: req.userId, journeyId: null, requestKey: standaloneRequestKey, mode });
      if (existingAttempt) {
        if (existingAttempt.status !== "Incompleted") return res.status(409).json({ message: "This start request already belongs to a completed attempt. Start a new interview from setup." });
        const user = await User.findById(req.userId).select("name credits");
        return res.json({
          interviewId: existingAttempt._id, role: existingAttempt.role, experience: existingAttempt.experience,
          resumeText: existingAttempt.resumeText, projects: existingAttempt.projects, skills: existingAttempt.skills,
          mode: existingAttempt.mode, questions: existingAttempt.questions, totalQuestions: existingAttempt.totalQuestions,
          startedAt: existingAttempt.startedAt, timeLimitSeconds: existingAttempt.timeLimitSeconds,
          adaptiveState: existingAttempt.adaptiveState, userName: user?.name, creditsLeft: user?.credits,
        });
      }
    }
    let journey = null;
    if (hasJourney) {
      journey = await JourneyAttempt.findOne({ _id: journeyId, userId: req.userId });
      if (!journey) return res.status(404).json({ message: "Journey not found." });
      if (String(journey.role).trim().toLowerCase() !== role.trim().toLowerCase()) return res.status(403).json({ message: "The job role must stay the same throughout this journey." });
      if (mode === "Technical" && (journey.currentLevel !== "Technical" || journey.aptitude.status !== "Qualified")) return res.status(403).json({ message: "Qualify in Aptitude before starting Technical Interview." });
      if (mode === "HR" && (journey.currentLevel !== "HR" || journey.technical.status !== "Qualified")) return res.status(403).json({ message: "Qualify in Technical Interview before starting HR Interview." });
      if (mode === "HR" && !journey.resumeText) return res.status(400).json({ message: "Upload a resume during the Technical setup first." });
    }
    const safeResume = String((journeyId ? (mode === "HR" ? journey?.resumeText : resumeText) : resumeText) || "").trim().slice(0, 12000);
    if (!safeResume) return res.status(400).json({ message: "Upload and analyze a resume before starting this interview." });
    const duplicateLevel = hasJourney ? await Interview.findOne({ journeyId, userId: req.userId, mode }) : null;
    if (duplicateLevel?.status === "Incompleted") return res.json({
      interviewId: duplicateLevel._id, journeyId: duplicateLevel.journeyId, role: duplicateLevel.role,
      experience: duplicateLevel.experience, mode: duplicateLevel.mode, questions: duplicateLevel.questions,
      totalQuestions: duplicateLevel.totalQuestions || duplicateLevel.questions.length,
      startedAt: duplicateLevel.startedAt, timeLimitSeconds: duplicateLevel.timeLimitSeconds,
      adaptiveState: duplicateLevel.adaptiveState,
    });
    if (duplicateLevel) return res.status(409).json({ message: `The ${mode} level is already complete in this interview attempt. Start again from Aptitude to retry.` });

    const user = await User.findById(req.userId)

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    if (!hasJourney && user.credits < 50) {
      return res.status(400).json({
        message: "Not enough credits. Minimum 50 required."
      });
    }

    const projectText = Array.isArray(projects) && projects.length
      ? projects.join(", ")
      : "None";

    const skillsText = Array.isArray(skills) && skills.length
      ? skills.join(", ")
      : "None";

    const questionCount = getInterviewQuestionCount(mode);
    const userPrompt = `
    Role:${role}
    Experience:${experience}
    InterviewMode:${mode}
    Projects:${projectText}
    Skills:${skillsText},
    Resume:${safeResume}
    `;

    if (!userPrompt.trim()) {
      return res.status(400).json({
        message: "Prompt content is empty."
      });
    }

    const messages = [

      {
        role: "system",
        content: `
You are a real human interviewer conducting a professional interview.

Speak in simple, natural English as if you are directly talking to the candidate.

Generate exactly ${questionCount} interview questions in one response for this candidate and job.

Strict Rules:
- Each question must contain between 12 and 25 words.
- Each question must be a single complete sentence.
- Questions must be distinct in wording and test different job competencies.
- Technical questions must assess tools, skills, and responsibilities relevant to the selected role and candidate's listed skills and projects. HR questions must be behavioral and grounded in the role and candidate's experience.
- Do NOT add explanations or text outside the JSON.
- Keep language simple and conversational.
- Questions must feel practical and realistic.
- Return ONLY valid JSON in this format: {"questions":[{"question":"...","difficulty":"Beginner|Intermediate|Advanced","topic":"short topic name"}]}. The questions array must contain exactly ${questionCount} entries.

Use a balanced, gradual difficulty progression across the ${questionCount} questions. Make the progression fair for the selected interview mode.

Use the candidate's role, experience, listed skills, projects, and resume. Cover relevant competencies before adding adjacent role-related questions. Never invent experience for the candidate.
`
      }
      ,
      {
        role: "user",
        content: userPrompt
      }
    ];


    let generatedQuestions = [];
    try {
      const aiResponse = await askAi(messages, { timeout: 2500 });
      const generated = parseAiJson(aiResponse);
      generatedQuestions = Array.isArray(generated.questions) ? generated.questions : [];
    } catch (error) {
      console.warn(`${mode} AI question generation unavailable; using resume-aware fallback questions:`, error.message);
    }
    const normalizeQuestion = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const uniqueQuestions = new Set(generatedQuestions.map((item) => normalizeQuestion(item?.question)).filter(Boolean));
    const invalidQuestion = generatedQuestions.some((item) => {
      const wordCount = typeof item?.question === "string" ? item.question.trim().split(/\s+/).length : 0;
      return !item?.question?.trim() || !item?.topic?.trim() || wordCount < 12 || wordCount > 25;
    });
    const validAiQuestions = generatedQuestions.length === questionCount && uniqueQuestions.size === questionCount && !invalidQuestion;
    const questionSource = validAiQuestions ? generatedQuestions : buildFallbackQuestions({ mode, role, skills, projects });
    const questions = questionSource.map((item, index) => ({
      question: item.question.trim(),
      difficulty: normalizeDifficulty(item.difficulty, index < Math.ceil(questionCount / 3) ? "Beginner" : index < Math.ceil(questionCount * 2 / 3) ? "Intermediate" : "Advanced"),
      topic: item.topic.trim(),
      timeLimit: 60,
    }));

    const interview = await Interview.create({
      userId: user._id,
      journeyId: hasJourney ? journeyId : undefined,
      requestKey: standaloneRequestKey,
      role,
      experience,
      mode,
      resumeText: safeResume,
      projects: Array.isArray(projects) ? projects : [],
      skills: Array.isArray(skills) ? skills : [],
      totalQuestions: questionCount,
      timeLimitSeconds: mode === "HR" ? 300 : 600,
      startedAt: null,
      adaptiveState: {
        startingDifficulty: "Beginner",
        currentDifficulty: "Beginner",
        highestDifficulty: "Beginner",
        scores: [],
        topicsCovered: [],
        strongAreas: [],
        weakAreas: [],
        performanceTrend: "Stable",
      },
      questions,
    })
    if (journey) {
      if (mode === "Technical") {
        journey.resumeText = safeResume;
        journey.technical.status = "In Progress";
        journey.technical.interviewId = interview._id;
      } else {
        journey.hr.status = "In Progress";
        journey.hr.interviewId = interview._id;
      }
      await journey.save();
    }

    res.json({
      interviewId: interview._id,
      journeyId: interview.journeyId,
      creditsLeft: user.credits,
      userName: user.name,
      questions: interview.questions,
      totalQuestions: interview.totalQuestions,
      mode: interview.mode,
      startedAt: interview.startedAt,
      timeLimitSeconds: interview.timeLimitSeconds,
      adaptiveState: interview.adaptiveState,
    });
  } catch (error) {
    if (error.code === 11000 && req.body.requestKey && !req.body.journeyId) {
      const existingAttempt = await Interview.findOne({ userId: req.userId, journeyId: null, requestKey: String(req.body.requestKey).trim(), mode: req.body.mode });
      if (existingAttempt?.status === "Incompleted") {
        const user = await User.findById(req.userId).select("name credits");
        return res.json({ interviewId: existingAttempt._id, role: existingAttempt.role, experience: existingAttempt.experience, resumeText: existingAttempt.resumeText, projects: existingAttempt.projects, skills: existingAttempt.skills, mode: existingAttempt.mode, questions: existingAttempt.questions, totalQuestions: existingAttempt.totalQuestions, startedAt: existingAttempt.startedAt, timeLimitSeconds: existingAttempt.timeLimitSeconds, adaptiveState: existingAttempt.adaptiveState, userName: user?.name, creditsLeft: user?.credits });
      }
    }
    return res.status(500).json({message:`failed to create interview ${error}`})
  }
}


export const submitAnswer = async (req, res) => {
  try {
    const { interviewId, questionIndex, answer, timeTaken } = req.body

    const interview = await Interview.findById(interviewId)
    if (!interview || String(interview.userId) !== String(req.userId)) return res.status(404).json({ message: "Interview not found." });
    if (!await canAccessInterview(interview, Interview)) return res.status(403).json({ message: "This interview level is locked until the previous level is qualified." });
    if (interview.status !== "Incompleted" || interview.submissionStatus !== "pending") return res.status(409).json({ message: "This interview has already ended." });
    if (!interview.startedAt) return res.status(409).json({ message: "Start the interview before submitting answers." });
    if (Date.now() > interview.startedAt.getTime() + (interview.timeLimitSeconds || 1800) * 1000) return res.status(409).json({ message: "The interview time has expired. The session is being submitted." });
    const question = interview.questions[questionIndex]
    if (!question) return res.status(400).json({ message: "Invalid question index." });
    if (question.submittedAt) {
      const nextQuestion = interview.questions[Number(questionIndex) + 1] || null;
      return res.status(200).json({
        feedback: question.feedback,
        nextQuestion,
        nextQuestionIndex: nextQuestion ? Number(questionIndex) + 1 : null,
        isComplete: Number(questionIndex) + 1 >= (interview.totalQuestions || interview.questions.length),
        totalQuestions: interview.totalQuestions || interview.questions.length,
        adaptiveState: interview.adaptiveState,
      });
    }

    // Record an empty or timed-out answer and let the adaptive agent continue.
    if (!answer) {
      question.score = 0;
      question.feedback = "You did not submit an answer.";
      question.answer = "";
    } else if (timeTaken > question.timeLimit) {
      question.score = 0;
      question.feedback = "Time limit exceeded. Answer not evaluated.";
      question.answer = answer;
    } else {
      const messages = [
      {
        role: "system",
        content: `
You are a professional human interviewer evaluating a candidate's answer in a real interview.

Evaluate naturally and fairly, like a real person would.

Score the answer in these areas (0 to 10):
Also assess relevance, technical depth, and completeness from 0 to 10. Return answerScore from 0 to 100 and identify the main topic.

1. Confidence – Does the answer sound clear, confident, and well-presented?
2. Communication – Is the language simple, clear, and easy to understand?
3. Correctness – Is the answer accurate, relevant, and complete?

Rules:
- Be realistic and unbiased.
- Do not give random high scores.
- If the answer is weak, score low.
- If the answer is strong and detailed, score high.
- Consider clarity, structure, and relevance.

Calculate:
finalScore = average of confidence, communication, and correctness (rounded to nearest whole number).

Feedback Rules:
- Write natural human feedback.
- 10 to 15 words only.
- Sound like real interview feedback.
- Can suggest improvement if needed.
- Do NOT repeat the question.
- Do NOT explain scoring.
- Keep tone professional and honest.

Return ONLY valid JSON in this format:

{
  "confidence": number,
  "communication": number,
  "correctness": number,
  "relevance": number,
  "technicalDepth": number,
  "completeness": number,
  "answerScore": number,
  "topic": "short topic name",
  "finalScore": number,
  "feedback": "short human feedback"
}
`
      }
      ,
      {
        role: "user",
        content: `
Question: ${question.question}
Answer: ${answer}
`
      }
    ];


    const aiResponse = await askAi(messages)


    const parsed = parseAiJson(aiResponse);

    question.answer = answer;
    question.confidence = Number(parsed.confidence) || 0;
    question.communication = Number(parsed.communication) || 0;
    question.correctness = Number(parsed.correctness) || 0;
    question.relevance = Number(parsed.relevance ?? parsed.correctness) || 0;
    question.technicalDepth = Number(parsed.technicalDepth ?? parsed.correctness) || 0;
    question.completeness = Number(parsed.completeness ?? parsed.communication) || 0;
    question.answerScore = Math.max(0, Math.min(100, parsed.answerScore ?? Math.round(((question.confidence + question.communication + question.correctness + question.relevance + question.technicalDepth + question.completeness) / 6) * 10)));
    question.topic = parsed.topic?.trim() || question.topic || "General";
    question.score = parsed.finalScore;
    question.feedback = parsed.feedback;
    }

    interview.adaptiveState = buildAdaptiveState(interview, question.answerScore || 0, question.topic || "General");
    question.submittedAt = new Date();
    await interview.save();

    const totalQuestions = interview.totalQuestions || interview.questions.length;
    const nextQuestion = interview.questions[Number(questionIndex) + 1] || null;

    return res.status(200).json({
      feedback: question.feedback,
      nextQuestion,
      nextQuestionIndex: nextQuestion ? Number(questionIndex) + 1 : null,
      isComplete: Number(questionIndex) + 1 >= totalQuestions,
      totalQuestions,
      adaptiveState: interview.adaptiveState,
    })
  } catch (error) {
    return res.status(500).json({message:`failed to submit answer ${error}`})

  }
}


const buildDashboardData = (interview) => {
  const answered = interview.questions.filter((question) => question.answerScore > 0 || question.answer);
  const scoreFor = (question) => Number(question.answerScore || (question.score || 0) * 10);
  const average = (values) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
  const topicMap = {};

  answered.forEach((question) => {
    const topic = question.topic || "General";
    topicMap[topic] = topicMap[topic] || [];
    topicMap[topic].push(scoreFor(question));
  });

  const topicPerformance = Object.entries(topicMap).map(([topic, scores]) => ({
    topic,
    score: average(scores),
    answers: scores.length,
  }));
  const strongAreas = topicPerformance.filter((item) => item.score >= 78).map((item) => item.topic);
  const skillGaps = topicPerformance.filter((item) => item.answers >= 2 && item.score < 60 || item.answers === 1 && item.score < 40).map((item) => item.topic);

  return {
    overallScore: average(answered.map(scoreFor)),
    categoryScores: {
      communication: average(answered.map((question) => (question.communication || 0) * 10)),
      relevance: average(answered.map((question) => (question.relevance || 0) * 10)),
      technicalKnowledge: interview.mode === "Technical" ? average(answered.map((question) => (question.correctness || 0) * 10)) : null,
      technicalDepth: interview.mode === "Technical" ? average(answered.map((question) => (question.technicalDepth || 0) * 10)) : null,
      problemSolving: average(answered.map((question) => (question.correctness || 0) * 10)),
    },
    performanceTrend: answered.map((question, index) => ({
      name: `Q${index + 1}`,
      score: scoreFor(question),
    })),
    difficultyProgression: answered.map((question) => question.difficulty || "Intermediate"),
    topicPerformance,
    strongAreas,
    skillGaps,
    answeredCount: answered.length,
  };
};

export const startInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({ _id: req.body.interviewId, userId: req.userId, status: "Incompleted" });
    if (!interview) return res.status(404).json({ message: "Active interview not found." });
    if (!await canAccessInterview(interview, Interview)) return res.status(403).json({ message: "Complete and qualify in the previous level before starting this interview." });
    if (!interview.startedAt) {
      if (!interview.journeyId) {
        const debit = await chargeInterviewAttempt(interview);
        if (debit.insufficient) return res.status(402).json({ message: "Insufficient Credits. Starting an interview requires 50 credits." });
      }
      interview.startedAt = new Date();
      interview.timeLimitSeconds = interview.mode === "HR" ? 300 : 600;
      await interview.save();
    }
    const user = await User.findById(req.userId).select("credits");
    return res.json({ startedAt: interview.startedAt, timeLimitSeconds: interview.timeLimitSeconds || 600, creditsLeft: user?.credits });
  } catch (error) {
    return res.status(500).json({ message: "Could not start the interview timer." });
  }
};

export const resumeInterview = async (req, res) => {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.userId, mode: { $in: ["Technical", "HR"] } });
  if (!interview) return res.status(404).json({ message: "Interview session not found." });
  if (!await canAccessInterview(interview, Interview)) return res.status(403).json({ message: "This interview level is locked until the previous level is qualified." });
  return res.json({
    interviewId: interview._id, journeyId: interview.journeyId, role: interview.role, experience: interview.experience, mode: interview.mode,
    totalQuestions: interview.totalQuestions || interview.questions.length, status: interview.status,
    qualified: interview.qualified, qualificationStatus: interview.qualificationStatus,
    startedAt: interview.startedAt, timeLimitSeconds: interview.timeLimitSeconds, warningCount: interview.warningCount,
    questions: interview.questions.map(({ question, difficulty, topic, timeLimit, answer, submittedAt }) => ({ question, difficulty, topic, timeLimit, answer, submittedAt })),
  });
};

export const getCurrentJourney = async (req, res) => {
  try {
    const aptitude = await Interview.findOne({ userId: req.userId, mode: "Aptitude" }).sort({ createdAt: -1 });
    if (!aptitude) return res.json({ journey: null });
    const journeyId = aptitude.journeyId || aptitude._id;
    const technical = await Interview.findOne({ journeyId, userId: req.userId, mode: "Technical" });
    const hr = await Interview.findOne({ journeyId, userId: req.userId, mode: "HR" });
    const levelState = (item, unlocked) => {
      if (!item) return unlocked ? "unlocked" : "locked";
      if (item.status === "Incompleted") return "inProgress";
      if (item.qualificationStatus === "disqualified") return "disqualified";
      if (item.qualificationStatus === "qualified") return "qualified";
      return item.status === "completed" ? "completed" : "locked";
    };
    const aptitudeState = levelState(aptitude, true);
    const technicalState = levelState(technical, aptitudeState === "qualified");
    const hrState = levelState(hr, technicalState === "qualified");
    const currentLevel = aptitudeState === "inProgress" ? "Aptitude"
      : aptitudeState === "disqualified" ? "AptitudeFailed"
      : technicalState === "inProgress" ? "Technical"
      : technicalState === "disqualified" ? "TechnicalFailed"
      : hrState === "inProgress" ? "HR"
      : hrState === "qualified" ? "Complete"
      : aptitudeState === "qualified" && technicalState !== "qualified" ? "Technical"
      : technicalState === "qualified" ? "HR" : "Aptitude";
    return res.json({ journey: {
      journeyId, role: aptitude.role,
      levels: {
        aptitude: { interviewId: aptitude._id, status: aptitudeState, score: aptitude.aptitudeResults?.correct ?? null, total: aptitude.totalQuestions },
        technical: { interviewId: technical?._id || null, status: technicalState, attempted: technical?.attemptedCount ?? null, total: technical?.totalQuestions ?? 10 },
        hr: { interviewId: hr?._id || null, status: hrState, total: hr?.totalQuestions ?? 30 },
      },
      currentLevel,
    } });
  } catch (error) {
    console.error("Journey status error:", error);
    return res.status(500).json({ message: "Could not load interview journey status." });
  }
};

const generateDashboardAnalysis = async (interview, dashboardData) => {
  const fallback = {
    summary: dashboardData.overallScore === null ? "Not enough interview data is available for a complete assessment." : `You completed ${dashboardData.answeredCount} interview answers with an overall performance of ${dashboardData.overallScore}%.`,
    strengths: dashboardData.strongAreas,
    skillGaps: dashboardData.skillGaps,
    recommendations: dashboardData.skillGaps.length ? dashboardData.skillGaps.map((topic) => `Practice additional ${topic} questions and explain your reasoning step by step.`) : ["Complete another practice interview to build a larger performance baseline."],
    learningPath: dashboardData.skillGaps,
    careerRoles: [],
  };

  try {
    const response = await askAi([
      {
        role: "system",
        content: "Analyze only the supplied interview data. Return ONLY valid JSON with summary (string), strengths (array), skillGaps (array), recommendations (array), learningPath (array), and careerRoles (array of {role,reason}). Do not use protected characteristics or invent scores.",
      },
      {
        role: "user",
        content: JSON.stringify({
          mode: interview.mode,
          role: interview.role,
          resumeSkills: interview.skills || [],
          resumeProjects: interview.projects || [],
          dashboardData,
        }),
      },
    ]);
    return { ...fallback, ...parseAiJson(response) };
  } catch (error) {
    console.error("Dashboard AI analysis error:", error);
    return { ...fallback, error: "AI-generated recommendations are temporarily unavailable." };
  }
};

const createReportPayload = (interview, previousAttempts = []) => {
  const totalQuestions = interview.questions.length;
  const totals = interview.questions.reduce((result, question) => ({
    confidence: result.confidence + (question.confidence || 0),
    communication: result.communication + (question.communication || 0),
    correctness: result.correctness + (question.correctness || 0),
    relevance: result.relevance + (question.relevance || 0),
  }), { confidence: 0, communication: 0, correctness: 0, relevance: 0 });
  const average = (value) => Number((value / (totalQuestions || 1)).toFixed(1));

  return {
    interviewId: interview._id,
    journeyId: interview.journeyId,
    finalScore: Number((interview.finalScore || 0).toFixed(1)),
    qualified: interview.qualified,
    qualificationStatus: interview.qualificationStatus,
    attemptedCount: interview.attemptedCount || 0,
    confidence: average(totals.confidence),
    communication: average(totals.communication),
    correctness: average(totals.correctness),
    relevance: average(totals.relevance),
    mode: interview.mode,
    adaptiveState: interview.adaptiveState || {},
    dashboardData: interview.dashboardAnalysis || {},
    dashboardAnalysis: interview.dashboardAnalysis || {},
    monitoringSummary: { warningCount: interview.warningCount || 0, status: interview.status, terminationReason: interview.terminationReason || "" },
    previousAttempts,
    questionWiseScore: interview.questions.map((question) => ({
      question: question.question,
      answer: question.answer || "",
      score: question.score || 0,
      feedback: question.feedback || "",
      confidence: question.confidence || 0,
      communication: question.communication || 0,
      correctness: question.correctness || 0,
      relevance: question.relevance || 0,
    })),
  };
};

export const finishInterview = async (req,res) => {
  try {
    const {interviewId} = req.body
    const interview = await Interview.findOne({ _id: interviewId, userId: req.userId })
    if(!interview){
      return res.status(400).json({message:"failed to find Interview"})
    }
    if (!await canAccessInterview(interview, Interview)) return res.status(403).json({ message: "This interview level is locked until the previous level is qualified." });
    if (interview.status === "completed") return res.status(200).json(createReportPayload(interview));
    const wasTerminated = interview.status === "terminated";
    if (!wasTerminated && (interview.status !== "Incompleted" || interview.submissionStatus !== "pending")) return res.status(409).json({ message: "This interview has already ended." });
    if (!interview.startedAt) return res.status(409).json({ message: "Start the interview before submitting it." });

    const totalQuestions = interview.questions.length;

    if (typeof req.body.answer === "string" && Number.isInteger(req.body.questionIndex) && req.body.questionIndex >= 0 && req.body.questionIndex < interview.questions.length) {
      interview.questions[req.body.questionIndex].answer = req.body.answer.slice(0, 12000);
    }

    const attemptedCount = interview.questions.filter((q) => String(q.answer || "").trim()).length;
    interview.attemptedCount = attemptedCount;
    interview.qualified = interview.mode === "Technical" ? !wasTerminated && isTechnicalQualified(attemptedCount) : true;
    interview.qualificationStatus = interview.qualified ? "qualified" : "disqualified";

    let totalScore = 0;
    interview.questions.forEach((q) => {
      totalScore += q.score || 0;
    });

    const finalScore = totalQuestions
      ? totalScore / totalQuestions
      : 0;

    interview.finalScore = finalScore;
    interview.status = "completed";
    interview.submissionStatus = wasTerminated ? "terminated" : "submitted";
    interview.endedAt = new Date();
    interview.durationSeconds = Math.max(0, Math.min(interview.timeLimitSeconds || 1800, Math.floor((interview.endedAt.getTime() - interview.startedAt.getTime()) / 1000)));

    await interview.save();

    const dashboardData = buildDashboardData(interview);
    const aiDashboardAnalysis = await generateDashboardAnalysis(interview, dashboardData);
    interview.dashboardAnalysis = { ...dashboardData, ...aiDashboardAnalysis };
    await interview.save();
    if (interview.journeyId) {
      const journey = await JourneyAttempt.findOne({ _id: interview.journeyId, userId: req.userId });
      if (journey && interview.mode === "Technical") {
        journey.technical.status = interview.qualified ? "Qualified" : "Disqualified";
        journey.technical.interviewId = interview._id;
        journey.technical.score = interview.finalScore;
        journey.technical.qualified = interview.qualified;
        journey.technical.warningCount = interview.warningCount;
        journey.currentLevel = interview.qualified ? "HR" : "Failed";
        journey.status = interview.qualified ? "In Progress" : "Disqualified";
        journey.hr.status = interview.qualified ? "Start Available" : "Locked";
        await journey.save();
      } else if (journey && interview.mode === "HR") {
        journey.hr.status = "Completed";
        journey.hr.interviewId = interview._id;
        journey.hr.score = interview.finalScore;
        journey.hr.qualified = interview.qualified;
        journey.hr.warningCount = interview.warningCount;
        journey.currentLevel = "Complete";
        journey.status = "Completed";
        journey.completedAt = new Date();
        await journey.save();
      }
    }

    return res.status(200).json(createReportPayload(interview));
  } catch (error) {
    return res.status(500).json({message:`failed to finish Interview ${error}`})
  }
}


export const getMyInterviews = async (req,res) => {
  try {
    const interviews = await Interview.find({ userId: req.userId, journeyId: null })
    .sort({ createdAt: -1 })
    .select("role experience mode finalScore status qualificationStatus qualified attemptedCount totalQuestions aptitudeResults createdAt");

    return res.status(200).json(interviews)

  } catch (error) {
     return res.status(500).json({message:`failed to find currentUser Interview ${error}`})
  }
}

export const getCreditHistory = async (req, res) => {
  try {
    const standaloneAttemptIds = await Interview.find({ userId: req.userId, journeyId: null }).distinct("_id");
    const transactions = await CreditTransaction.find({ userId: req.userId, interviewAttemptId: { $in: standaloneAttemptIds } }).sort({ transactionDate: -1 }).lean();
    return res.json(transactions);
  } catch (error) {
    return res.status(500).json({ message: "Could not load credit history." });
  }
};

export const getInterviewReport = async (req,res) => {
  try {
    const interview = await Interview.findOne({ _id: req.params.id, userId: req.userId })

    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    if (interview.status !== "completed") {
      return res.status(409).json({ message: "This interview has not been completed yet." });
    }

    const previousAttempts = await Interview.find({
      userId: req.userId,
      status: "completed",
      _id: { $ne: interview._id },
    }).sort({ createdAt: 1 }).select("role mode finalScore createdAt dashboardAnalysis");


    return res.json(createReportPayload(interview, previousAttempts));

  } catch (error) {
    return res.status(500).json({message:`failed to find currentUser Interview report ${error}`})
  }
}






