# Snap2Cook Smart Recipe Finder

A Vite + React + TypeScript frontend app scaffolded with shadcn/ui components.

This project lets users upload a photo of ingredients, detects (mock) ingredients, and shows recipe suggestions. It is wired to Firestore so you can store and fetch recipes from the cloud.

---

## ✅ Getting started (what you need to do)

### 1) Install dependencies

```bash
npm install
```

### 2) Create your local environment vars (Firebase config)

```bash
cp .env.local.example .env.local
```

Then open `./.env.local` and paste your Firebase app config values (see next section).

### 3) Run the dev server

```bash
npm run dev
```

Open the URL printed in the terminal (e.g. `http://localhost:8081`).

---

## 🔥 Firebase setup (required for real recipes)

This project uses Firebase **Firestore** to store recipe documents. If you skip this, the app will still work using built-in mock recipes.

### 1) Create a Firebase project

1. Go to https://console.firebase.google.com/
2. Click **Add project** → follow the prompts (Analytics is optional).

### 2) Register a Web app

1. In the Firebase console, open your project.
2. Go to **Project settings** → **Your apps** → click **</> (Web)**.
3. Register the app and copy the config values.

### 3) Add the config values to `./.env.local`

Replace the placeholders in `./.env.local` with what you got from Firebase:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
```

> ✅ `./.env.local` is gitignored, so your keys stay private.

### 4) Create Firestore data (recipes)

1. In the Firebase console, open **Firestore Database**.
2. Click **Create database** (start in test mode for easy dev).
3. Create a collection named `recipes`.
4. Add documents with this shape:

```json
{
  "title": "Tomato Basil Pasta",
  "time": "25 min",
  "servings": 2,
  "difficulty": "Easy",
  "image": "https://images.unsplash.com/...",
  "ingredients": ["Tomato", "Basil", "Garlic", "Pasta"]
}
```

---

## 🧠 How the app uses Firebase

- `src/lib/firebase.ts` initializes Firebase using your `.env.local` values
- `src/lib/recipe.ts` fetches the `recipes` collection from Firestore
- `src/components/RecipeResults.tsx` shows recipes and matches them against detected ingredients

---

## ✅ Want more features?

I can help you add any of the following:

- 🔐 Firebase Auth (login/signup and user-specific data)
- ⭐ Favorite recipes saved per user
- 📝 A UI to create/edit recipes from inside the app
- 📷 Real ingredient detection (instead of mock data)
