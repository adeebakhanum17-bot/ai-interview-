import React from 'react'
import { FaArrowLeft } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
// eslint-disable-next-line no-unused-vars -- motion is referenced as a JSX namespace by this project's lint config.
import { motion } from "motion/react"
import { buildStyles, CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

function Step3Report({ report }) {
  const navigate = useNavigate()
  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 text-lg">Loading Report...</p>
      </div>
    );
  }
  const {
    finalScore = 0,
    qualified,
    qualificationStatus,
    attemptedCount = 0,
    confidence = 0,
    communication = 0,
    correctness = 0,
    relevance = 0,
    mode = "Technical",
    totalQuestions = mode === "HR" ? 5 : 10,
    adaptiveState = {},
    dashboardData = {},
    dashboardAnalysis = {},
    previousAttempts = [],
    questionWiseScore = [],
    monitoringSummary = {},
  } = report;

  const dashboard = (dashboardData && Object.keys(dashboardData).length ? dashboardData : dashboardAnalysis) || {};
  const categoryScores = dashboard.categoryScores || {};
  const topicPerformance = dashboard.topicPerformance || [];
  const performanceTrend = dashboard.performanceTrend || questionWiseScore.map((item, index) => ({ name: `Q${index + 1}`, score: (item.score || 0) * 10 }));
  const currentOverall = dashboard.overallScore ?? Math.round(finalScore * 10);
  const previousAttempt = previousAttempts.length ? previousAttempts[previousAttempts.length - 1] : null;
  const historyData = [...previousAttempts.map((attempt, index) => ({ name: `Interview ${index + 1}`, score: attempt.dashboardAnalysis?.overallScore ?? Math.round((attempt.finalScore || 0) * 10) })), { name: `Interview ${previousAttempts.length + 1}`, score: currentOverall }];

  const questionScoreData = performanceTrend;

  const skills = [
    { label: "Confidence", value: confidence },
    { label: "Communication", value: communication },
    { label: "Answer relevance", value: relevance },
    ...(mode === "Technical" ? [{ label: "Technical knowledge", value: correctness }] : []),
  ];
  const strongestSkill = skills.reduce((best, skill) => skill.value > best.value ? skill : best, skills[0]);
  const improvementSkill = skills.reduce((lowest, skill) => skill.value < lowest.value ? skill : lowest, skills[0]);

  let performanceText = "";
  let shortTagline = "";

  if (finalScore >= 8) {
    performanceText = "Ready for job opportunities.";
    shortTagline = "Excellent clarity and structured responses.";
  } else if (finalScore >= 5) {
    performanceText = "Needs minor improvement before interviews.";
    shortTagline = "Good foundation, refine articulation.";
  } else {
    performanceText = "Significant improvement required.";
    shortTagline = "Work on clarity and confidence.";
  }

  const score = finalScore;
  const percentage = (score / 10) * 100;


  const downloadPDF = () => {
  const doc = new jsPDF("p", "mm", "a4");

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;

  let currentY = 25;

  // ================= TITLE =================
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(34, 197, 94);
  doc.text("AI Interview Performance Report", pageWidth / 2, currentY, {
    align: "center",
  });

  currentY += 5;

  // underline
  doc.setDrawColor(34, 197, 94);
  doc.line(margin, currentY + 2, pageWidth - margin, currentY + 2);

  currentY += 15;

  // ================= FINAL SCORE BOX =================
  doc.setFillColor(240, 253, 244);
  doc.roundedRect(margin, currentY, contentWidth, 20, 4, 4, "F");

  doc.setFontSize(14);
  doc.setTextColor(0, 0, 0);
  doc.text(
    `Overall Performance: ${currentOverall}/100`,
    pageWidth / 2,
    currentY + 12,
    { align: "center" }
  );

  currentY += 30;

  // ================= SKILLS BOX =================
  doc.setFillColor(249, 250, 251);
  doc.roundedRect(margin, currentY, contentWidth, 30, 4, 4, "F");

  doc.setFontSize(12);

  doc.text(`Confidence: ${confidence}`, margin + 10, currentY + 10);
  doc.text(`Communication: ${communication}`, margin + 10, currentY + 18);
  doc.text(`Correctness: ${correctness}`, margin + 10, currentY + 26);

  currentY += 45;

  // ================= ADVICE =================
  let advice = dashboardAnalysis.summary || "";

  if (!advice && finalScore >= 8) {
    advice =
      "Excellent performance. Maintain confidence and structure. Continue refining clarity and supporting answers with strong real-world examples.";
  } else if (!advice && finalScore >= 5) {
    advice =
      "Good foundation shown. Improve clarity and structure. Practice delivering concise, confident answers with stronger supporting examples.";
  } else if (!advice) {
    advice =
      "Significant improvement required. Focus on structured thinking, clarity, and confident delivery. Practice answering aloud regularly.";
  }

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(220);
  doc.roundedRect(margin, currentY, contentWidth, 35, 4, 4);

  doc.setFont("helvetica", "bold");
  doc.text("Professional Advice", margin + 10, currentY + 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);

  const splitAdvice = doc.splitTextToSize(advice, contentWidth - 20);
  doc.text(splitAdvice, margin + 10, currentY + 20);

  currentY += 50;

  // ================= QUESTION TABLE =================
  autoTable(doc, {
  startY: currentY,
  margin: { left: margin, right: margin },
  head: [["#", "Question", "Score", "Feedback"]],
  body: questionWiseScore.map((q, i) => [
    `${i + 1}`,
    q.question,
    `${q.score}/10`,
    q.feedback,
  ]),
  styles: {
    fontSize: 9,
    cellPadding: 5,
    valign: "top",
  },
  headStyles: {
    fillColor: [34, 197, 94],
    textColor: 255,
    halign: "center",
  },
  columnStyles: {
    0: { cellWidth: 10, halign: "center" }, // index
    1: { cellWidth: 55 }, // question
    2: { cellWidth: 20, halign: "center" }, // score
    3: { cellWidth: "auto" }, // feedback
  },
  alternateRowStyles: {
    fillColor: [249, 250, 251],
  },
});


  doc.save("AI_Interview_Report.pdf");
};

  return (
    <div className='min-h-screen bg-linear-to-br from-gray-50 to-green-50 px-4 sm:px-6 lg:px-10 py-8'>
      <div className='mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
        <div className='md:mb-10 w-full flex items-start gap-4 flex-wrap'>
          <button
            onClick={() => navigate("/history")}
            className='mt-1 p-3 rounded-full bg-white shadow hover:shadow-md transition'><FaArrowLeft className='text-gray-600' /></button>

          <div>
            <h1 className='text-3xl font-bold flex-nowrap text-gray-800'>
              Interview Analytics Dashboard
            </h1>
            <p className='text-gray-500 mt-2'>
              AI-powered performance insights
            </p>
            {qualificationStatus && <p className={`mt-3 inline-flex rounded-full px-4 py-1 text-sm font-bold ${qualified ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>{qualified ? "Qualified" : "Disqualified"}{mode === "Technical" ? ` · ${attemptedCount}/10 attempted` : ""}</p>}

          </div>
        </div>

        {report.journeyId && <button onClick={() => navigate(`/journey/${report.journeyId}${mode === "HR" && qualified ? "/overall" : ""}`)} className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white">{mode === "HR" && qualified ? "Overall Journey Dashboard" : "Journey Progress"}</button>}
        <button onClick={() => navigate("/standalone")} className="rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white">Start New Interview</button>
        <button onClick={downloadPDF} className='bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl shadow-md transition-all duration-300 font-semibold text-sm sm:text-base text-nowrap'>Download PDF</button>
      </div>


      <div className='mb-8 grid grid-cols-1 gap-6 md:grid-cols-4'>
        {mode === "Technical" && <div className='rounded-3xl bg-white p-6 text-center shadow-lg'><p className='text-sm font-medium text-gray-500'>Questions attempted</p><p className='mt-2 text-4xl font-bold text-blue-600'>{attemptedCount}<span className='text-xl text-gray-400'>/{totalQuestions}</span></p><p className='mt-2 text-xs text-gray-400'>{Math.max(0, totalQuestions - attemptedCount)} not attempted</p></div>}
        <div className='rounded-3xl bg-white p-6 text-center shadow-lg'>
          <p className='text-sm font-medium text-gray-500'>Overall Performance</p>
          <p className='mt-2 text-4xl font-bold text-emerald-600'>{currentOverall ?? "—"}<span className='text-xl text-gray-400'>/100</span></p>
          <p className='mt-2 text-xs text-gray-400'>{dashboard.answeredCount ? `${dashboard.answeredCount} answers evaluated` : "Not enough interview data"}</p>
        </div>
        {[
          ["Communication", categoryScores.communication],
          [mode === "Technical" ? "Technical Knowledge" : "Problem Solving", mode === "Technical" ? categoryScores.technicalKnowledge : categoryScores.problemSolving],
          ["Answer Relevance", categoryScores.relevance],
        ].map(([label, value]) => (
          <div key={label} className='rounded-3xl bg-white p-6 shadow-lg'>
            <p className='text-sm font-medium text-gray-500'>{label}</p>
            <p className='mt-2 text-3xl font-bold text-slate-800'>{value ?? "—"}<span className='text-lg text-gray-400'>{value == null ? "" : "%"}</span></p>
            <div className='mt-3 h-2 rounded-full bg-gray-100'><div className='h-full rounded-full bg-emerald-500' style={{ width: `${Math.min(value || 0, 100)}%` }} /></div>
          </div>
        ))}
      </div>

      <div className='grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8'>

        <div className='space-y-6'>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8 text-center">

            <h3 className="text-gray-500 mb-4 sm:mb-6 text-sm sm:text-base">
              Overall Performance
            </h3>
            <div className='relative w-20 h-20 sm:w-25 sm:h-25 mx-auto'>
              <CircularProgressbar
                value={percentage}
                text={`${score}/10`}
                styles={buildStyles({
                  textSize: "18px",
                  pathColor: "#10b981",
                  textColor: "#ef4444",
                  trailColor: "#e5e7eb",
                })}
              />
            </div>

            <p className="text-gray-400 mt-3 text-xs sm:text-sm">
              Out of 10
            </p>

            <div className="mt-4">
              <p className="font-semibold text-gray-800 text-sm sm:text-base">
                {performanceText}
              </p>
              <p className="text-gray-500 text-xs sm:text-sm mt-1">
                {shortTagline}
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-6">
              Skill Evaluation
            </h3>

            <div className='space-y-5'>
              {
                skills.map((s, i) => (
                  <div key={i}>
                    <div className='flex justify-between mb-2 text-sm sm:text-base'>

                      <span>{s.label}</span>
                      <span className='font-semibold text-green-600'>{s.value}</span>
                    </div>

                    <div className='bg-gray-200 h-2 sm:h-3 rounded-full'>
                      <div className='bg-green-500 h-full rounded-full'
                        style={{ width: `${s.value * 10}%` }}

                      ></div>

                    </div>


                  </div>
                ))
              }
            </div>

          </motion.div>


        </div>

        <div className='lg:col-span-2 space-y-6'>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-5 sm:p-8'>
            <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-4 sm:mb-6">
              Performance Trend
            </h3>

            <div className='h-64 sm:h-72'>

              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={questionScoreData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 10]} />
                  <Tooltip />
                  <Area type="monotone"
                    dataKey="score"
                    stroke="#22c55e"
                    fill="#bbf7d0"
                    strokeWidth={3} />


                </AreaChart>

              </ResponsiveContainer>


            </div>


          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-5 sm:p-8'>
            <h3 className="text-base sm:text-lg font-semibold text-gray-700 mb-6">
              Question Breakdown
            </h3>
            <div className='space-y-6'>
              {questionWiseScore.map((q, i) => (
                <div key={i} className='bg-gray-50 p-4 sm:p-6 rounded-xl sm:rounded-2xl border border-gray-200'>

                  <div className='flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3 mb-4'>
                    <div>
                      <p className="text-xs text-gray-400">
                        Question {i + 1}
                      </p>

                      <p className="font-semibold text-gray-800 text-sm sm:text-base leading-relaxed">
                        {q.question || "Question not available"}
                      </p>
                    </div>


                    <div className='bg-green-100 text-green-600 px-3 py-1 rounded-full font-bold text-xs sm:text-sm w-fit'>
                      {q.score ?? 0}/10
                    </div>
                  </div>

                  <div className='bg-green-50 border border-green-200 p-4 rounded-lg'>
                    <p className='text-xs text-green-600 font-semibold mb-1'>
                      AI Feedback
                    </p>
                    <p className='text-sm text-gray-700 leading-relaxed'>

                      {q.feedback && q.feedback.trim() !== ""
                        ? q.feedback
                        : "No feedback available for this question."}
                    </p>
                  </div>

                </div>
              ))}
            </div>

          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <div className='mb-5 flex items-center justify-between gap-3'>
              <h3 className='text-base sm:text-lg font-semibold text-gray-700'>AI-generated assessment</h3>
              <span className='rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-500'>Practice insight</span>
            </div>
            <p className='mb-5 text-xs leading-relaxed text-gray-500'>This is an AI-generated assessment intended to guide your interview practice, not a scientifically validated measurement.</p>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='rounded-xl border border-emerald-100 bg-emerald-50 p-4'>
                <p className='mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-600'>Strength</p>
                <p className='text-sm font-medium text-gray-700'>Your strongest area is {strongestSkill.label.toLowerCase()} ({strongestSkill.value}/10).</p>
              </div>
              <div className='rounded-xl border border-amber-100 bg-amber-50 p-4'>
                <p className='mb-1 text-xs font-semibold uppercase tracking-wide text-amber-600'>Area for improvement</p>
                <p className='text-sm font-medium text-gray-700'>Focus on improving {improvementSkill.label.toLowerCase()} ({improvementSkill.value}/10) in your next practice session.</p>
              </div>
            </div>
            <div className='mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4'>
              <p className='mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500'>Final AI feedback</p>
              <p className='text-sm leading-relaxed text-gray-700'>{shortTagline} {performanceText}</p>
            </div>
            <div className='mt-4 rounded-xl border border-indigo-100 bg-indigo-50 p-4'>
              <p className='mb-3 text-xs font-semibold uppercase tracking-wide text-indigo-600'>Adaptive Interview Analysis</p>
              <div className='grid grid-cols-2 gap-3 text-sm text-gray-700'>
                <p>Starting level: <strong>{adaptiveState.startingDifficulty || "Intermediate"}</strong></p>
                <p>Highest level: <strong>{adaptiveState.highestDifficulty || "Intermediate"}</strong></p>
                <p>Average score: <strong>{adaptiveState.averageScore ?? finalScore * 10}%</strong></p>
                <p>Trend: <strong>{adaptiveState.performanceTrend || "Stable"}</strong></p>
              </div>
              <p className='mt-3 text-sm text-gray-700'><strong>Strong areas:</strong> {(adaptiveState.strongAreas || []).join(", ") || "Still being assessed"}</p>
              <p className='mt-1 text-sm text-gray-700'><strong>Areas needing improvement:</strong> {(adaptiveState.weakAreas || []).join(", ") || "No major weak area identified"}</p>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className='mb-5 text-base font-semibold text-gray-700 sm:text-lg'>Skill-Gap Analysis</h3>
            {dashboardAnalysis.error && <p className='mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-700'>{dashboardAnalysis.error}</p>}
            <div className='grid gap-5 sm:grid-cols-2'>
              <div>
                <p className='mb-2 text-sm font-semibold text-emerald-600'>Strong Areas</p>
                <ul className='space-y-2 text-sm text-gray-700'>
                  {(dashboardAnalysis.strengths || dashboard.strongAreas || []).length ? (dashboardAnalysis.strengths || dashboard.strongAreas).map((item) => <li key={item}>✓ {item}</li>) : <li className='text-gray-400'>Not enough interview data to evaluate strengths.</li>}
                </ul>
              </div>
              <div>
                <p className='mb-2 text-sm font-semibold text-amber-600'>Areas to Improve</p>
                <ul className='space-y-2 text-sm text-gray-700'>
                  {(dashboardAnalysis.skillGaps || dashboard.skillGaps || []).length ? (dashboardAnalysis.skillGaps || dashboard.skillGaps).map((item) => <li key={item}>⚠ {item}</li>) : <li className='text-gray-400'>Not enough repeated evidence to identify a skill gap.</li>}
                </ul>
              </div>
            </div>
            <p className='mt-5 rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-700'>{dashboardAnalysis.summary || "AI summary is unavailable for this interview."}</p>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className='mb-5 text-base font-semibold text-gray-700 sm:text-lg'>Topic Performance</h3>
            {topicPerformance.length ? <div className='space-y-4'>{topicPerformance.map((item) => <div key={item.topic}><div className='mb-1 flex justify-between text-sm'><span>{item.topic}</span><span className='font-semibold text-emerald-600'>{item.score}%</span></div><div className='h-2 rounded-full bg-gray-100'><div className='h-full rounded-full bg-emerald-500' style={{ width: `${item.score}%` }} /></div></div>)}</div> : <p className='text-sm text-gray-400'>Not enough interview data to evaluate topics.</p>}
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className='mb-5 text-base font-semibold text-gray-700 sm:text-lg'>Difficulty Progression</h3>
            {dashboard.difficultyProgression?.length ? <div className='flex flex-wrap items-center gap-2'>{dashboard.difficultyProgression.map((level, index) => <React.Fragment key={`${level}-${index}`}><span className='rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600'>{level}</span>{index < dashboard.difficultyProgression.length - 1 && <span className='text-gray-300'>→</span>}</React.Fragment>)}</div> : <p className='text-sm text-gray-400'>Difficulty data is unavailable.</p>}
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className='mb-5 text-base font-semibold text-gray-700 sm:text-lg'>Recommended Learning Path</h3>
            {dashboardAnalysis.learningPath?.length ? <div className='flex flex-wrap items-center gap-2 text-sm text-gray-700'>{dashboardAnalysis.learningPath.map((item, index) => <React.Fragment key={item}><span className='rounded-lg bg-indigo-50 px-3 py-2'>{item}</span>{index < dashboardAnalysis.learningPath.length - 1 && <span className='text-gray-300'>↓</span>}</React.Fragment>)}</div> : <p className='text-sm text-gray-400'>A learning path will be available after more interview evidence is collected.</p>}
            <ul className='mt-5 list-decimal space-y-2 pl-5 text-sm text-gray-700'>{(dashboardAnalysis.recommendations || []).map((item) => <li key={item}>{item}</li>)}</ul>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className='mb-5 text-base font-semibold text-gray-700 sm:text-lg'>Career Role Suggestions</h3>
            {dashboardAnalysis.careerRoles?.length ? <div className='space-y-3'>{dashboardAnalysis.careerRoles.map((item) => <div key={item.role} className='rounded-xl border border-gray-200 p-4'><p className='font-semibold text-gray-800'>{item.role}</p><p className='mt-1 text-sm text-gray-600'>{item.reason}</p></div>)}</div> : <p className='text-sm text-gray-400'>Career suggestions require enough resume and interview evidence.</p>}
          </motion.div>

          {previousAttempts.length > 0 && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className='bg-white rounded-2xl sm:rounded-3xl shadow-lg p-6 sm:p-8'>
            <h3 className='mb-5 text-base font-semibold text-gray-700 sm:text-lg'>Progress Over Time</h3>
            <div className='h-56'><ResponsiveContainer width='100%' height='100%'><AreaChart data={historyData}><CartesianGrid strokeDasharray='3 3' /><XAxis dataKey='name' /><YAxis domain={[0, 100]} /><Tooltip /><Area type='monotone' dataKey='score' stroke='#10b981' fill='#d1fae5' /></AreaChart></ResponsiveContainer></div>
            <p className='mt-3 text-sm text-gray-600'>Previous: {previousAttempt?.dashboardAnalysis?.overallScore ?? Math.round((previousAttempt?.finalScore || 0) * 10)}% · Current: {currentOverall}% · Change: {currentOverall - (previousAttempt?.dashboardAnalysis?.overallScore ?? Math.round((previousAttempt?.finalScore || 0) * 10)) >= 0 ? '+' : ''}{currentOverall - (previousAttempt?.dashboardAnalysis?.overallScore ?? Math.round((previousAttempt?.finalScore || 0) * 10))}%</p>
          </motion.div>}

          <div className='rounded-2xl border border-gray-200 bg-gray-50 p-5 text-sm text-gray-500'>Page-leave warnings recorded: {monitoringSummary.warningCount || 0}. Browser monitoring can miss activity and should be treated as a limited signal.</div>





        </div>
      </div>

    </div>
  )
}

export default Step3Report
