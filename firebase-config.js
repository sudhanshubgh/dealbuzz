// ================================================================
//  DealBuzz — Firebase Configuration
//  Replace the placeholder values below with your own project's
//  config from the Firebase Console.
//
//  HOW TO GET YOUR CONFIG:
//  1. Go to https://console.firebase.google.com
//  2. Open your project (or create one)
//  3. Click the gear icon → Project Settings
//  4. Scroll to "Your apps" → click the </> (Web) icon
//  5. Register the app, then copy the firebaseConfig object here
// ================================================================

const FIREBASE_CONFIG = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT_ID.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId:             "YOUR_APP_ID"
};

// ================================================================
//  REQUIRED SETUP STEPS (do these once in Firebase Console)
//
//  ── STEP 1: Enable Email/Password Auth ──────────────────────────
//  Firebase Console → Authentication → Sign-in method
//  → Enable "Email/Password"
//
//  ── STEP 2: Create your Admin User ──────────────────────────────
//  Firebase Console → Authentication → Users → Add user
//  Enter your admin email + password (e.g. admin@yoursite.com)
//
//  ── STEP 3: Create Firestore Database ───────────────────────────
//  Firebase Console → Firestore Database → Create database
//  Choose "Start in production mode" → pick your region → Done
//
//  ── STEP 4: Set Firestore Security Rules ────────────────────────
//  Firebase Console → Firestore Database → Rules tab
//  Replace the default rules with:
//
//  rules_version = '2';
//  service cloud.firestore {
//    match /databases/{database}/documents {
//
//      // Products: anyone can read, only logged-in admin can write
//      match /products/{id} {
//        allow read:  if true;
//        allow write: if request.auth != null;
//      }
//
//      // Settings: anyone can read, only logged-in admin can write
//      match /settings/{id} {
//        allow read:  if true;
//        allow write: if request.auth != null;
//      }
//
//      // Categories: anyone can read, only logged-in admin can write
//      match /categories/{id} {
//        allow read:  if true;
//        allow write: if request.auth != null;
//      }
//    }
//  }
//
//  Click "Publish" to save the rules.
//
//  ── STEP 5: Deploy ───────────────────────────────────────────────
//  Option A — Firebase Hosting (recommended, free):
//    npm install -g firebase-tools
//    firebase login
//    firebase init hosting   (choose your project, set public dir to ".")
//    firebase deploy
//
//  Option B — Netlify Drop (easiest):
//    Go to https://app.netlify.com/drop
//    Drag the entire affiliate-store folder → live in seconds
//
//  Option C — Hostinger:
//    Upload all files via File Manager to public_html/
// ================================================================
