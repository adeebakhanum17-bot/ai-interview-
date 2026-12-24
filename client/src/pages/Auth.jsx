import React from 'react'
import { BsRobot } from "react-icons/bs";
import { IoSparkles } from "react-icons/io5";
// eslint-disable-next-line no-unused-vars -- motion is referenced as a JSX namespace by this project's lint config.
import { motion } from "motion/react"
import { FcGoogle } from "react-icons/fc";
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, provider } from '../utils/firebase';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { saveMobileApiToken } from '../utils/mobile-session';
import axios from 'axios';
import { ServerUrl } from '../App';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { setUserData } from '../redux/userSlice';
function Auth({isModel = false}) {
    const dispatch = useDispatch()
    const navigate = useNavigate()

    const handleGoogleAuth = async () => {
        try {
            const native = Capacitor.isNativePlatform();
            let idToken;
            if (native) {
                const response = await FirebaseAuthentication.signInWithGoogle();
                const tokenResponse = await FirebaseAuthentication.getIdToken();
                idToken = tokenResponse.token;
                if (!response.user || !idToken) throw new Error("Google sign-in did not return a Firebase token.");
            } else {
                const response = await signInWithPopup(auth, provider);
                idToken = await response.user.getIdToken();
            }
            const result = await axios.post(ServerUrl + "/api/auth/google", { idToken, platform: native ? "native" : "web" }, { withCredentials: true });
            if (native) await saveMobileApiToken(result.data.accessToken);
            dispatch(setUserData(result.data.user || result.data));
            if (!isModel) navigate("/", { replace: true })
            


            
        } catch (error) {
            console.log(error)
            if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut().catch(() => {});
            else await signOut(auth).catch(() => {});
              dispatch(setUserData(null))
        }
    }
  return (
    <div className={`
      w-full 
      ${isModel ? "py-4" : "min-h-screen bg-[#f3f3f3] flex items-center justify-center px-6 py-20"}
    `}>
        <motion.div 
        initial={{opacity:0 , y:-40}} 
        animate={{opacity:1 , y:0}} 
        transition={{duration:1.05}}
        className={`
        w-full 
        ${isModel ? "max-w-md p-8 rounded-3xl" : "max-w-lg p-12 rounded-[32px]"}
        bg-white shadow-2xl border border-gray-200
      `}>
            <div className='flex items-center justify-center gap-3 mb-6'>
                <div className='bg-black text-white p-2 rounded-lg'>
                    <BsRobot size={18}/>

                </div>
                <h2 className='font-semibold text-lg'>InterviewIQ.AI</h2>
            </div>

            <h1 className='text-2xl md:text-3xl font-semibold text-center leading-snug mb-4'>
                Continue with
                <span className='bg-green-100 text-green-600 px-3 py-1 rounded-full inline-flex items-center gap-2'>
                    <IoSparkles size={16}/>
                    AI Smart Interview

                </span>
            </h1>

            <p className='text-gray-500 text-center text-sm md:text-base leading-relaxed mb-8'>
                Sign in to start AI-powered mock interviews,
        track your progress, and unlock detailed performance insights.
            </p>


            <motion.button 
            onClick={handleGoogleAuth}
            whileHover={{opacity:0.9 , scale:1.03}}
            whileTap={{opacity:1 , scale:0.98}}
            className='w-full flex items-center justify-center gap-3 py-3 bg-black text-white rounded-full shadow-md '>
                <FcGoogle size={20}/>
                Continue with Google

   
            </motion.button>
        </motion.div>

      
    </div>
  )
}

export default Auth
