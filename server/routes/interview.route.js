import express from "express"
import isAuth from "../middlewares/isAuth.js"
import { upload } from "../middlewares/multer.js"
import { analyzeResume, chatWithAgent, finishInterview, generateJobDescription, generateQuestion, getCurrentJourney, getCreditHistory, getInterviewReport, getMyInterviews, resumeInterview, startInterview, submitAnswer } from "../controllers/interview.controller.js"
import { finishAptitude, getAptitudeReport, recordWarning, resumeAptitude, saveAptitudeAnswers, saveInterviewProgress, startAptitude } from "../controllers/aptitude.controller.js";




const interviewRouter = express.Router()

interviewRouter.post("/resume",isAuth,upload.single("resume"),analyzeResume)
interviewRouter.post("/job-description",isAuth,generateJobDescription)
interviewRouter.post("/generate-questions",isAuth,generateQuestion)
interviewRouter.post("/begin",isAuth,startInterview)
interviewRouter.get("/session/:id",isAuth,resumeInterview)
interviewRouter.get("/journey/current",isAuth,getCurrentJourney)
interviewRouter.post("/aptitude/start",isAuth,startAptitude)
interviewRouter.post("/aptitude/save",isAuth,saveAptitudeAnswers)
interviewRouter.post("/aptitude/finish",isAuth,finishAptitude)
interviewRouter.get("/aptitude/report/:id",isAuth,getAptitudeReport)
interviewRouter.get("/aptitude/session/:id",isAuth,resumeAptitude)
interviewRouter.post("/warning",isAuth,recordWarning)
interviewRouter.post("/save-progress",isAuth,saveInterviewProgress)
interviewRouter.post("/chat",isAuth,chatWithAgent)
interviewRouter.post("/submit-answer",isAuth,submitAnswer)
interviewRouter.post("/finish",isAuth,finishInterview)

interviewRouter.get("/get-interview",isAuth,getMyInterviews)
interviewRouter.get("/credit-history",isAuth,getCreditHistory)
interviewRouter.get("/report/:id",isAuth,getInterviewReport)



export default interviewRouter
