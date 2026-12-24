import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let firebaseAdminAuth;

export const getFirebaseAdminAuth = () => {
  if (!firebaseAdminAuth) {
    const projectId = process.env.FIREBASE_PROJECT_ID || "ai-interview-dd39a";
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const credential = clientEmail && privateKey
      ? cert({ projectId, clientEmail, privateKey })
      : applicationDefault();
    const firebaseApp = getApps()[0] || initializeApp({ projectId, credential });
    firebaseAdminAuth = getAuth(firebaseApp);
  }
  return firebaseAdminAuth;
};
