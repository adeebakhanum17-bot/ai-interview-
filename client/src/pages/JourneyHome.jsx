import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ServerUrl } from "../App";

export default function JourneyHome() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const openJourney = async () => {
      try {
        const response = await axios.get(`${ServerUrl}/api/journey/history`, { withCredentials: true });
        if (!active) return;
        const current = response.data.find((item) => ["Not Started", "In Progress"].includes(item.status));
        if (current) {
          navigate(`/journey/${current.journeyId}`, { replace: true });
          return;
        }
        const created = await axios.post(`${ServerUrl}/api/journey`, {}, { withCredentials: true });
        if (active) navigate(`/journey/${created.data.journeyId}`, { replace: true });
      } catch (e) {
        if (active) setError(e.response?.data?.message || "Could not open Your Interview Journey.");
      } finally { if (active) setLoading(false); }
    };
    openJourney();
    return () => { active = false; };
  }, [navigate]);
  return <main className="grid min-h-screen place-items-center bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-6 text-center">{error ? <div><p role="alert" className="text-red-700">{error}</p><button onClick={() => navigate("/")} className="mt-4 rounded-lg bg-emerald-700 px-4 py-2 text-white">Home</button></div> : <p className="text-slate-500">{loading ? "Opening Your Interview Journey…" : "Loading journey progress…"}</p>}</main>;
}
