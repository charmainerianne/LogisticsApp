import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';;

const firebaseConfig = {
  apiKey: "AIzaSyDIDJ6VziQkzaEr3ayFe18e6SMWHcew3IY",
  authDomain: "artfilier.firebaseapp.com",
  projectId: "artfilier",
  storageBucket: "artfilier.firebasestorage.app",
  messagingSenderId: "1077986564636",
  appId: "1:1077986564636:web:925ed319b242ae7366ddd9"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

const auth = getAuth(app);

export { app, auth};