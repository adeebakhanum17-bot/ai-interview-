import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import { ServerUrl } from "../App";
import { AptitudeResult } from "../components/AptitudeAssessment";

export default function AptitudeReport() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    axios.get(`${ServerUrl}/api/interview/aptitude/report/${id}`, { withCredentials: true })
      .then((response) => { if (active) setData(response.data); })
      .catch((e) => { if (active) setError(e.response?.data?.message || "Could not load aptitude results."); });
    return () => { active = false; };
  }, [id]);
  if (error) return <div className="flex min-h-screen items-center justify-center px-6 text-center text-red-700">{error}</div>;
  if (!data) return <div className="flex min-h-screen items-center justify-center text-gray-500">Loading results…</div>;
  return <AptitudeResult data={data} journeyId={data.journeyId} />;
}
