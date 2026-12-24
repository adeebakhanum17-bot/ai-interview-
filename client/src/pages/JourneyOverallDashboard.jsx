import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { ServerUrl } from "../App";

const SummaryCard = ({ title, score, subtitle, details }) => <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-bold text-slate-900">{title}</h2><p className="mt-2 text-3xl font-bold text-emerald-700">{score}</p><p className="mt-1 text-sm text-slate-600">{subtitle}</p>{details?.length > 0 && <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-700">{details.map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul>}</section>;

export default function JourneyOverallDashboard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { axios.get(`${ServerUrl}/api/journey/${id}/overall`, { withCredentials: true }).then((response) => setData(response.data)).catch((e) => setError(e.response?.data?.message || "Could not load the overall dashboard.")); }, [id]);
  if (error) return <main className="grid min-h-screen place-items-center p-6 text-center text-red-700">{error}</main>;
  if (!data) return <main className="grid min-h-screen place-items-center text-slate-500">Loading overall dashboard…</main>;
  const technicalDetails = [...(data.technical.dashboardAnalysis?.strongAreas || []).map((x) => `Strength: ${x}`), ...(data.technical.dashboardAnalysis?.skillGaps || []).map((x) => `Improve: ${x}`)];
  const hrDetails = [...(data.hr.dashboardAnalysis?.strongAreas || []).map((x) => `Strength: ${x}`), ...(data.hr.dashboardAnalysis?.skillGaps || []).map((x) => `Improve: ${x}`), ...(data.hr.dashboardAnalysis?.recommendations || []).slice(0, 2)];
  return <main className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-4 py-10"><div className="mx-auto max-w-6xl"><button onClick={() => navigate(`/journey/${id}`)} className="mb-5 text-sm font-semibold text-emerald-800">← Journey progress</button><p className="text-sm font-bold uppercase tracking-widest text-emerald-700">Journey completed</p><h1 className="mt-2 text-3xl font-bold text-slate-900">Overall Performance Dashboard</h1><p className="mt-2 text-slate-600">{data.role} · all three interview levels completed</p><div className="mt-8 grid gap-5 lg:grid-cols-3"><SummaryCard title="Aptitude" score={`${data.aptitude.results.correct}/30`} subtitle={`${data.aptitude.results.incorrect} incorrect · ${data.aptitude.results.attempted} attempted · ${data.aptitude.results.unanswered} unanswered · ${data.aptitude.qualificationStatus}`} details={[...(data.aptitude.results.strongTopics || []).map((x) => `Strength: ${x}`), ...(data.aptitude.results.weakTopics || []).map((x) => `Improve: ${x}`), ...(data.aptitude.results.recommendations || []).slice(0, 2)]} /><SummaryCard title="Technical" score={`${data.technical.score ?? 0}/10`} subtitle={`${data.technical.attemptedCount}/10 attempted · ${data.technical.qualificationStatus}`} details={technicalDetails} /><SummaryCard title="HR" score={`${data.hr.score ?? 0}/10`} subtitle={`${data.hr.attemptedCount}/5 attempted · ${data.hr.qualificationStatus}`} details={hrDetails} /></div><section className="mt-6 rounded-2xl bg-slate-900 p-6 text-white"><h2 className="text-xl font-bold">Journey summary</h2><p className="mt-2 text-slate-200">Your strongest areas and recommendations are based on the saved aptitude, technical, and HR reports.</p>{[data.technical.dashboardAnalysis?.summary, data.hr.dashboardAnalysis?.summary].filter(Boolean).map((text, i) => <p key={i} className="mt-3 text-sm text-slate-200">{text}</p>)}</section></div></main>;
}
