import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import { ServerUrl } from "../App";
import Step1SetUp from "../components/Step1SetUp";

export default function JourneySetupPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const mode = search.get("level");
  const navigate = useNavigate();
  const [journey, setJourney] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { axios.get(`${ServerUrl}/api/journey/${id}`, { withCredentials: true }).then((response) => setJourney(response.data)).catch((e) => setError(e.response?.data?.message || "Could not open journey setup.")); }, [id]);
  if (error) return <main className="grid min-h-screen place-items-center p-6 text-center text-red-700">{error}</main>;
  if (!journey) return <main className="grid min-h-screen place-items-center text-slate-500">Loading setup…</main>;
  const isAvailable = mode === "Aptitude" ? journey.currentLevel === "Aptitude" : mode === "Technical" ? journey.currentLevel === "Technical" && journey.levels.aptitude.status === "Qualified" : mode === "HR" && journey.currentLevel === "HR" && journey.levels.technical.status === "Qualified";
  if (!isAvailable) return <main className="grid min-h-screen place-items-center p-6 text-center"><div><p className="text-slate-700">This interview level is locked or already complete.</p><button onClick={() => navigate(`/journey/${id}`)} className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-white">Return to Journey</button></div></main>;
  return <Step1SetUp journeyContext={{ journeyId: id, mode, role: journey.role, jobDescription: journey.jobDescription, companyName: journey.companyName, resumeText: journey.resumeText, levels: journey.levels }} onStart={(data) => { if (data.mode === "Aptitude") { localStorage.removeItem("interviewiq_active_interview"); localStorage.setItem("interviewiq_active_aptitude", data.interviewId); } else { localStorage.removeItem("interviewiq_active_aptitude"); localStorage.setItem("interviewiq_active_interview", data.interviewId); } navigate("/run-interview"); }} />;
}
