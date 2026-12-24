import test from "node:test";
import assert from "node:assert/strict";
import {
  canStartHr,
  canStartTechnical,
  canAccessJourneyLevel,
  getWarningLimit,
  getInterviewQuestionCount,
  isAptitudeQualified,
  isTechnicalQualified,
} from "./interview-qualification.js";

const userId = "user-1";
const journeyId = "journey-1";
const aptitude = (correct, status = "completed") => ({
  _id: journeyId, journeyId, userId, mode: "Aptitude", role: "Engineer", status,
  qualificationStatus: correct >= 20 ? "qualified" : "disqualified",
});
const technical = (qualified, linkedJourney = journeyId) => ({
  _id: "technical-1", journeyId: linkedJourney, userId, mode: "Technical", role: "Engineer",
  status: "completed", qualificationStatus: qualified ? "qualified" : "disqualified",
});

test("Aptitude 25/30 qualifies and unlocks Technical", () => {
  assert.equal(isAptitudeQualified(25), true);
  assert.equal(canStartTechnical(aptitude(25), userId, journeyId, "Engineer"), true);
});

test("Aptitude 19/30 is disqualified and does not unlock Technical", () => {
  assert.equal(isAptitudeQualified(19), false);
  assert.equal(canStartTechnical(aptitude(19), userId, journeyId, "Engineer"), false);
});

test("Technical generation requests exactly 10 questions", () => {
  assert.equal(getInterviewQuestionCount("Technical"), 10);
});

test("Technical qualification uses the existing seven-attempt requirement", () => {
  assert.equal(isTechnicalQualified(7), true);
  assert.equal(isTechnicalQualified(6), false);
});

test("Qualified Technical unlocks HR only in the same user attempt", () => {
  assert.equal(canStartHr(aptitude(25), technical(true), userId, journeyId, "Engineer"), true);
  assert.equal(canStartHr(aptitude(25), technical(false), userId, journeyId, "Engineer"), false);
  assert.equal(canStartHr(aptitude(25), technical(true, "other-journey"), userId, journeyId, "Engineer"), false);
  assert.equal(canStartHr(aptitude(25), technical(true), "other-user", journeyId, "Engineer"), false);
});

test("HR interview generation remains at five questions", () => {
  assert.equal(getInterviewQuestionCount("HR"), 5);
});


test("journey levels remain locked until the preceding level qualifies", () => {
  const initial = { currentLevel: "Aptitude", status: "Not Started", aptitude: { status: "Not Started" }, technical: { status: "Locked" } };
  assert.equal(canAccessJourneyLevel(initial, "Aptitude"), true);
  assert.equal(canAccessJourneyLevel(initial, "Technical"), false);
  assert.equal(canAccessJourneyLevel(initial, "HR"), false);
  const passedAptitude = { ...initial, currentLevel: "Technical", aptitude: { status: "Qualified" } };
  assert.equal(canAccessJourneyLevel(passedAptitude, "Technical"), true);
  assert.equal(canAccessJourneyLevel(passedAptitude, "HR"), false);
  const passedTechnical = { ...passedAptitude, currentLevel: "HR", technical: { status: "Qualified" } };
  assert.equal(canAccessJourneyLevel(passedTechnical, "HR"), true);
});

test("Technical gets two warnings in Journey and standalone interviews", () => {
  assert.equal(getWarningLimit("Aptitude"), 5);
  assert.equal(getWarningLimit("Technical", "journey-id"), 2);
  assert.equal(getWarningLimit("Technical"), 2);
  assert.equal(getWarningLimit("HR", "journey-id"), 1);
});
