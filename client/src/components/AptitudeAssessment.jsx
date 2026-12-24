import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { ServerUrl } from "../App";
import AssessmentWarningModal from "./AssessmentWarningModal";

const warningLimit = 5;
const aptitudeTimeLimitSeconds = 1800;
const formatTime = (seconds) => `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;

function AptitudeAssessment({ assessment, onFinish }) {
  const [answers, setAnswers] = useState(() => assessment.questions.map((q) => q.answer || ""));
  const answersRef = useRef(answers);
  const [questionTimes, setQuestionTimes] = useState(() => assessment.questions.map((q) => Number(q.timeSpentSeconds) || 0));
  const questionTimesRef = useRef(questionTimes);
  const saveQueue = useRef(Promise.resolve());
  const [questionIndex, setQuestionIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(aptitudeTimeLimitSeconds);
  const [warningCount, setWarningCount] = useState(assessment.warningCount || 0);
  const [isTerminated, setIsTerminated] = useState(assessment.status === "terminated");
  const [warningMessage, setWarningMessage] = useState("");
  const [warningOpen, setWarningOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resultData, setResultData] = useState(assessment.status === "completed" ? assessment : null);
  const terminatedRef = useRef(assessment.status === "terminated");
  const warningPendingRef = useRef(false);
  const warningCountRef = useRef(assessment.warningCount || 0);
  const busyRef = useRef(false);
  const totalQuestions = assessment.totalQuestions || assessment.questions.length;
  const deadline = new Date(assessment.startedAt).getTime() + (assessment.timeLimitSeconds || aptitudeTimeLimitSeconds) * 1000;

  const persistAnswers = useCallback((current) => {
    saveQueue.current = saveQueue.current.catch(() => {}).then(() => axios.post(`${ServerUrl}/api/interview/aptitude/save`, {
      interviewId: assessment.interviewId,
      answers: current.map((answer, questionIndex) => ({ questionIndex, answer, timeSpentSeconds: questionTimesRef.current[questionIndex] || 0 })),
    }, { withCredentials: true }));
    return saveQueue.current;
  }, [assessment.interviewId]);

  const submit = useCallback(async (autoSubmit = false) => {
    if (busyRef.current || terminatedRef.current || resultData) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      if (autoSubmit) await saveQueue.current.catch(() => {});
      const response = await axios.post(`${ServerUrl}/api/interview/aptitude/finish`, {
        interviewId: assessment.interviewId,
        autoSubmit,
        answers: answersRef.current.map((answer, questionIndex) => ({ questionIndex, answer, timeSpentSeconds: questionTimesRef.current[questionIndex] || 0 })),
      }, { withCredentials: true });
      setResultData(response.data);
      localStorage.removeItem("interviewiq_active_aptitude");
      onFinish?.(response.data);
    } catch (e) {
      setError(e.response?.data?.message || "Could not submit your assessment. Your saved answers are safe; please retry.");
      busyRef.current = false;
      setBusy(false);
    }
  }, [assessment.interviewId, onFinish, resultData]);

  useEffect(() => {
    if (resultData || isTerminated || terminatedRef.current) return undefined;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) submit(true);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [deadline, isTerminated, resultData, submit]);

  useEffect(() => {
    if (resultData || isTerminated || terminatedRef.current) return undefined;
    const timer = window.setInterval(() => {
      questionTimesRef.current[questionIndex] = (questionTimesRef.current[questionIndex] || 0) + 1;
      setQuestionTimes([...questionTimesRef.current]);
      if (questionTimesRef.current[questionIndex] % 5 === 0) persistAnswers(answersRef.current).catch(() => {});
    }, 1000);
    return () => window.clearInterval(timer);
  }, [questionIndex, isTerminated, resultData, persistAnswers]);

  useEffect(() => {
    if (resultData || terminatedRef.current) return undefined;
    let incidentPending = false;
    let resetTimer;
    const warn = async (force = false) => {
      if (incidentPending || terminatedRef.current || (!force && document.visibilityState === "visible" && document.hasFocus())) return;
      incidentPending = true;
      const incidentId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const predictedCount = warningCountRef.current + 1;
      warningCountRef.current = predictedCount;
      setWarningCount(predictedCount);
      warningPendingRef.current = true;
      setWarningMessage("Warning! You have left the aptitude assessment page. Please remain on this page until you complete the test. Repeated violations will result in automatic termination.");
      setWarningOpen(true);
      try {
        const response = await axios.post(`${ServerUrl}/api/interview/warning`, {
          interviewId: assessment.interviewId,
          incidentId,
          answers: answersRef.current.map((answer, questionIndex) => ({ questionIndex, answer, timeSpentSeconds: questionTimesRef.current[questionIndex] || 0 })),
        }, { withCredentials: true });
        warningCountRef.current = response.data.warningCount;
        setWarningCount(response.data.warningCount);
        if (response.data.terminated) {
          terminatedRef.current = true;
          setIsTerminated(true);
          setWarningMessage("You have reached warning 5 of 5. The Aptitude assessment has been terminated and your recorded answers were submitted.");
          if (response.data.result) {
            setResultData(response.data.result);
            localStorage.removeItem("interviewiq_active_aptitude");
            onFinish?.(response.data.result);
          }
        }
      } catch (e) {
        setError(e.response?.data?.message || "Could not record this warning.");
        warningCountRef.current = Math.max(0, predictedCount - 1);
        setWarningCount(warningCountRef.current);
        warningPendingRef.current = false;
        setWarningOpen(false);
        incidentPending = false;
      }
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") warn();
      else {
        incidentPending = false;
        window.clearTimeout(resetTimer);
        if (warningPendingRef.current) setWarningOpen(true);
      }
    };
    const blur = () => warn();
    const focus = () => { incidentPending = false; window.clearTimeout(resetTimer); if (warningPendingRef.current) setWarningOpen(true); };
    const popstate = () => { warn(true); window.history.pushState({ assessment: true }, "", window.location.href); };
    window.history.pushState({ assessment: true }, "", window.location.href);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    window.addEventListener("popstate", popstate);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      window.removeEventListener("popstate", popstate);
      window.clearTimeout(resetTimer);
    };
  }, [assessment.interviewId, onFinish, persistAnswers, resultData]);

  const chooseAnswer = (choice) => {
    const updated = [...answersRef.current];
    updated[questionIndex] = String(choice);
    answersRef.current = updated;
    setAnswers(updated);
    persistAnswers(updated).catch(() => setError("Answer save is pending. Check your connection before submitting."));
    if (updated.length === totalQuestions && updated.every((value) => value !== "")) window.setTimeout(() => submit(false), 0);
  };

  if (isTerminated) return <><div className="min-h-screen" /><AssessmentWarningModal mode="Aptitude" count={warningCount} limit={warningLimit} terminated message={warningMessage || "Your Aptitude assessment has been terminated and your recorded answers were submitted."} onExit={() => { localStorage.removeItem("interviewiq_active_aptitude"); window.location.assign(`/aptitude-report/${assessment.interviewId}`); }} /></>;
  if (resultData) return <AptitudeResult data={resultData} />;
  const question = assessment.questions[questionIndex];

  return <main className="min-h-screen bg-gradient-to-br from-gray-50 to-emerald-50 px-4 py-8 sm:px-8"><div className="mx-auto max-w-4xl">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-sm"><div><p className="text-sm font-semibold text-emerald-700">Aptitude Assessment Â· {assessment.role}</p><h1 className="mt-1 text-xl font-bold text-gray-900">Placement Readiness Test</h1></div><div className={`rounded-xl px-4 py-2 font-mono text-xl font-bold ${timeLeft < 60 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`} aria-live="polite">{formatTime(timeLeft)}</div></header>
    <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-label="Aptitude test progress" aria-valuemin={0} aria-valuemax={totalQuestions} aria-valuenow={answers.filter((a) => a !== "").length}><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(answers.filter((a) => a !== "").length / totalQuestions) * 100}%` }} /></div><div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-500"><span>Question {questionIndex + 1} of {totalQuestions} Â· {answers.filter((a) => a !== "").length} attempted · {questionTimes[questionIndex] || 0}s on this question</span><span>{question.section} Â· {question.difficulty}</span></div>
      <h2 className="text-xl font-semibold leading-relaxed text-gray-900">{question.question}</h2>
      <div className="mt-6 grid gap-3">{question.options.map((option, index) => <button key={option} onClick={() => chooseAnswer(index)} className={`rounded-xl border p-4 text-left transition ${answers[questionIndex] === String(index) ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-gray-200 hover:border-emerald-300 hover:bg-gray-50"}`}><span className="mr-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold">{String.fromCharCode(65 + index)}</span>{option}</button>)}</div>
      <div className="mt-8 flex flex-wrap justify-between gap-3"><button disabled={questionIndex === 0} onClick={() => setQuestionIndex((v) => v - 1)} className="rounded-xl border border-gray-300 px-5 py-3 font-medium disabled:opacity-40">Previous</button><div className="flex gap-3"><button disabled={questionIndex >= totalQuestions - 1} onClick={() => setQuestionIndex((v) => v + 1)} className="rounded-xl bg-gray-100 px-5 py-3 font-medium disabled:opacity-40">Next</button><button disabled={busy} onClick={() => setConfirmSubmitOpen(true)} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Submittingâ€¦" : "Submit Test"}</button></div></div>
      <p className="mt-5 text-center text-sm text-gray-500">Page-leave warnings: {warningCount} / {warningLimit}. Please stay on the assessment page.</p>{error && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    </section><div className="mt-5 flex flex-wrap gap-2">{assessment.questions.map((_, index) => <button key={index} aria-label={`Go to question ${index + 1}`} onClick={() => setQuestionIndex(index)} className={`h-9 w-9 rounded-lg text-sm font-semibold ${index === questionIndex ? "bg-emerald-600 text-white" : answers[index] !== "" ? "bg-emerald-100 text-emerald-800" : "bg-white text-gray-500"}`}>{index + 1}</button>)}</div>
    <p className="mt-5 text-center text-xs text-gray-500">Page visibility and focus events may be monitored; browser monitoring cannot detect every form of activity.</p>
  </div><AssessmentWarningModal mode="Aptitude" count={warningCount} limit={warningLimit} message="Warning! You have left the aptitude assessment page. Please remain on this page until you complete the test. Repeated violations will result in automatic termination." open={warningOpen} onAcknowledge={() => { setWarningOpen(false); warningPendingRef.current = false; }} />{confirmSubmitOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="confirm-aptitude-submit-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><h2 id="confirm-aptitude-submit-title" className="text-xl font-bold text-slate-900">Submit Aptitude Test?</h2><p className="mt-3 text-slate-600">You cannot change your answers after submission. Submit your current answers now?</p><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setConfirmSubmitOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700">Keep working</button><button type="button" onClick={() => { setConfirmSubmitOpen(false); submit(false); }} className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">Submit test</button></div></section></div>}</main>;
}

function AptitudeResult({ data, journeyId = null }) {
  const result = data.aptitudeResults;
  if (!result) return <div className="p-10 text-center">Loading assessment results...</div>;
  const time = `${Math.floor(result.timeTakenSeconds / 60)}m ${result.timeTakenSeconds % 60}s`;

  return <main className="min-h-screen bg-gradient-to-br from-gray-50 to-emerald-50 px-4 py-8 sm:py-10"><div className="mx-auto max-w-5xl rounded-3xl bg-white p-6 shadow-xl sm:p-9">
    <p className="font-semibold text-emerald-700">Aptitude Test Performance</p>
    <h1 className="mt-2 text-3xl font-bold text-gray-900">Score: {result.totalScore} / {result.totalQuestions}</h1>
    <p className={`mt-3 font-semibold ${data.qualified ? "text-emerald-700" : "text-red-700"}`}>{data.qualified ? "Qualified — Level 2 is unlocked" : "Disqualified — 20 correct answers are required"}</p>
    <p className="mt-3 text-gray-600">{result.summary}</p>
    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{[["Attempted", result.attempted], ["Not attempted", result.unanswered], ["Correct", result.correct], ["Incorrect", result.incorrect], ["Total marks", `${result.totalScore}/${result.totalQuestions}`], ["Performance", `${result.performancePercentage ?? result.accuracy}%`]].map(([label, value]) => <div key={label} className="rounded-xl bg-gray-50 p-3"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-lg font-bold text-gray-900">{value}</p></div>)}</div>
    <p className="mt-4 text-sm text-gray-600">Total time: {time} · Average per question: {result.averageTimePerQuestionSeconds || 0}s</p>
    <section className="mt-6 grid gap-4 sm:grid-cols-2"><article className="rounded-2xl bg-emerald-50 p-4"><h2 className="font-bold text-emerald-900">Topics performing well</h2><p className="mt-2 text-sm text-emerald-900">{result.strongTopics?.length ? result.strongTopics.join(", ") : "Keep practising to build topic strengths."}</p></article><article className="rounded-2xl bg-amber-50 p-4"><h2 className="font-bold text-amber-900">Topics to improve</h2><p className="mt-2 text-sm text-amber-900">{result.weakTopics?.length ? result.weakTopics.join(", ") : "No major weak topics identified."}</p></article></section>
    <h2 className="mt-7 text-xl font-bold">Section breakdown</h2><div className="mt-3 grid gap-3 sm:grid-cols-2">{result.sections.map((section) => <article key={section.section} className="rounded-xl border border-gray-200 p-4"><div className="flex justify-between gap-3"><h3 className="font-semibold">{section.section}</h3><strong>{section.score}/{section.total}</strong></div><p className="mt-2 text-sm text-gray-600">{section.score / section.total >= 0.7 ? "Strength to build on" : "Area to practice"} · {section.attempted} attempted</p></article>)}</div>
    {result.recommendations?.length > 0 && <section className="mt-6 rounded-2xl border border-emerald-100 bg-emerald-50 p-5"><h2 className="font-bold text-emerald-900">Suggestions for improvement</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-emerald-900">{result.recommendations.map((tip, index) => <li key={index}>{tip}</li>)}</ul></section>}
    <h2 className="mt-7 text-xl font-bold">Time spent per question</h2><div className="mt-3 flex flex-wrap gap-2">{(result.questionTimeDetails || []).map((item) => <span key={item.questionNumber} className="rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-700">Q{item.questionNumber}: {item.seconds}s</span>)}</div>
    <h2 className="mt-7 text-xl font-bold">Incorrect answers</h2><div className="mt-3 space-y-3">{result.incorrectQuestions?.length ? result.incorrectQuestions.map((item) => <article key={item.questionNumber} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4"><p className="text-xs font-semibold text-gray-500">Q{item.questionNumber} · {item.topic}</p><p className="mt-1 font-medium">{item.question}</p><p className="mt-2 text-sm text-amber-900">Your answer: {item.yourAnswer} · Correct answer: {item.correctAnswer}</p></article>) : <p className="mt-2 text-sm text-gray-600">No incorrect attempted answers.</p>}</div>
    <h2 className="mt-7 text-xl font-bold">Answer review</h2><div className="mt-3 space-y-3">{data.questions.map((q, i) => <article key={i} className="rounded-xl border border-gray-200 p-4"><p className="text-xs font-semibold text-gray-500">{i + 1}. {q.section} · {q.topic} · {q.timeSpentSeconds || 0}s</p><p className="mt-1 font-medium">{q.question}</p><p className={`mt-2 text-sm ${q.answer !== "" && Number(q.answer) === q.correctIndex ? "text-emerald-700" : "text-amber-700"}`}>Your answer: {q.answer === "" ? "Unanswered" : q.options[Number(q.answer)]} · Correct answer: {q.options[q.correctIndex]}</p></article>)}</div>
    <div className="mt-8 flex flex-wrap gap-3">{journeyId ? <><button onClick={() => { localStorage.removeItem("interviewiq_active_aptitude"); window.location.assign(`/journey/${journeyId}`); }} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">{data.qualified ? "Continue to Technical Interview" : "View Journey Status"}</button><button onClick={() => window.location.assign("/journey")} className="rounded-xl border border-gray-300 px-5 py-3 font-semibold text-gray-700">All Journeys</button></> : <><button onClick={() => { localStorage.removeItem("interviewiq_active_aptitude"); window.location.assign("/standalone"); }} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">Start New Interview</button><button onClick={() => { localStorage.removeItem("interviewiq_active_aptitude"); window.location.assign("/history"); }} className="rounded-xl border border-gray-300 px-5 py-3 font-semibold text-gray-700">Interview History</button></>}</div>
  </div></main>;
}

export { AptitudeResult };
export default AptitudeAssessment;






