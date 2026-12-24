import express from "express";
import isAuth from "../middlewares/isAuth.js";
import { createJourney, getJourney, getJourneyHistory, getJourneyOverall } from "../controllers/journey.controller.js";

const router = express.Router();
router.post("/", isAuth, createJourney);
router.get("/history", isAuth, getJourneyHistory);
router.get("/:id/overall", isAuth, getJourneyOverall);
router.get("/:id", isAuth, getJourney);

export default router;
