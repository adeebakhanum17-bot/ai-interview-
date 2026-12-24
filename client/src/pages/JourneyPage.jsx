import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ServerUrl } from "../App";

const levels = [
  { key: "aptitude", name: "Aptitude Test", number: "01", detail: "30 questions · 30 minutes · qualify with 20 correct answers", mode: "Aptitude" },
  { key: "technical", name: "Technical Interview", number: "02", detail: "10 resume based questions · 1 minute each · 2 warnings", mode: "Technical" },
  { key: "hr", name: "HR Interview", number: "03", detail: "5 questions · 1 minute each · camera and behaviour analysis", mode: "HR" },
];

function JourneyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [journey, setJourney] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { axios.get(`${ServerUrl}/api/journey/${id}`, { withCredentials: true }).then((response) => setJourney(response.data)).catch((e) => setError(e.response?.data?.message || "Could not load this journey.")); }, [id]);
  const action = (item) => {
    const status = journey.levels[item.key].status;
    if (status === "Locked") return null;
    if (["Completed", "Qualified", "Disqualified"].includes(status) && journey.levels[item.key].interviewId) return <button onClick={() => navigate(item.mode === "Aptitude" ? `/aptitude-report/${journey.levels[item.key].interviewId}` : `/report/${journey.levels[item.key].interviewId}`)} className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800">View Result</button>;
    if (journey.status === "Disqualified") return null;
    if (status === "In Progress" && journey.levels[item.key].interviewId) return <button onClick={() => { const interviewId = journey.levels[item.key].interviewId; if (item.mode === "Aptitude") { localStorage.removeItem("interviewiq_active_interview"); localStorage.setItem("interviewiq_active_aptitude", interviewId); } else { localStorage.removeItem("interviewiq_active_aptitude"); localStorage.setItem("interviewiq_active_interview", interviewId); } navigate("/run-interview"); }} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Resume Interview</button>;
    return <button onClick={() => navigate(`/journey/${id}/setup?level=${item.mode}`)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Start {item.mode}</button>;
  };
  if (error) return <main className="grid min-h-screen place-items-center p-6 text-center text-red-700">{error}</main>;
  if (!journey) return <main className="grid min-h-screen place-items-center text-slate-500">Loading journey…</main>;
  return <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-4 py-10"><div className="mx-auto max-w-5xl"><button onClick={() => navigate("/journey")} className="mb-5 text-sm font-semibold text-emerald-800">← All journeys</button><header className="mb-8"><p className="text-sm font-bold uppercase tracking-widest text-emerald-700">Journey progress</p><h1 className="mt-2 text-3xl font-bold text-slate-900">{journey.role || "Set up your Aptitude test"}</h1><p className="mt-2 text-slate-600">{journey.status} · Current level: {journey.currentLevel}</p></header><div className="relative space-y-5">{levels.map((item, index) => { const level = journey.levels[item.key]; const unlocked = item.key === "aptitude" ? level.status !== "Locked" : level.status !== "Locked"; const status = level.status; return <article key={item.key} className={`relative rounded-2xl border bg-white p-6 shadow-sm ${unlocked ? "border-emerald-200" : "border-slate-200 opacity-75"}`}><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><span className={`grid h-12 w-12 place-items-center rounded-full text-sm font-bold ${unlocked ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{item.number}</span><div><h2 className="text-xl font-bold text-slate-900">{item.name}</h2><p className="mt-1 text-sm text-slate-600">{item.detail}</p><p className="mt-2 text-sm font-semibold text-slate-700">Status: {status}</p>{item.key === "aptitude" && level.correct !== null && <p className="text-sm text-slate-600">Score: {level.correct}/30</p>}</div></div><div className="flex items-center gap-3"><span aria-label={unlocked ? "Unlocked" : "Locked"} className="text-xl">{unlocked ? "🔓" : "🔒"}</span>{action(item)}</div></div><div className="mt-4 h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${["Qualified", "Completed"].includes(status) ? "w-full bg-emerald-500" : status === "In Progress" ? "w-1/2 bg-emerald-400" : "w-0"}`} /></div>{index < 2 && <div className="absolute -bottom-5 left-11 h-5 border-l-2 border-dashed border-emerald-300" />}</article>; })}</div>{journey.currentLevel === "Complete" && <button onClick={() => navigate(`/journey/${id}/overall`)} className="mt-7 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white">Open Overall Performance Dashboard</button>}</div></main>;
}

export default JourneyPage;
