import React from 'react'
import { Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Auth from './pages/Auth'
import { useEffect } from 'react'
import axios from 'axios'
import { useDispatch } from 'react-redux'
import { setUserData } from './redux/userSlice'
import InterviewPage from './pages/InterviewPage'
import InterviewHistory from './pages/InterviewHistory'
import Pricing from './pages/Pricing'
import InterviewReport from './pages/InterviewReport'
import AptitudeReport from './pages/AptitudeReport'
import JourneyHome from './pages/JourneyHome'
import JourneyPage from './pages/JourneyPage'
import JourneySetupPage from './pages/JourneySetupPage'
import JourneyOverallDashboard from './pages/JourneyOverallDashboard'

const configuredServerUrl = import.meta.env.VITE_SERVER_URL?.trim()
export const ServerUrl = configuredServerUrl
  ? (configuredServerUrl.startsWith("/") || configuredServerUrl.includes("://") ? configuredServerUrl : `https://${configuredServerUrl}`).replace(/\/$/, "")
  : (import.meta.env.DEV ? "http://localhost:8000" : "")

function App() {

  const dispatch = useDispatch()
  useEffect(()=>{
    const getUser = async () => {
      try {
        const result = await axios.get(ServerUrl + "/api/user/current-user", {withCredentials:true})
        dispatch(setUserData(result.data))
      } catch (error) {
        console.log(error)
        dispatch(setUserData(null))
      }
    }
    getUser()

  },[dispatch])
  return (
    <Routes>
      <Route path='/' element={<Home/>}/>
      <Route path='/auth' element={<Auth/>}/>
      <Route path='/interview' element={<InterviewPage/>}/>
      <Route path='/run-interview' element={<InterviewPage/>}/>
      <Route path='/standalone' element={<InterviewPage/>}/>
      <Route path='/history' element={<InterviewHistory/>}/>
      <Route path='/pricing' element={<Pricing/>}/>
      <Route path='/report/:id' element={<InterviewReport/>}/>
      <Route path='/aptitude-report/:id' element={<AptitudeReport/>}/>
      <Route path='/journey' element={<JourneyHome/>}/>
      <Route path='/journey/:id' element={<JourneyPage/>}/>
      <Route path='/journey/:id/setup' element={<JourneySetupPage/>}/>
      <Route path='/journey/:id/overall' element={<JourneyOverallDashboard/>}/>



    </Routes>
  )
}

export default App
