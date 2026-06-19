import { initializeApp } from 'firebase/app';
import { getDatabase, ref, onValue, set } from 'firebase/database';
import { Barber, ServiceCategory } from './types';

export const firebaseConfig = {
  apiKey: "AIzaSyDLWpsqHb3j4cJXX_mU18WvNppQy8-5C3M",
  authDomain: "akmal-barbar.firebaseapp.com",
  databaseURL: "https://akmal-barbar-default-rtdb.firebaseio.com",
  projectId: "akmal-barbar",
  storageBucket: "akmal-barbar.firebasestorage.app",
  messagingSenderId: "448360994017",
  appId: "1:448360994017:web:6e15eeec335dc53d1b93a0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);

/**
 * Utility: Converts a Google drive link ("Anyone with the link")
 * into a directly renderable direct link.
 */
export function convertGoogleDriveLink(url: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  
  // Try matching standard patterns like /file/d/FILE_ID/view or ?id=FILE_ID
  const matchD = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchD && matchD[1]) {
    return `https://lh3.googleusercontent.com/d/${matchD[1]}`;
  }
  const matchId = trimmed.match(/id=([a-zA-Z0-9_-]+)/);
  if (matchId && matchId[1]) {
    return `https://lh3.googleusercontent.com/d/${matchId[1]}`;
  }
  return trimmed;
}

/**
 * Bootstrap DB: Check if database nodes are empty, and populate with clean defaults.
 */
export function checkAndSeedDatabase() {
  // Check barbers
  const barbersRef = ref(rtdb, 'barbers');
  onValue(barbersRef, (snapshot) => {
    if (!snapshot.exists()) {
      // Seed default professional barbers
      const defaultBarbers: { [key: string]: Barber } = {
        'barber1': {
          name: 'Akmal Khan (Senior Master)',
          photoUrl: 'https://lh3.googleusercontent.com/d/1Zt9i_D5d-6yS9vE0uWp9yH-9o8M3_8eE' // Sample Google drive id pattern
        },
        'barber2': {
          name: 'Rehan Shah (Hairstyle Expert)',
          photoUrl: 'https://lh3.googleusercontent.com/d/1_9vE0uWp9yH-9o8M3_8eEZt9i_D5d-6'
        },
        'barber3': {
          name: 'Bilal Ahmad (Beard & Grooming Spec)',
          photoUrl: 'https://lh3.googleusercontent.com/d/1H-9o8M3_8eEZt9i_D5d-6yS9vE0uWp9y'
        }
      };
      set(barbersRef, defaultBarbers);
    }
  }, { onlyOnce: true });

  // Check categories
  const categoriesRef = ref(rtdb, 'categories');
  onValue(categoriesRef, (snapshot) => {
    if (!snapshot.exists()) {
      // Seed default PKR service prices
      const defaultCategories: { [key: string]: ServiceCategory } = {
        'service1': { name: 'Premium Hair Cut', price: 600 },
        'service2': { name: 'Royal Facial/Spa', price: 1200 },
        'service3': { name: 'Beard Trim & Clean Shave', price: 300 },
        'service4': { name: 'Hair Wash & Conditioning', price: 200 },
        'service5': { name: 'Massage & Relaxer', price: 400 }
      };
      set(categoriesRef, defaultCategories);
    }
  }, { onlyOnce: true });
}
