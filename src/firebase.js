import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDXHsH6eW4cWnAaE6kd3f8d8f8d8f8d8f8',
  authDomain: 'sookmyung-scholarship.firebaseapp.com',
  projectId: 'sookmyung-scholarship',
  storageBucket: 'sookmyung-scholarship.appspot.com',
  messagingSenderId: '123456789012',
  appId: '1:123456789012:web:abcdefghijklmnop',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
