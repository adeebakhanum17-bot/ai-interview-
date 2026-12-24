import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import axios from "axios"
import { ServerUrl } from '../App';
import Step3Report from '../components/Step3Report';
function InterviewReport() {
  const {id} = useParams()
  const [report,setReport] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate()
   
  useEffect(()=>{
    let isCurrent = true;
    const fetchReport = async () => {
      setIsLoading(true);
      setErrorMessage("");
      setReport(null);
      try {
        const result = await axios.get(ServerUrl + "/api/interview/report/" + id, {
          withCredentials: true,
          timeout: 15000,
        })
        if (!result.data || !Array.isArray(result.data.questionWiseScore)) {
          throw new Error("The saved interview report has an invalid format.");
        }
        if (isCurrent) setReport(result.data)
      } catch (error) {
        if (isCurrent) setErrorMessage(error.response?.data?.message || error.message || "Unable to load this interview report.")
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }

    if (id) fetchReport()
    else {
      setErrorMessage("A valid interview report ID is required.")
      setIsLoading(false)
    }

    return () => { isCurrent = false }
  },[id])

  if (isLoading) {
    return (
    <div className="min-h-screen flex items-center justify-center px-6">
        <p className="text-gray-500 text-lg">Loading Report...</p>
      </div>
    );
  }

  if (!report) {
    return <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-red-600 text-lg">{errorMessage}</p>
      <div className="flex gap-3">
        <button onClick={() => window.location.reload()} className="rounded-lg bg-emerald-600 px-4 py-2 text-white">Try again</button>
        <button onClick={() => navigate("/history")} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700">Interview history</button>
      </div>
    </div>
  }

  return <Step3Report report={report}/>
}

export default InterviewReport
