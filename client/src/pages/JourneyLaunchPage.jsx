import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ServerUrl } from "../App";

export default function JourneyLaunchPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const launch = async () => {
      try {
        const response = await axios.get(`${ServerUrl}/api/journey/history`, { withCredentials: true });
        if (!active) return;
        const current = response.data.find((item) => ["Not Started", "In Progress"].includes(item.status));
        if (current) {
          const level = current.currentLevel;
          const levelData = current.levels[level.toLowerCase()];
          if (levelData?.status === "In Progress" && levelData.interviewId) {
            if (level === "Aptitude") { localStorage.removeItem("interviewiq_active_interview"); localStorage.setItem("interviewiq_active_aptitude", levelData.interviewId); }
            else { localStorage.removeItem("interviewiq_active_aptitude"); localStorage.setItem("interviewiq_active_interview", levelData.interviewId); }
            navigate("/run-interview", { replace: true });
          } else navigate(`/journey/${current.journeyId}/setup?level=${level}`, { replace: true });
          return;
        }
        const created = await axios.post(`${ServerUrl}/api/journey`, {}, { withCredentials: true });
        if (active) navigate(`/journey/${created.data.journeyId}/setup?level=Aptitude`, { replace: true });
      } catch (e) {
        if (active) setError(e.response?.data?.message || "Could not open Your Interview Journey.");
      } finally { if (active) setLoading(false); }
    };
    launch();
    return () => { active = false; };
  }, [navigate]);
  return <main className="grid min-h-screen place-items-center bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-6 text-center">{error ? <div><p role="alert" className="text-red-700">{error}</p><button onClick={() => navigate("/journey")} className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-white">View Journey History</button></div> : <p className="text-slate-500">{loading ? "Opening Your Interview Journey…" : "Loading interview setup…"}</p>}</main>;
}
