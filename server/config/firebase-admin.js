import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

let firebaseAdminAuth;

export const getFirebaseAdminAuth = () => {
  if (!firebaseAdminAuth) {
    const projectId = process.env.FIREBASE_PROJECT_ID || "ai-interview-dd39a";
    const firebaseApp = getApps()[0] || initializeApp({ projectId });
    firebaseAdminAuth = getAuth(firebaseApp);
  }
  return firebaseAdminAuth;
};
