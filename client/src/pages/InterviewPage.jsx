import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { ServerUrl } from '../App'
import { useLocation, useNavigate } from 'react-router-dom'
import Step1SetUp from '../components/Step1SetUp'
import Step2Interview from '../components/Step2Interview'
import Step3Report from '../components/Step3Report'
import AptitudeAssessment from '../components/AptitudeAssessment'

function InterviewPage() {
  const [step, setStep] = useState(1)
  const [interviewData, setInterviewData] = useState(null)
  const [restoring, setRestoring] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()
  const isRunnerRoute = location.pathname === '/run-interview'

  useEffect(() => {
    let current = true
    const restore = async () => {
      if (!isRunnerRoute) {
        setInterviewData(null)
        setStep(1)
        setRestoring(false)
        return
      }
      const aptitudeId = localStorage.getItem('interviewiq_active_aptitude')
      const interviewId = localStorage.getItem('interviewiq_active_interview')
      let restored = false
      try {
        if (aptitudeId) {
          const response = await axios.get(`${ServerUrl}/api/interview/aptitude/session/${aptitudeId}`, { withCredentials: true })
          if (!current) return
          if (response.data.status === 'Incompleted') {
            setInterviewData({ ...response.data, mode: 'Aptitude' })
            setStep(2)
            restored = true
          } else localStorage.removeItem('interviewiq_active_aptitude')
        } else if (interviewId) {
          const response = await axios.get(`${ServerUrl}/api/interview/session/${interviewId}`, { withCredentials: true })
          if (!current) return
          if (response.data.status === 'Incompleted') {
            const resumeIndex = Math.max(0, response.data.questions.findIndex((question) => !question.submittedAt))
            setInterviewData({ ...response.data, resumeIndex })
            setStep(2)
            restored = true
          } else localStorage.removeItem('interviewiq_active_interview')
        }
      } catch {
        localStorage.removeItem('interviewiq_active_aptitude')
        localStorage.removeItem('interviewiq_active_interview')
      } finally {
        if (current) {
          setRestoring(false)
          if (!restored) navigate('/interview', { replace: true })
        }
      }
    }
    restore()
    return () => { current = false }
  }, [isRunnerRoute, navigate])

  if (restoring) return <div className="flex min-h-screen items-center justify-center text-gray-500">Loading Interview Setup…</div>
  return <div className='min-h-screen bg-gray-50'>
    {step === 1 && <Step1SetUp onStart={(data) => {
      localStorage.removeItem('interviewiq_active_aptitude')
      localStorage.removeItem('interviewiq_active_interview')
      if (data.mode === 'Aptitude') localStorage.setItem('interviewiq_active_aptitude', data.interviewId)
      else localStorage.setItem('interviewiq_active_interview', data.interviewId)
      setRestoring(true)
      navigate('/run-interview')
    }} />}
    {step === 2 && (interviewData?.mode === 'Aptitude'
      ? <AptitudeAssessment assessment={interviewData} onFinish={(result) => {
          localStorage.removeItem('interviewiq_active_aptitude')
          navigate(`/aptitude-report/${result.interviewId || interviewData.interviewId}`)
        }} />
      : <Step2Interview interviewData={interviewData} onFinish={(report) => {
          localStorage.removeItem('interviewiq_active_interview')
          if (report?.interviewId) navigate(`/report/${report.interviewId}`)
          else { setInterviewData(report); setStep(3) }
        }} />)}
    {step === 3 && <Step3Report report={interviewData} />}
  </div>
}

export default InterviewPage
