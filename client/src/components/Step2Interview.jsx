import React from 'react'
import { Capacitor } from '@capacitor/core'
import { SpeechRecognition } from '@capgo/capacitor-speech-recognition'
import maleVideo from "../assets/videos/male-ai.mp4"
import femaleVideo from "../assets/videos/female-ai.mp4"
import Timer from './Timer'
// eslint-disable-next-line no-unused-vars -- motion is referenced as a JSX namespace by this project's lint config.
import { motion } from "motion/react"
import { FaMicrophone, FaMicrophoneSlash, FaVideo, FaVideoSlash, FaRobot, FaShieldAlt, FaSignOutAlt } from "react-icons/fa";
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { setUserData } from '../redux/userSlice'
import { useRef } from 'react'
import { useEffect } from 'react'
import axios from "axios"
import { ServerUrl } from '../App'
import { BsArrowRight } from 'react-icons/bs'
import AssessmentWarningModal from './AssessmentWarningModal';

function Step2Interview({ interviewData, onFinish }) {
  const { interviewId, questions = [], userName, mode, totalQuestions = 30 } = interviewData;
  const dispatch = useDispatch();
  const userData = useSelector((state) => state.user.userData);
  const [questionList, setQuestionList] = useState(questions);
  const [isInterviewComplete, setIsInterviewComplete] = useState(false);
  const [adaptiveState, setAdaptiveState] = useState(interviewData.adaptiveState || {});
  const isHrInterview = mode === "HR";
  const warningLimit = isHrInterview ? 1 : 2;
  const [isIntroPhase, setIsIntroPhase] = useState(true);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [instructionAcknowledged, setInstructionAcknowledged] = useState(false);
  const [interviewDeadline, setInterviewDeadline] = useState(null);
  const [interviewTimeLeft, setInterviewTimeLeft] = useState(1800);

  const [isMicOn, setIsMicOn] = useState(false);
  const recognitionRef = useRef(null);
  const [isAIPlaying, setIsAIPlaying] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(interviewData.resumeIndex || 0);
  const [answer, setAnswer] = useState(questions[interviewData.resumeIndex || 0]?.answer || "");
  const [feedback, setFeedback] = useState("");
  const [timeLeft, setTimeLeft] = useState(
    questions[0]?.timeLimit || 60
  );
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voiceGender, setVoiceGender] = useState("female");
  const [subtitle, setSubtitle] = useState("");
  const [isAgentActive, setIsAgentActive] = useState(true);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [interviewError, setInterviewError] = useState("");
  const [warningCount, setWarningCount] = useState(interviewData.warningCount || 0);
  const [warningMessage, setWarningMessage] = useState("");
  const [warningOpen, setWarningOpen] = useState(false);
  const [terminated, setTerminated] = useState(false);
  const [terminationMessage, setTerminationMessage] = useState("");
  const incidentActiveRef = useRef(false);
  const warningCountRef = useRef(interviewData.warningCount || 0);
  const warningPendingRef = useRef(false);
  const warningQueueRef = useRef(Promise.resolve());
  const answerRef = useRef("");
  const submittingRef = useRef(false);
  const finishingRef = useRef(false);
  const timeoutFinishRef = useRef(false);
  const finishInterviewRef = useRef(null);


  const videoRef = useRef(null);
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const cameraEnabledRef = useRef(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const currentQuestion = questionList[currentIndex];
  const currentDifficulty = currentQuestion?.difficulty || adaptiveState.currentDifficulty || "Intermediate";
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState(false);

  function startMic() {
    if (recognitionRef.current && !isAIPlaying) {
      try {
        Promise.resolve(recognitionRef.current.start()).catch((error) => {
          setIsMicOn(false);
          setInterviewError(error?.message || "Microphone or speech permission was denied. You can type your answer instead.");
        });
      } catch (error) {
        setIsMicOn(false);
        setInterviewError(error?.message || "Speech recognition could not start. You can type your answer instead.");
      }
    }
  }

  function stopMic() {
    try { Promise.resolve(recognitionRef.current?.stop()).catch((error) => console.debug("Speech recognition stop failed.", error)); }
    catch (error) { console.debug("Speech recognition was already stopped.", error); }
  }

  useEffect(() => { answerRef.current = answer; }, [answer]);

  useEffect(() => {
    if (!interviewId || !interviewStarted || terminated || isInterviewComplete) return undefined;
    const warn = async (force = false) => {
      if (incidentActiveRef.current || (!force && document.visibilityState === "visible" && document.hasFocus())) return;
      incidentActiveRef.current = true;
      const incidentId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const message = isHrInterview
        ? "Warning! Leaving the HR interview window is not permitted. This is your final warning. Another violation will result in immediate termination of your HR interview."
        : "Warning! You have switched away from your technical interview window. Please stay on the interview page. If you exceed the permitted warning limit, your technical interview will be automatically terminated.";
      const predictedCount = warningCountRef.current + 1;
      warningCountRef.current = predictedCount;
      setWarningCount(predictedCount);
      setWarningMessage(message);
      warningPendingRef.current = true;
      setWarningOpen(true);
      try {
        const request = warningQueueRef.current.catch(() => {}).then(() => axios.post(`${ServerUrl}/api/interview/warning`, {
          interviewId, incidentId, questionIndex: currentIndex, answer: answerRef.current,
        }, { withCredentials: true }));
        warningQueueRef.current = request;
        const response = await request;
        const result = response.data;
        warningCountRef.current = result.warningCount;
        setWarningCount(result.warningCount);
        if (result.terminated) {
          setTerminated(true);
          setTerminationMessage(isHrInterview
            ? "Your HR interview has been terminated because you exceeded the permitted warning limit. Your session has ended."
            : "Your technical interview has been terminated due to repeated violations of the interview guidelines.");
          setIsAgentActive(false);
          cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
          cameraStreamRef.current = null;
          try { Promise.resolve(recognitionRef.current?.stop()).catch(() => {}); } catch (error) { console.debug("Speech recognition was already stopped.", error); }
          window.speechSynthesis?.cancel();
          try {
            const finished = await axios.post(`${ServerUrl}/api/interview/finish`, { interviewId }, { withCredentials: true });
            localStorage.removeItem("interviewiq_active_interview");
            onFinish(finished.data);
          } catch {
            setTerminationMessage("The interview was terminated. Your recorded answers are saved; open the report from Interview History.");
          }
        }
      } catch (error) {
        setInterviewError(error.response?.data?.message || "Could not record the page-leave warning.");
        warningCountRef.current = Math.max(0, predictedCount - 1);
        setWarningCount(warningCountRef.current);
        warningPendingRef.current = false;
        setWarningOpen(false);
        incidentActiveRef.current = false;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") warn();
      else { incidentActiveRef.current = false; if (warningPendingRef.current) setWarningOpen(true); }
    };
    const onBlur = () => warn();
    const onFocus = () => { incidentActiveRef.current = false; if (warningPendingRef.current) setWarningOpen(true); };
    const onPopState = () => { warn(true); window.history.pushState({ assessment: true }, "", window.location.href); };
    window.history.pushState({ assessment: true }, "", window.location.href);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("popstate", onPopState);
    };
  }, [interviewId, currentIndex, terminated, isInterviewComplete, isHrInterview, interviewStarted, onFinish]);

  const stopCamera = () => {
    const stream = cameraStreamRef.current;

    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }

    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera preview is not supported by this browser.");
      setIsCameraOn(false);
      return;
    }

    cameraEnabledRef.current = true;
    setCameraError("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });

      // The user may have left the interview or turned the camera off while
      // the permission prompt was open.
      if (!cameraEnabledRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      stopCamera();
      cameraStreamRef.current = stream;

      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play().catch(() => {});
      }

      setIsCameraOn(true);
    } catch (error) {
      setIsCameraOn(false);
      setCameraError(
        error.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in device or browser settings to use the preview."
          : "We could not access your camera. Check that it is connected and not being used by another app."
      );
    }
  };

  const toggleCamera = () => {
    if (isCameraOn) {
      cameraEnabledRef.current = false;
      stopCamera();
      setIsCameraOn(false);
      return;
    }

    startCamera();
  };

  useEffect(() => () => {
    cameraEnabledRef.current = false;
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis?.getVoices() || [];
      if (!voices.length) return;

      // Try known female voices first
      const femaleVoice =
        voices.find(v =>
          v.name.toLowerCase().includes("zira") ||
          v.name.toLowerCase().includes("samantha") ||
          v.name.toLowerCase().includes("female")
        );

      if (femaleVoice) {
        setSelectedVoice(femaleVoice);
        setVoiceGender("female");
        return;
      }

      // Try known male voices
      const maleVoice =
        voices.find(v =>
          v.name.toLowerCase().includes("david") ||
          v.name.toLowerCase().includes("mark") ||
          v.name.toLowerCase().includes("male")
        );

      if (maleVoice) {
        setSelectedVoice(maleVoice);
        setVoiceGender("male");
        return;
      }

      // Fallback: first voice (assume female)
      setSelectedVoice(voices[0]);
      setVoiceGender("female");
    };

    loadVoices();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = loadVoices;

  }, [])

  const videoSource = voiceGender === "male" ? maleVideo : femaleVideo;


  /* ---------------- SPEAK FUNCTION ---------------- */
  const speakText = (text) => {
    return new Promise((resolve) => {
      if (!isAgentActive) {
        resolve();
        return;
      }

      if (!isVoiceEnabled || !window.speechSynthesis || !selectedVoice) {
        setSubtitle(text);
        resolve();
        return;
      }

      if (!window.speechSynthesis || !selectedVoice) {
        resolve();
        return;
      }

      window.speechSynthesis?.cancel();

      // Add natural pauses after commas and periods
      const humanText = text
        .replace(/,/g, ", ... ")
        .replace(/\./g, ". ... ");

      const utterance = new SpeechSynthesisUtterance(humanText);

      utterance.voice = selectedVoice;

      // Human-like pacing
      utterance.rate = 0.92;     // slightly slower than normal
      utterance.pitch = 1.05;    // small warmth
      utterance.volume = 1;

      utterance.onstart = () => {
        setIsAIPlaying(true);
        stopMic()
        videoRef.current?.play();
      };


      utterance.onend = () => {
        videoRef.current?.pause();
        videoRef.current.currentTime = 0;
        setIsAIPlaying(false);



        if (isMicOn) {
          startMic();
        }
        setTimeout(() => {
          setSubtitle("");
          resolve();
        }, 300);
      };


      setSubtitle(text);

      window.speechSynthesis.speak(utterance);
    });
  };


  useEffect(() => {
    if (!interviewStarted || !isAgentActive) return;
    if (!selectedVoice) {
      return;
    }
    const runIntro = async () => {
      if (isIntroPhase) {
        await speakText(
          `Hi ${userName}, it's great to meet you today. I hope you're feeling confident and ready.`
        );

        await speakText(
          "I'll ask you a few questions. Just answer naturally, and take your time. Let's begin."
        );

        setIsIntroPhase(false)
      } else if (currentQuestion) {
        await new Promise(r => setTimeout(r, 800));

        // If last question (hard level)
        if (currentIndex === questionList.length - 1) {
          await speakText("Alright, this one might be a bit more challenging.");
        }

        await speakText(currentQuestion.question);

        if (isMicOn) {
          startMic();
        }
      }

    }

    runIntro()


  }, [selectedVoice, isIntroPhase, currentIndex, isAgentActive, questionList.length, interviewStarted])



  useEffect(() => {
    if (isIntroPhase || terminated || isInterviewComplete || feedback) return;
    if (!currentQuestion) return;
    
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0;
        }
        return prev - 1

      })
    }, 1000);

    return () => clearInterval(timer)

  }, [isIntroPhase, currentIndex, terminated, isInterviewComplete, feedback])

  useEffect(() => {
    let active = true;
    let nativeBaseAnswer = "";
    let nativeListener;

    if (Capacitor.isNativePlatform()) {
      SpeechRecognition.available().then(({ available }) => {
        if (active) setSpeechRecognitionSupported(available);
      }).catch(() => { if (active) setSpeechRecognitionSupported(false); });
      SpeechRecognition.addListener("partialResults", (event) => {
        if (!active) return;
        const transcript = String(event.accumulatedText || event.matches?.[0] || "").trim();
        if (!transcript) return;
        const nextAnswer = `${nativeBaseAnswer} ${transcript}`.trim();
        answerRef.current = nextAnswer;
        setAnswer(nextAnswer);
      }).then((listener) => {
        if (active) nativeListener = listener;
        else listener.remove();
      }).catch((error) => console.warn("Native speech listener unavailable.", error));

      recognitionRef.current = {
        start: async () => {
          const permission = await SpeechRecognition.requestPermissions();
          if (permission.speechRecognition !== "granted") throw new Error("Allow microphone and speech recognition access in device settings, or type your answer.");
          const { available } = await SpeechRecognition.available();
          if (!available) throw new Error("Speech recognition is unavailable on this device. You can type your answer instead.");
          nativeBaseAnswer = answerRef.current;
          await SpeechRecognition.start({ language: "en-US", maxResults: 1, partialResults: true, addPunctuation: true });
        },
        stop: () => SpeechRecognition.stop(),
        abort: () => SpeechRecognition.forceStop(),
      };

      return () => {
        active = false;
        nativeListener?.remove();
        SpeechRecognition.forceStop().catch(() => {});
      };
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return () => { active = false; };
    Promise.resolve().then(() => { if (active) setSpeechRecognitionSupported(true); });
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[event.results.length - 1][0].transcript;
      const nextAnswer = `${answerRef.current} ${transcript}`.trim();
      answerRef.current = nextAnswer;
      setAnswer(nextAnswer);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setInterviewError("Microphone permission was denied. Allow microphone access in browser settings, or type your answer.");
        setIsMicOn(false);
      }
    };
    recognitionRef.current = recognition;
    return () => {
      active = false;
      try { recognition.stop(); recognition.abort(); } catch { /* The recognizer may already be idle. */ }
    };
  }, []);


  const toggleMic = () => {
    if (isMicOn) {
      stopMic();
      setIsMicOn(false);
    } else {
      startMic();
      setIsMicOn(true);
    }
  };

  const toggleAgent = () => {
    if (isAgentActive) {
      stopMic();
      window.speechSynthesis?.cancel();
      setIsAgentActive(false);
      setIsAIPlaying(false);
      setSubtitle("AI Agent paused. Press Start Agent to continue the interview.");
      return;
    }

    setIsAgentActive(true);
    setSubtitle("");
  };

  const toggleAgentVoice = () => {
    const nextVoiceState = !isVoiceEnabled;
    setIsVoiceEnabled(nextVoiceState);

    if (!nextVoiceState) {
      window.speechSynthesis?.cancel();
      setIsAIPlaying(false);
    }
  };



  const submitAnswer = async (autoAdvance = false) => {
    if (isSubmitting || submittingRef.current || terminated || isInterviewComplete) return;
    submittingRef.current = true;
    stopMic()
    setInterviewError("");
    setIsSubmitting(true)

    try {
      const result = await axios.post(ServerUrl + "/api/interview/submit-answer", {
        interviewId,
        questionIndex: currentIndex,
        answer,
        timeTaken:
          currentQuestion.timeLimit - timeLeft,
      } , {withCredentials:true})

      setFeedback(result.data.feedback)
      if (result.data.nextQuestion && !questionList[currentIndex + 1]) {
        setQuestionList((previous) => [...previous, result.data.nextQuestion]);
      }
      if (result.data.adaptiveState) setAdaptiveState(result.data.adaptiveState);
      setIsInterviewComplete(Boolean(result.data.isComplete));
      speakText(result.data.feedback)
      setIsSubmitting(false)
      submittingRef.current = false;
      if (autoAdvance) {
        window.setTimeout(() => {
          if (result.data.isComplete) finishInterview(true);
          else {
            answerRef.current = "";
            setAnswer("");
            setFeedback("");
            setTimeLeft(result.data.nextQuestion?.timeLimit || 60);
            setCurrentIndex((index) => index + 1);
          }
        }, 900);
      } else if (result.data.isComplete) {
        window.setTimeout(() => finishInterview(true), 900);
      }
    } catch (error) {
      console.error(error)
      setInterviewError(error.response?.data?.message || "The AI could not evaluate this answer. Please try again.");
setIsSubmitting(false)
submittingRef.current = false;
    }
  }

  const handleNext =async () => {
    answerRef.current = "";
    setAnswer("");
    setFeedback("");

    if (isInterviewComplete || currentIndex + 1 >= questionList.length) {
      finishInterview(true);
      return;
    }

    await speakText("Alright, let's move to the next question.");

    setTimeLeft(questionList[currentIndex + 1]?.timeLimit || 60);
    setCurrentIndex(currentIndex + 1);
    setTimeout(() => {
      if (isMicOn) startMic();
    }, 500);

   
  }

  const finishInterview = async (autoAdvance = false) => {
    if (finishingRef.current || terminated) return;
    if (!autoAdvance && !window.confirm("End and submit this interview now?")) return;
    finishingRef.current = true;
    setIsSubmitting(true);
    stopMic()
    setIsMicOn(false);
    setIsAgentActive(false);
    window.speechSynthesis?.cancel();
    cameraEnabledRef.current = false;
    stopCamera();
    setIsCameraOn(false);
    try {
      await axios.post(ServerUrl + "/api/interview/save-progress", { interviewId, questionIndex: currentIndex, answer: answerRef.current }, { withCredentials: true });
      const result = await axios.post(ServerUrl+ "/api/interview/finish" , { interviewId} , {withCredentials:true})

      console.log(result.data)
      localStorage.removeItem("interviewiq_active_interview");
      onFinish(result.data)
    } catch (error) {
      console.error(error)
      setInterviewError("The interview could not be completed. Please try again.")
      finishingRef.current = false;
      setIsSubmitting(false);
    }
  }
  useEffect(() => {
    finishInterviewRef.current = finishInterview;
  });

  const beginInterview = async () => {
    if (!instructionAcknowledged || interviewStarted || !interviewId) return;
    setInterviewError("");
    try {
      const response = await axios.post(`${ServerUrl}/api/interview/begin`, { interviewId }, { withCredentials: true });
      const deadline = new Date(response.data.startedAt).getTime() + (response.data.timeLimitSeconds || 1800) * 1000;
      dispatch(setUserData({ ...userData, credits: response.data.creditsLeft }));
      setInterviewDeadline(deadline);
      setInterviewTimeLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
      setInterviewStarted(true);
    } catch (error) {
      setInterviewError(error.response?.data?.message || "Could not start the interview. Please try again.");
    }
  };

  useEffect(() => {
    if (!interviewStarted || !interviewDeadline || terminated || isInterviewComplete) return undefined;
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((interviewDeadline - Date.now()) / 1000));
      setInterviewTimeLeft(remaining);
      if (remaining === 0 && !timeoutFinishRef.current) {
        timeoutFinishRef.current = true;
        setIsInterviewComplete(true);
        setIsAgentActive(false);
        stopMic();
        window.speechSynthesis?.cancel();
        setInterviewError("Time is up. Your interview answers are being submitted.");
        finishInterviewRef.current?.(true);
      }
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [interviewStarted, interviewDeadline, terminated, isInterviewComplete]);


   useEffect(() => {
    if (isIntroPhase) return;
    if (!currentQuestion) return;

    if (timeLeft === 0 && !isSubmitting && !feedback) {
      window.setTimeout(() => submitAnswer(true), 0)
    }
  }, [timeLeft, terminated, isInterviewComplete]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current.abort();
      }

      window.speechSynthesis?.cancel();
    };
  }, []);







  if (terminated) return <><div className="min-h-screen" /><AssessmentWarningModal mode={isHrInterview ? "HR" : "Technical"} count={warningCount} limit={warningLimit} terminated message={terminationMessage} onExit={() => window.location.assign(interviewData.journeyId ? `/journey/${interviewData.journeyId}` : "/standalone")} /></>;

  if (!interviewStarted) return <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-teal-100 px-4 py-10">
    <section role="dialog" aria-modal="true" aria-labelledby="interview-instructions-title" className="w-full max-w-2xl rounded-3xl border border-emerald-100 bg-white p-6 shadow-2xl sm:p-10">
      <p className="text-sm font-bold uppercase tracking-wide text-emerald-700">Before you begin</p>
      <h1 id="interview-instructions-title" className="mt-2 text-3xl font-bold text-slate-900">{isHrInterview ? "HR Interview Instructions" : "Technical Interview Instructions"}</h1>
      <p className="mt-3 text-slate-600">You will answer {totalQuestions} role-specific questions, with one minute per question. The countdown starts when you press start.</p>
      {isHrInterview ? <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
        <h2 className="font-bold">HR interview notice</h2>
        <p className="mt-2">Questions focus on your work examples, communication, collaboration, and behavior in situations related to the selected role. Answer honestly, stay professional, and explain your own contributions.</p>
        <p className="mt-2"><strong>Camera:</strong> Optional; the camera preview is available if you choose to turn it on. <strong>Microphone:</strong> Optional; voice input depends on browser support. You can type every answer.</p>
      </div> : <div className="mt-6 rounded-2xl border border-sky-200 bg-sky-50 p-5 text-sm leading-6 text-sky-950">
        <h2 className="font-bold">Technical interview notice</h2>
        <p className="mt-2">Questions are based on the job description, selected role, and your listed skills. Explain your reasoning and give practical examples. Submit each answer to receive feedback, then continue to the next question.</p>
        <p className="mt-2"><strong>Camera:</strong> Not required. <strong>Microphone:</strong> Optional; voice input depends on browser support. You can type every answer.</p>
      </div>}
      <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>Remain on the interview page; leaving it can trigger a warning or termination.</li>
        <li>Each question has a one minute response limit.</li>
        <li>Keep answers relevant to the question and do not use outside assistance.</li>
      </ul>
      {interviewError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{interviewError}</p>}
      <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
        <input type="checkbox" checked={instructionAcknowledged} onChange={(event) => setInstructionAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 accent-emerald-700" />
        <span>I have read the {isHrInterview ? "HR" : "technical"} interview instructions and am ready to begin.</span>
      </label>
      <button type="button" onClick={beginInterview} disabled={!instructionAcknowledged} className="mt-5 w-full rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-400">I Understand – Start Interview</button>
    </section>
  </main>;

  return (
    <div className={`min-h-screen bg-linear-to-br from-emerald-50 via-white to-teal-100 p-4 sm:p-6 flex flex-col items-center gap-4 ${isHrInterview ? 'items-stretch' : ''}`}>
      <div className="sticky top-3 z-30 mx-auto flex w-full max-w-350 items-center justify-between rounded-xl border border-emerald-200 bg-white/95 px-5 py-3 shadow-lg backdrop-blur">
        <span className="text-sm font-semibold text-slate-700">Total interview time</span>
        <span role="timer" aria-live="off" className={`font-mono text-xl font-bold ${interviewTimeLeft <= 300 ? "text-red-700" : "text-emerald-700"}`}>
          {`${Math.floor(interviewTimeLeft / 60).toString().padStart(2, "0")}:${(interviewTimeLeft % 60).toString().padStart(2, "0")}`}
        </span>
      </div>
      <div className="mx-auto w-full max-w-350 rounded-xl bg-white px-5 py-3 shadow-sm">
        <div className="mb-2 flex justify-between text-xs font-semibold text-slate-600"><span>Interview progress</span><span>Question {Math.min(currentIndex + 1, totalQuestions)} of {totalQuestions}</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Interview question progress" aria-valuemin={0} aria-valuemax={totalQuestions} aria-valuenow={isInterviewComplete ? totalQuestions : currentIndex}><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${((isInterviewComplete ? totalQuestions : currentIndex) / totalQuestions) * 100}%` }} /></div>
      </div>
      {isHrInterview && (
        <header className='mx-auto flex w-full max-w-350 items-center justify-between rounded-3xl border border-gray-200 bg-white/90 px-5 py-4 shadow-sm sm:px-7'>
          <div className='flex items-center gap-3'>
            <span className='flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm'>
              <FaRobot size={23} />
            </span>
            <h1 className='text-xl font-bold tracking-tight text-slate-900 sm:text-2xl'>AI Smart Interview</h1>
          </div>
          <div className='flex items-center gap-2 rounded-xl border border-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-600'>
            <FaShieldAlt />
            <span className='hidden sm:inline'>Secure Interview</span>
          </div>
        </header>
      )}

      <div className={`w-full max-w-350 min-h-[80vh] bg-white rounded-3xl shadow-2xl border border-gray-200 flex flex-col lg:flex-row overflow-hidden ${isHrInterview ? 'mx-auto p-3 sm:p-5' : ''}`}>

        {/* video section */}
        <div className='w-full lg:w-[35%] bg-white flex flex-col items-center p-6 space-y-6 border-r border-gray-200'>
          {!isHrInterview && (
            <div className='w-full max-w-md rounded-2xl overflow-hidden shadow-xl'>
              <video
                src={videoSource}
                key={videoSource}
                ref={videoRef}
                muted
                playsInline
                preload="auto"
                className="w-full h-auto object-cover"
              />
            </div>
          )}

          {isHrInterview && (
            <div className='w-full max-w-[406px] rounded-2xl border border-gray-200 bg-gray-950 p-3 shadow-xl'>
              <div className='mb-3 flex items-center justify-between px-1'>
                <div className='flex items-center gap-2 text-sm font-semibold text-white'>
                  <FaVideo className={isCameraOn ? 'text-emerald-400' : 'text-gray-400'} />
                  Your camera
                </div>
                <span className={`text-xs font-medium ${isCameraOn ? 'text-emerald-300' : 'text-gray-400'}`}>
                  {isCameraOn ? 'Camera on' : 'Camera off'}
                </span>
              </div>

              <div className='relative aspect-video overflow-hidden rounded-xl bg-gray-800'>
                <video
                  ref={cameraVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${isCameraOn ? 'block' : 'hidden'}`}
                  aria-label='Live camera preview'
                />
                {!isCameraOn && (
                  <div className='flex h-full flex-col items-center justify-center gap-3 px-5 text-center text-gray-300'>
                    <FaVideoSlash className='text-3xl text-gray-500' />
                    <p className='text-sm font-medium'>{cameraError || 'Camera preview is off.'}</p>
                  </div>
                )}
              </div>

              <button
                type='button'
                onClick={toggleCamera}
                className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${isCameraOn ? 'bg-white text-gray-800 hover:bg-gray-100' : 'bg-emerald-500 text-white hover:bg-emerald-600'}`}
              >
                {isCameraOn ? <FaVideoSlash /> : <FaVideo />}
                {isCameraOn ? 'Camera Off' : cameraError ? 'Try Camera Again' : 'Camera On'}
              </button>
            </div>
          )}

          {/* subtitle */}
          {!isHrInterview && subtitle && (
            <div className={`w-full ${isHrInterview ? 'max-w-[406px]' : 'max-w-md'} bg-gray-50 border border-gray-200 rounded-xl p-4 shadow-sm`}>
              <p className='text-gray-700 text-sm sm:text-base font-medium text-center leading-relaxed'>{subtitle}</p>
            </div>
          )}


          {/* timer Area */}
          <div className={`w-full ${isHrInterview ? 'max-w-[406px]' : 'max-w-md'} bg-white border border-gray-200 rounded-2xl shadow-md p-6 space-y-5`}>
            <div className='flex justify-between items-center'>
              <span className='text-sm text-gray-500'>
                Current question time
              </span>
              {isAIPlaying && <span className='text-sm font-semibold text-emerald-600'>
                {isAIPlaying ? "AI Speaking" : ""}
              </span>}
            </div>

            <div className="h-px bg-gray-200"></div>

            <div className='flex justify-center'>

              <Timer timeLeft={timeLeft} totalTime={currentQuestion?.timeLimit} />
            </div>

            <div className="h-px bg-gray-200"></div>

            <div className='grid grid-cols-2 gap-6 text-center'>
              <div>
                <span className='text-2xl font-bold text-emerald-600'>{currentIndex + 1}</span>
                <span className='text-xs text-gray-400'>Current Questions</span>
              </div>

              <div>
                <span className='text-2xl font-bold text-emerald-600'>{totalQuestions}</span>
                <span className='text-xs text-gray-400'>Total Questions</span>
      </div>
    </div>

            <div className='mt-5 rounded-xl bg-gray-50 p-3 text-center'>
              <p className='text-xs font-semibold uppercase tracking-wide text-gray-400'>Current performance</p>
              <p className='mt-1 text-lg font-bold text-emerald-600'>{adaptiveState.averageScore ?? "—"}%</p>
              <p className='text-xs text-gray-500'>Trend: {adaptiveState.performanceTrend || "Stable"}</p>
            </div>


          </div>
        </div>

        {/* Text section */}

        <div className='flex-1 flex flex-col p-4 sm:p-6 md:p-8 relative'>
          {interviewError && (
            <div className='mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700'>
              {interviewError}
            </div>

          )}
          <div className="mb-3 rounded-lg bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800">Assessment page warnings: {warningCount} / {warningLimit}. Leaving this page may be recorded.</div>
          {isHrInterview ? (
            <div className='mb-6 flex flex-col gap-4 sm:flex-row sm:items-center'>
              <div className='w-full overflow-hidden rounded-2xl shadow-sm sm:w-[min(48%,360px)]'>
                <video
                  src={videoSource}
                  key={videoSource}
                  ref={videoRef}
                  muted
                  playsInline
                  preload='auto'
                  className='aspect-video w-full object-cover'
                />
              </div>
              <div className='flex-1'>
                <h2 className='text-2xl font-bold text-emerald-600'>AI Interviewer</h2>
                <p className='mt-2 text-base leading-8 text-slate-500'>
                  {subtitle || "Hello! I'll be conducting your interview today. Let's get started."}
                </p>
                <div className='mt-4 flex flex-wrap items-center gap-2'>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isAgentActive ? 'bg-emerald-50 text-emerald-600' : 'bg-gray-100 text-gray-500'}`}>
                    <span className='mr-1'>●</span>{isAgentActive ? 'Agent active' : 'Agent paused'}
                  </span>
                  <button
                    type='button'
                    onClick={toggleAgent}
                    className='rounded-lg border border-gray-200 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-gray-50'
                  >
                    {isAgentActive ? 'Stop Agent' : 'Start Agent'}
                  </button>
                  <button
                    type='button'
                    onClick={toggleAgentVoice}
                    className='rounded-lg border border-gray-200 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:bg-gray-50'
                  >
                    {isVoiceEnabled ? 'Mute AI voice' : 'Enable AI voice'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <h2 className='text-xl sm:text-2xl font-bold text-emerald-600 mb-6'>AI Smart Interview</h2>
          )}


          {!isIntroPhase && (<div className='relative mb-6 bg-gray-50 p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-sm'>
            <p className='text-xs sm:text-sm text-gray-400 mb-2'>
              Question {currentIndex + 1} of {totalQuestions}
            </p>

            <div className='mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold'>
              <span className='rounded-full bg-orange-50 px-3 py-1 text-orange-600'>Difficulty: {currentDifficulty}</span>
              <span className='rounded-full bg-emerald-50 px-3 py-1 text-emerald-600'>Topic: {currentQuestion?.topic || "General"}</span>
            </div>

            <div className='text-base sm:text-lg font-semibold text-gray-800 leading-relaxed '>{currentQuestion?.question}</div>
          </div>)
          }
          <textarea
            placeholder="Type your answer here..."
            onChange={(e) => { answerRef.current = e.target.value; setAnswer(e.target.value); }}
            value={answer}
            readOnly={interviewTimeLeft === 0}
            className="flex-1 bg-gray-100 p-4 sm:p-6 rounded-2xl resize-none outline-none border border-gray-200 focus:ring-2 focus:ring-emerald-500 transition text-gray-800" />

          {!speechRecognitionSupported && (
            <p className='mt-2 text-xs text-slate-500'>Voice input is unavailable on this device. Type your answer instead.</p>
          )}


         {!feedback ? ( <div className='flex items-center gap-4 mt-6'>
            <motion.button
              onClick={toggleMic}
              disabled={!speechRecognitionSupported}
              whileTap={{ scale: 0.9 }}
              className='w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center rounded-full bg-black text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-40'>
              {isMicOn ? <FaMicrophone size={20} /> : <FaMicrophoneSlash size={20}/>}
            </motion.button>

            <motion.button
            onClick={submitAnswer}
            disabled={isSubmitting}
              whileTap={{ scale: 0.95 }}
              className='flex-1 bg-gradient-to-r from-emerald-600 to-teal-500 text-white py-3 sm:py-4 rounded-2xl shadow-lg hover:opacity-90 transition font-semibold disabled:bg-gray-500'>
              {isSubmitting?"Evaluating & generating...":"Submit Answer"}

            </motion.button>

            {(
              <motion.button
                type='button'
                onClick={finishInterview}
                whileTap={{ scale: 0.95 }}
                className='flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-gray-200 px-3 font-semibold text-orange-600 transition hover:border-orange-200 hover:bg-orange-50 sm:h-14 sm:px-5'
              >
                <FaSignOutAlt />
                Submit Interview
              </motion.button>
            )}

          </div>):(
            <motion.div 
             initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            className='mt-6 bg-emerald-50 border border-emerald-200 p-5 rounded-2xl shadow-sm'>
              <p className='text-emerald-700 font-medium mb-4'>{feedback}</p>

              <button
              onClick={handleNext}

               className='w-full bg-gradient-to-r from-emerald-600 to-teal-500 text-white py-3 rounded-xl shadow-md hover:opacity-90 transition flex items-center justify-center gap-1'>
                Next Question <BsArrowRight size={18}/>
              </button>

            </motion.div>
          )}
        </div>
      </div>
      <AssessmentWarningModal mode={isHrInterview ? "HR" : "Technical"} count={warningCount} limit={warningLimit} message={warningMessage} open={warningOpen} onAcknowledge={() => { setWarningOpen(false); warningPendingRef.current = false; }} />
    </div>
  )
}

export default Step2Interview
