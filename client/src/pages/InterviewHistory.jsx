import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from "axios"
import { ServerUrl } from '../App'
import { FaArrowLeft } from 'react-icons/fa'
import { useSelector } from 'react-redux'

function InterviewHistory() {
  const [interviews, setInterviews] = useState([])
  const [transactions, setTransactions] = useState([])
  const { userData } = useSelector((state) => state.user)
  const navigate = useNavigate()

  useEffect(() => {
    axios.get(`${ServerUrl}/api/interview/get-interview`, { withCredentials: true }).then((result) => setInterviews(result.data)).catch(console.error)
    axios.get(`${ServerUrl}/api/interview/credit-history`, { withCredentials: true }).then((result) => setTransactions(result.data)).catch(console.error)
  }, [])

  return <div className='min-h-screen bg-linear-to-br from-gray-50 to-emerald-50 py-10'>
    <div className='w-[90vw] lg:w-[70vw] max-w-[90%] mx-auto'>
      <div className='mb-10 flex flex-wrap items-start justify-between gap-4'>
        <div className='flex items-start gap-4'>
          <button onClick={() => navigate('/')} className='mt-1 rounded-full bg-white p-3 shadow hover:shadow-md'><FaArrowLeft className='text-gray-600' /></button>
          <div><h1 className='text-3xl font-bold text-gray-800'>Interview History</h1><p className='mt-2 text-gray-500'>Your saved standalone interview attempts and results</p></div>
        </div>
        <div className='flex items-center gap-3'><span className='rounded-full bg-emerald-100 px-4 py-2 font-semibold text-emerald-800'>Balance: {userData?.credits ?? 0} credits</span><button onClick={() => navigate('/standalone')} className='rounded-full bg-emerald-600 px-5 py-2 font-semibold text-white'>Start New Interview</button></div>
      </div>
      {!interviews.length ? <div className='rounded-2xl bg-white p-10 text-center shadow'><p className='text-gray-500'>No interviews found. Start your first interview.</p></div> : <div className='grid gap-5'>
        {interviews.map((item) => <div key={item._id} className='rounded-2xl border border-gray-100 bg-white p-6 shadow-md'>
          <div className='flex flex-wrap items-center justify-between gap-4'>
            <div><h3 className='text-lg font-semibold text-gray-800'>{item.role}</h3><p className='mt-1 text-sm text-gray-500'>{item.mode} · {item.mode === 'Aptitude' ? '30 minute assessment' : `${item.totalQuestions} questions`}</p><p className='mt-2 text-xs text-gray-400'>{new Date(item.createdAt).toLocaleString()}</p></div>
            <div className='flex flex-wrap items-center gap-4'><div className='text-right'><p className='text-xl font-bold text-emerald-600'>{item.finalScore || 0}/{item.mode === 'Aptitude' ? 30 : item.totalQuestions || (item.mode === 'HR' ? 5 : 10)}</p><p className='text-xs text-gray-400'>Score</p></div><span className={`rounded-full px-4 py-1 text-xs font-semibold ${item.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : item.status === 'Incompleted' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>{item.status}</span>{item.status === 'completed' && <button onClick={() => navigate(item.mode === 'Aptitude' ? `/aptitude-report/${item._id}` : `/report/${item._id}`)} className='rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white'>View Result</button>}</div>
          </div>
        </div>)}
      </div>}
      <section className='mt-10 rounded-2xl bg-white p-6 shadow'><h2 className='text-xl font-bold text-gray-800'>Credit Transaction History</h2>{transactions.length ? <div className='mt-4 divide-y'>{transactions.map((item) => <div key={item.transactionId} className='flex flex-wrap justify-between gap-3 py-3 text-sm'><div><p className='font-semibold text-gray-800'>{item.description}</p><p className='text-gray-500'>{new Date(item.transactionDate).toLocaleString()} · Attempt {String(item.interviewAttemptId).slice(-8)}</p></div><p className='font-semibold text-rose-700'>-{item.creditsDeducted} credits · {item.previousBalance} → {item.newBalance}</p></div>)}</div> : <p className='mt-3 text-gray-500'>No credit transactions yet.</p>}</section>
    </div>
  </div>
}

export default InterviewHistory
