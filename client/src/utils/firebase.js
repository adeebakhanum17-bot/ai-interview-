
import { initializeApp } from "firebase/app";
import {getAuth, GoogleAuthProvider} from "firebase/auth"
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDm5ZSY3es_p8txdHocz9bSfDN17Xbb9Pk",
  authDomain: "ai-interview-dd39a.firebaseapp.com",
  projectId: "ai-interview-dd39a",
  storageBucket: "ai-interview-dd39a.firebasestorage.app",
  messagingSenderId: "532666544380",
  appId: "1:532666544380:web:c07e08ce38571fb9b5a779",
  measurementId: "G-JQ5ZVHJKJS"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const provider = new GoogleAuthProvider()
provider.setCustomParameters({ prompt: "select_account" })

export {auth , provider}
