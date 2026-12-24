import React from 'react'
// eslint-disable-next-line no-unused-vars -- motion is referenced as a JSX namespace by this project's lint config.
import { motion } from "motion/react"
import {
    FaUserTie,
    FaBriefcase,
    FaFileUpload,
    FaMicrophoneAlt,
    FaChartLine,
    FaLock,
    FaArrowDown,
    FaCalculator,
    FaCode,
    FaUsers,
    FaCheckCircle,
    FaCog,
} from "react-icons/fa";
import { useState, useRef } from 'react';
import axios from "axios"
import { ServerUrl } from '../App';
import { useDispatch, useSelector } from 'react-redux';
import { setUserData } from '../redux/userSlice';
function Step1SetUp({ onStart, journeyContext = null }) {
    const {userData}= useSelector((state)=>state.user)
    const dispatch = useDispatch()
    const aptitudeRequestKey = useRef(globalThis.crypto.randomUUID());
    const interviewRequestKey = useRef(globalThis.crypto.randomUUID());
    const [role, setRole] = useState(journeyContext?.role || "");
    const [experience, setExperience] = useState(journeyContext?.experience || "");
    const [jobDescription, setJobDescription] = useState(journeyContext?.jobDescription || "");
    const [companyName, setCompanyName] = useState(journeyContext?.companyName || "");
    const [mode, setMode] = useState(journeyContext?.mode || "");
    const [resumeFile, setResumeFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [projects, setProjects] = useState(journeyContext?.projects || []);
    const [skills, setSkills] = useState(journeyContext?.skills || []);
    const [resumeText, setResumeText] = useState(journeyContext?.resumeText || "");
    const [analysisDone, setAnalysisDone] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [setupError, setSetupError] = useState("");
    const [generatingDescription, setGeneratingDescription] = useState(false);


    const handleUploadResume = async () => {
        if (!resumeFile || analyzing) return;
        setAnalyzing(true)

        const formdata = new FormData()
        formdata.append("resume", resumeFile)

        try {
            const result = await axios.post(ServerUrl + "/api/interview/resume", formdata, { withCredentials: true })

            console.log(result.data)

            if (!journeyContext) { setRole(result.data.role || ""); setExperience(result.data.experience || ""); }
            setProjects(result.data.projects || []);
            setSkills(result.data.skills || []);
            setResumeText(result.data.resumeText || "");
            setAnalysisDone(true);

            setAnalyzing(false);

        } catch (error) {
            console.log(error)
            setAnalyzing(false);
        }
    }

    const generateJobDescription = async () => {
        if (!role.trim() || generatingDescription) return;
        setGeneratingDescription(true);
        setSetupError("");
        try {
            const result = await axios.post(`${ServerUrl}/api/interview/job-description`, { role }, { withCredentials: true });
            setJobDescription(result.data.jobDescription || "");
        } catch (error) {
            setSetupError(error.response?.data?.message || "Could not generate a job description. You can enter one manually.");
        } finally { setGeneratingDescription(false); }
    };

    const handleStart = async () => {
        if (loading) return;
        if (mode === "Aptitude") {
            setLoading(true);
            setSetupError("");
            try {
                const result = await axios.post(ServerUrl + "/api/interview/aptitude/start", { role, experience, jobDescription, companyName, resumeText, projects, skills, journeyId: journeyContext?.journeyId, requestKey: aptitudeRequestKey.current }, { withCredentials: true });
                dispatch(setUserData({ ...userData, credits: result.data.creditsLeft }));
                onStart({ ...result.data, mode: "Aptitude" });
            } catch (error) {
                setSetupError(error.response?.data?.message || "Could not start the aptitude assessment. Please try again.");
            } finally { setLoading(false); }
            return;
        }
        setLoading(true)
        setSetupError("")
        try {
           const result = await axios.post(ServerUrl + "/api/interview/generate-questions" , {role, experience, mode, resumeText, projects, skills, journeyId: journeyContext?.journeyId, requestKey: journeyContext ? undefined : interviewRequestKey.current} , {withCredentials:true}) 
           setLoading(false)
           onStart({ ...result.data, mode, role, experience, resumeText, projects, skills })

        } catch (error) {
            console.log(error)
            setSetupError(error.response?.data?.message || "Could not start the AI interview. Please try again.")
            setLoading(false)
        }
    }
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className='min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-100 via-teal-50 to-emerald-100 px-4 py-6 sm:px-6'>

            <div className='w-full max-w-7xl bg-white/70 rounded-[2rem] shadow-xl grid md:grid-cols-[1.12fr_0.88fr] gap-3 overflow-hidden'>

                <motion.div initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.7 }} className='relative bg-gradient-to-br from-emerald-50 to-teal-50 p-8 lg:p-10 flex flex-col justify-center'>
                    <h2 className="text-3xl font-extrabold text-slate-900">{journeyContext ? "Your Interview Journey" : "Standalone Interview Setup"}</h2>
                    <p className="mt-3 text-lg text-slate-700">{journeyContext ? "Complete each round to unlock the next level." : "Choose an interview type and start an independent attempt."}</p>
                    <div className="mt-8 space-y-4">
                        {[
                            { key: "aptitude", number: "01", title: "Aptitude Test", details: "30 questions | 30 minutes | 20 correct to qualify", icon: <FaCalculator /> },
                            { key: "technical", number: "02", title: "Technical Interview", details: "10 resume based questions | 1 minute each | 2 warnings", icon: <FaCode /> },
                            { key: "hr", number: "03", title: "HR Interview", details: "5 questions | 1 minute each | camera and behaviour analysis", icon: <FaUsers /> },
                        ].map((level, index) => {
                            const rawStatus = journeyContext?.levels?.[level.key]?.status;
                            const status = journeyContext ? (rawStatus === "Not Started" && index === 0 ? "Start Available" : rawStatus || (index === 0 ? "Start Available" : "Locked")) : "Available";
                            const locked = Boolean(journeyContext && status === "Locked");
                            const complete = ["Qualified", "Completed"].includes(status);
                            return <React.Fragment key={level.key}>
                                <article className={`rounded-2xl border p-4 ${locked ? "border-slate-200 bg-white/60 opacity-70" : complete ? "border-emerald-300 bg-emerald-50/70" : "border-emerald-200 bg-white/85"}`}>
                                    <div className="flex items-center gap-3"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl ${level.key === "technical" ? "bg-blue-100 text-blue-700" : level.key === "hr" ? "bg-purple-100 text-purple-700" : "bg-emerald-100 text-emerald-700"}`}>{level.icon}</span><div className="min-w-0 flex-1"><p className="text-xs font-bold tracking-widest text-slate-500">LEVEL {level.number}</p><h3 className="font-bold text-slate-900">{level.title}</h3><p className="mt-1 text-xs text-slate-600">{level.details}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${locked ? "bg-slate-100 text-slate-600" : complete ? "bg-emerald-600 text-white" : "bg-emerald-100 text-emerald-900"}`}>{locked ? <><FaLock className="mr-1 inline" />Locked</> : status}</span></div>
                                    {level.key === "aptitude" && status === "Qualified" && <p className="mt-3 text-sm font-semibold text-emerald-800">Qualified - Technical Interview is unlocked.</p>}
                                    {level.key === "technical" && status === "Qualified" && <p className="mt-3 text-sm font-semibold text-emerald-800">Qualified - HR Interview is unlocked.</p>}
                                </article>
                                {journeyContext && index < 2 && <div className="-my-3 flex justify-center"><span className="z-10 grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs text-white">?</span></div>}
                            </React.Fragment>;
                        })}
                    </div>
                    <p className="mt-6 font-semibold text-slate-800">Current balance: {userData?.credits ?? 0} credits · 50 credits per started interview</p>
                </motion.div>
                <motion.div
                    initial={{ x: 80, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.7 }}
                    className="m-1 rounded-[1.75rem] bg-white p-6 sm:p-8 lg:p-10">

                    <h2 className='mb-8 flex items-center gap-4 text-3xl font-extrabold text-slate-900'>
                        <FaCog className="text-4xl text-blue-900" />{journeyContext ? `${mode} Journey Setup` : "Interview Setup"}
                    </h2>


                    <div className='space-y-6'>

                        <div className='relative'>
                            <FaUserTie className='absolute top-4 left-4 text-gray-400' />

                            <input type='text' placeholder='Enter role' maxLength={120}
                                className='w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 outline-none transition'
                                onChange={(e) => setRole(e.target.value)} value={role} readOnly={Boolean(journeyContext && mode !== "Aptitude")} required />
                        </div>

                        <div className="relative">
                            <FaMicrophoneAlt className="absolute left-4 top-4 text-gray-400" />
                            <select
                                aria-label="Type of interview"
                                value={mode}
                                onChange={(event) => { setMode(event.target.value); setSetupError(""); }}
                                className="w-full appearance-none rounded-2xl border-2 border-slate-200 bg-white py-4 pl-12 pr-4 font-medium text-slate-700 outline-none transition focus:border-emerald-400"
                            >
                                <option value="" disabled>Select interview type</option>
                                <option value="Technical">Technical Interview</option>
                                <option value="HR">HR Interview</option>
                                <option value="Aptitude">Aptitude Test (30 minutes)</option>
                            </select>
                        </div>


                        {!mode && !journeyContext && <div className='relative'>
                            <FaBriefcase className='absolute top-4 left-4 text-gray-400' />

                            <input type='text' placeholder='Experience (e.g. 2 years)' maxLength={2000}
                                className='w-full rounded-2xl border-2 border-slate-200 py-4 pl-12 pr-4 outline-none transition focus:border-emerald-400'
                                onChange={(e) => setExperience(e.target.value)} value={experience} />



                        </div>}

                        {mode === "Aptitude" && <>
                            <div className="space-y-2"><div className="flex items-center justify-between gap-3"><label htmlFor="aptitudeJobDescription" className="text-sm font-semibold text-slate-700">Job Description</label><button type="button" onClick={generateJobDescription} disabled={!role.trim() || generatingDescription} className="text-sm font-semibold text-emerald-700 hover:text-emerald-900 disabled:opacity-50">{generatingDescription ? "Generating…" : "Generate for this role"}</button></div><textarea id="aptitudeJobDescription" value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} maxLength={12000} rows={5} placeholder="Generate or enter a job description (optional)" className="w-full resize-y rounded-2xl border-2 border-slate-200 px-4 py-3 outline-none transition focus:border-emerald-400" /></div>
                            <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} maxLength={120} placeholder="Company Name (Optional)" className="w-full rounded-2xl border-2 border-slate-200 px-4 py-4 outline-none transition focus:border-emerald-400" />
                        </>}

                        {setupError && (
                            <p className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'>
                                {setupError}
                            </p>
                        )}

                        {mode !== "Aptitude" && (
                            <motion.div
                                whileHover={{ scale: 1.02 }}
                                onClick={() => document.getElementById("resumeUpload").click()}
                                className={`border-2 border-dashed rounded-3xl p-7 text-center cursor-pointer transition ${resumeText ? "border-emerald-300 bg-emerald-50/70" : "border-slate-300 hover:border-emerald-500 hover:bg-emerald-50"}`}>

                                <FaFileUpload className='text-4xl mx-auto text-green-600 mb-3' />

                                <input type="file"
                                    accept="application/pdf"
                                    id="resumeUpload"
                                    className='hidden'
                                    onChange={(e) => { setResumeFile(e.target.files[0] || null); if (e.target.files[0]) { setAnalysisDone(false); setResumeText(""); } }} />

                                <p className='text-gray-600 font-medium'>
                                    {resumeFile ? resumeFile.name : resumeText ? "Resume analyzed · choose another PDF to replace" : mode ? "Click to upload resume (Required)" : "Click to upload resume (Optional)"}
                                </p>
                                {resumeText && <p className="mt-2 text-xs font-semibold text-emerald-700">Resume Analysis Ready</p>}

                                {resumeFile && (
                                    <motion.button
                                        whileHover={{ scale: 1.02 }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleUploadResume()
                                        }}

                                        className='mt-4 bg-gray-900 text-white px-5 py-2 rounded-lg hover:bg-gray-800 transition'>
                                        {analyzing ? "Analyzing..." : "Analyze Resume"}



                                    </motion.button>)}

                            </motion.div>


                        )}


                        {mode && mode !== "Aptitude" && !resumeText.trim() && <p className='rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800'>{resumeFile ? "Select Analyze Resume to finish processing your resume before starting." : "Upload and analyze a resume to enable this interview."}</p>}

                        {!role.trim() && <p className='text-sm text-gray-500'>Enter a job role to enable Start Interview.</p>}
                        {!mode && <p className='text-sm text-gray-500'>Select an interview type to continue.</p>}

                        {mode !== "Aptitude" && analysisDone && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className='bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-4'>
                                <h3 className='text-lg font-semibold text-gray-800'>
                                    Resume Analysis Result</h3>

                                {projects.length > 0 && (
                                    <div>
                                        <p className='font-medium text-gray-700 mb-1'>
                                            Projects:</p>

                                        <ul className='list-disc list-inside text-gray-600 space-y-1'>
                                            {projects.map((p, i) => (
                                                <li key={i}>{p}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {skills.length > 0 && (
                                    <div>
                                        <p className='font-medium text-gray-700 mb-1'>
                                            Skills:</p>

                                        <div className='flex flex-wrap gap-2'>
                                            {skills.map((s, i) => (
                                                <span key={i} className='bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm'>{s}</span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                            </motion.div>
                        )}


                        <motion.button
                        onClick={handleStart}
                            disabled={!role.trim() || !mode || (["Technical", "HR"].includes(mode) && !resumeText.trim()) || loading}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.95 }}
                            className='w-full disabled:bg-gray-600 bg-green-600 hover:bg-green-700 text-white py-3 rounded-full text-lg font-semibold transition duration-300 shadow-md'>
                            {loading ? "Starting...": mode === "Technical" ? "Start Technical Interview" : mode === "HR" ? "Start HR Interview" : mode === "Aptitude" ? "Start Aptitude Test" : "Start Interview"}


                        </motion.button>
                    </div>

                </motion.div>
            </div>

        </motion.div>
    )
}

export default Step1SetUp




