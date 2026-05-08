# ⚡ DealBuzz — Affiliate Marketing Store (Demo : https://dealbuzz.netlify.app/admin.html)

A fully functional affiliate e-commerce storefront with Firebase backend,
real-time product sync, and a secured admin panel.

---

## 🗂 File Structure

```
affiliate-store/
├── index.html          ← Public storefront
├── admin.html          ← Admin panel (login protected)
├── style.css           ← Storefront styles
├── admin.css           ← Admin panel styles
├── store.js            ← Shared logic + storefront JS
├── admin.js            ← Admin panel JS (Firebase Auth + Firestore)
├── firebase-config.js  ← ★ YOUR FIREBASE CREDENTIALS GO HERE
└── README.md           ← This file
```

---

## 🚀 Quick Setup (5 Steps)

### Step 1 — Create a Firebase Project

1. Go to **https://console.firebase.google.com**
2. Click **"Add project"** → enter a name (e.g. `dealbuzz`) → Continue
3. Disable Google Analytics if not needed → **Create project**

---

### Step 2 — Get Your Firebase Config

1. In your project, click the **gear icon** → **Project Settings**
2. Scroll to **"Your apps"** → click the **`</>`** (Web) icon
3. Enter an app nickname → click **Register app**
4. Copy the `firebaseConfig` object values
5. Open **`firebase-config.js`** and replace the placeholder values:

```js
const FIREBASE_CONFIG = {
  apiKey:            "AIzaSy...",
  authDomain:        "your-project.firebaseapp.com",
  projectId:         "your-project",
  storageBucket:     "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123:web:abc..."
};
```

---

### Step 3 — Enable Email/Password Authentication

1. Firebase Console → **Authentication** → **Sign-in method** tab
2. Click **Email/Password** → Enable it → **Save**
3. Go to **Users** tab → **Add user**
4. Enter your admin email + a strong password → **Add user**
   > This is the login you'll use at `admin.html`

---

### Step 4 — Create Firestore Database + Security Rules

1. Firebase Console → **Firestore Database** → **Create database**
2. Choose **"Start in production mode"** → select your region → **Done**
3. Go to the **Rules** tab and replace the content with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /products/{id} {
      allow read:  if true;
      allow write: if request.auth != null;
    }
    match /settings/{id} {
      allow read:  if true;
      allow write: if request.auth != null;
    }
    match /categories/{id} {
      allow read:  if true;
      allow write: if request.auth != null;
    }
  }
}
```

4. Click **Publish**

---

### Step 5 — Deploy Your Store

#### Option A — Firebase Hosting (Free, Recommended)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# → Select your project
# → Public directory: .  (just a dot)
# → Single-page app: No
# → Overwrite index.html: No
firebase deploy
```
Your site will be live at `https://your-project.web.app`

#### Option B — Netlify Drop (Easiest, No CLI)
1. Go to **https://app.netlify.com/drop**
2. Drag the entire `affiliate-store/` folder onto the page
3. Live in ~10 seconds ✅

#### Option C — Hostinger (Your Existing Hosting)
1. Open Hostinger File Manager → `public_html/`
2. Upload all files from the `affiliate-store/` folder
3. Visit your domain

---

## 🔗 Adding Affiliate Products

1. Get your affiliate link:
   - **Amazon**: Product page → **Share** → Copy affiliate link (with your tag)
   - **Wishlink**: Create a wish → copy the Wishlink URL
   - **Flipkart**: Use the Flipkart affiliate dashboard link
   - **Meesho**: Use Meesho affiliate link

2. Go to `yourdomain.com/admin.html`
3. Log in with your Firebase email + password
4. **Add Product** → paste your link (platform auto-detected)
5. Fill: Name, Price, Image URL, Category → **Save**
6. Product appears on the storefront **instantly** (real-time sync ✅)

---

## 🖼 Getting Product Image URLs

| Platform | How to get the image URL |
|----------|--------------------------|
| Amazon   | Right-click product image → **Copy image address** |
| Wishlink | Right-click image on product page → **Copy image address** |
| Flipkart | Right-click thumbnail → **Copy image address** |
| Any      | Upload to **https://imgbb.com** (free) → use the direct link |

---

## ✅ Features

| Feature | Details |
|---------|---------|
| 🔥 Real-time sync | Products update instantly via Firestore onSnapshot |
| 🔐 Firebase Auth | Admin login via email/password (managed in Firebase Console) |
| 📦 Firestore DB | Products, settings, categories stored in the cloud |
| 🛒 Multi-platform | Auto-detects Amazon, Wishlink, Flipkart, Meesho links |
| 💜 Wishlist | Visitor wishlist stored in browser localStorage |
| 🔍 Search & Filter | Live search + category filters + sort options |
| 📱 Responsive | Works on mobile, tablet, desktop |
| 📤 Export/Import | Backup all products as JSON, restore anytime |
| ⚡ Skeleton loaders | Smooth loading experience while Firestore fetches data |
| 🏷 Badges | Hot Deal / New / Featured / Limited Stock / % Off |

---

## 🔒 Security Notes

- The admin panel (`admin.html`) is protected by Firebase Authentication
- Firestore rules only allow writes from authenticated users
- Visitors can only **read** products — they cannot modify anything
- Change your admin password anytime in **Admin Panel → Settings → Change Password**
- To add a second admin, go to Firebase Console → Authentication → Users → Add user

---

## 💡 Tips

- **Free tier limits**: Firebase Spark plan gives 50K reads/day and 20K writes/day — more than enough for a new store
- **Images**: Amazon CDN images may not load due to hotlink protection on some products. Use imgbb.com to re-host if needed
- **Custom domain**: In Firebase Hosting → Add custom domain → follow DNS instructions
- **Analytics**: Enable Google Analytics in Firebase to track visitors
