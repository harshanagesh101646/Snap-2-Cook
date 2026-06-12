const admin = require("firebase-admin");

const serviceAccount = require("./snap2cook-a7304-firebase-adminsdk-fbsvc-1118fad751.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

async function seed() {
  const recipes = [
    {
      title: "Tomato Rice",
      time: "25 min",
      servings: 2,
      difficulty: "Easy",
      image:
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900",
      ingredients: ["tomato", "onion", "garlic"],
    },
    {
      title: "Veg Kurma",
      time: "35 min",
      servings: 4,
      difficulty: "Medium",
      image:
        "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=900",
      ingredients: ["carrot", "beans", "peas", "onion"],
    },
    {
      title: "Aloo Fry",
      time: "20 min",
      servings: 3,
      difficulty: "Easy",
      image:
        "https://images.unsplash.com/photo-1626200419199-391ae4be7a41?w=900",
      ingredients: ["potato", "chili", "onion"],
    },
  ];

  for (const recipe of recipes) {
    await db.collection("recipes").add({
      ...recipe,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  console.log("Seeded recipes successfully");
}

seed().catch((error) => {
  console.error("Failed to seed Firestore:", error);
  process.exit(1);
});
