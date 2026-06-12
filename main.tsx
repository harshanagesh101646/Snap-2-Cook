import React from "react";
import ReactDOM from "react-dom/client";
import {
  Clock3,
  Download,
  Flame,
  ImagePlus,
  Leaf,
  LogOut,
  Moon,
  PlusCircle,
  Search,
  Sun,
  Timer,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import {
  addDoc,
  collection,
  onSnapshot,
  query,
  serverTimestamp,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { auth, db } from "./lib/firebase";
import "./styles.css";

type Recipe = {
  id: string;
  title: string;
  time: string;
  servings: number;
  difficulty: string;
  image: string;
  ingredients: string[];
  createdAt?: unknown;
};

const FALLBACK_RECIPES: Recipe[] = [
  {
    id: "fallback-1",
    title: "Tomato Onion Stir Fry",
    time: "20 min",
    servings: 2,
    difficulty: "Easy",
    image: "https://images.unsplash.com/photo-1547592180-85f173990554?w=1200",
    ingredients: ["tomato", "onion", "garlic", "chili"],
  },
  {
    id: "fallback-2",
    title: "Carrot Beans Poriyal",
    time: "25 min",
    servings: 3,
    difficulty: "Easy",
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1200",
    ingredients: ["carrot", "beans", "coconut", "mustard"],
  },
  {
    id: "fallback-3",
    title: "Mixed Veg Curry",
    time: "35 min",
    servings: 4,
    difficulty: "Medium",
    image: "https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=1200",
    ingredients: ["potato", "peas", "carrot", "tomato", "onion"],
  },
];

const KNOWN_INGREDIENTS = [
  "tomato",
  "onion",
  "potato",
  "carrot",
  "beans",
  "cabbage",
  "capsicum",
  "brinjal",
  "eggplant",
  "ladyfinger",
  "okra",
  "cauliflower",
  "broccoli",
  "spinach",
  "peas",
  "corn",
  "chili",
  "garlic",
  "ginger",
];

function normalizeText(value: string) {
  return value.toLowerCase().trim();
}

function extractIngredientsFromText(value: string): string[] {
  const text = normalizeText(value);
  return KNOWN_INGREDIENTS.filter((item) => text.includes(item));
}

function parseManualIngredients(value: string): string[] {
  const seen = new Set<string>();
  const items = value
    .split(",")
    .map((item) => normalizeText(item))
    .filter(Boolean);
  items.forEach((item) => seen.add(item));
  return Array.from(seen);
}

function getRecipeScore(recipe: Recipe, detectedIngredients: string[]) {
  const recipeIngredients = recipe.ingredients.map(normalizeText);
  const matches = detectedIngredients.filter((item) =>
    recipeIngredients.includes(item)
  );
  return {
    matches,
    score: matches.length / Math.max(recipeIngredients.length, 1),
  };
}

function RecipeSkeleton() {
  return (
    <div className="recipe-skeleton">
      <div className="skeleton-image" />
      <div className="skeleton-line long" />
      <div className="skeleton-line" />
      <div className="skeleton-chip-row">
        <div className="skeleton-chip" />
        <div className="skeleton-chip" />
        <div className="skeleton-chip" />
      </div>
    </div>
  );
}

function App() {
  const [recipes, setRecipes] = React.useState<Recipe[]>([]);
  const [loadingRecipes, setLoadingRecipes] = React.useState(true);
  const [photoPreview, setPhotoPreview] = React.useState("");
  const [selectedFileName, setSelectedFileName] = React.useState("");
  const [manualIngredients, setManualIngredients] = React.useState("");
  const [searchIngredients, setSearchIngredients] = React.useState("");
  const [detectedIngredients, setDetectedIngredients] = React.useState<string[]>([]);
  const [analysisMessage, setAnalysisMessage] = React.useState("");
  const [analyzing, setAnalyzing] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [authMode, setAuthMode] = React.useState<"login" | "signup">("login");
  const [user, setUser] = React.useState<User | null>(null);
  const [isDemoUser, setIsDemoUser] = React.useState(false);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [authMessage, setAuthMessage] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<"home" | "analyze" | "add">(
    "home"
  );
  const [darkMode, setDarkMode] = React.useState(false);

  const [newTitle, setNewTitle] = React.useState("");
  const [newTime, setNewTime] = React.useState("");
  const [newServings, setNewServings] = React.useState("2");
  const [newDifficulty, setNewDifficulty] = React.useState("Easy");
  const [newIngredients, setNewIngredients] = React.useState("");
  const [newImageData, setNewImageData] = React.useState("");
  const [newImageName, setNewImageName] = React.useState("");
  const [recipeMessage, setRecipeMessage] = React.useState("");

  const addImageInputRef = React.useRef<HTMLInputElement | null>(null);
  const analyzeImageInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const savedTheme = localStorage.getItem("snap2cook-theme");
    if (savedTheme === "dark") {
      setDarkMode(true);
      document.body.classList.add("dark");
    }
  }, []);

  React.useEffect(() => {
    document.body.classList.toggle("dark", darkMode);
    localStorage.setItem("snap2cook-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  React.useEffect(() => {
    const recipesQuery = query(collection(db, "recipes"));
    const unsubscribe = onSnapshot(
      recipesQuery,
      (snapshot) => {
        const firestoreRecipes = snapshot.docs
          .map((doc) => {
            const data = doc.data() as Partial<Recipe>;
            if (!data.title || !Array.isArray(data.ingredients)) {
              return null;
            }
            return {
              id: doc.id,
              title: data.title ?? "Untitled Recipe",
              time: data.time ?? "N/A",
              servings: Number(data.servings ?? 1),
              difficulty: data.difficulty ?? "Easy",
              image: data.image ?? "",
              ingredients: data.ingredients.map((item) =>
                normalizeText(String(item))
              ),
              createdAt: data.createdAt,
            } satisfies Recipe;
          })
          .filter((item): item is Recipe => item !== null);

        setRecipes(
          firestoreRecipes.length > 0 ? firestoreRecipes : FALLBACK_RECIPES
        );
        setLoadingRecipes(false);
      },
      () => {
        setRecipes(FALLBACK_RECIPES);
        setLoadingRecipes(false);
      }
    );
    return () => unsubscribe();
  }, []);

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const matchedRecipes = React.useMemo(() => {
    if (detectedIngredients.length === 0) {
      return [];
    }

    return recipes
      .map((recipe) => {
        const result = getRecipeScore(recipe, detectedIngredients);
        return { recipe, ...result };
      })
      .filter((item) => item.matches.length > 0)
      .sort((a, b) => b.score - a.score);
  }, [recipes, detectedIngredients]);

  function onAnalyzePhotoFile(file: File) {
    const imageUrl = URL.createObjectURL(file);
    setPhotoPreview(imageUrl);
    setSelectedFileName(file.name);
    const fromFileName = extractIngredientsFromText(file.name);
    const fromManual = parseManualIngredients(manualIngredients);
    const unique = new Set<string>([...fromFileName, ...fromManual]);
    setDetectedIngredients(Array.from(unique));
    setAnalysisMessage("");
  }

  function onPhotoSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    onAnalyzePhotoFile(file);
  }

  function onAnalyzeDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (!file) {
      return;
    }
    onAnalyzePhotoFile(file);
  }

  function onAnalyzeClick() {
    setAnalyzing(true);
    window.setTimeout(() => {
      const fromFileName = extractIngredientsFromText(selectedFileName);
      const fromManual = parseManualIngredients(manualIngredients);
      const merged = Array.from(new Set<string>([...fromFileName, ...fromManual]));

      if (merged.length > 0) {
        setDetectedIngredients(merged);
        setAnalysisMessage("Ingredients detected successfully.");
        setAnalyzing(false);
        return;
      }

      const fallbackFromRecipes = recipes
        .flatMap((recipe) => recipe.ingredients)
        .map(normalizeText)
        .slice(0, 4);
      const fallback = fallbackFromRecipes.length
        ? Array.from(new Set(fallbackFromRecipes))
        : ["tomato", "onion", "potato"];

      setDetectedIngredients(fallback);
      setAnalysisMessage(
        "Could not auto-read ingredients from image. Showing best matches from trending recipes."
      );
      setAnalyzing(false);
    }, 900);
  }

  function onHeroSearchSubmit() {
    setManualIngredients(searchIngredients);
    setActiveTab("analyze");
    setAnalysisMessage("Copied ingredients from search. Click Analyze.");
  }

  async function handleAuthSubmit() {
    setAuthMessage("");
    const normalizedEmail = email.trim().toLowerCase();
    const demoEmail = "demo@snap2cook.com";
    const demoPassword = "Demo@123";

    if (normalizedEmail === demoEmail && password === demoPassword) {
      setIsDemoUser(true);
      setAuthMessage("Demo login successful.");
      return;
    }

    try {
      if (authMode === "signup") {
        await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        setIsDemoUser(false);
        setAuthMessage("Account created and logged in.");
      } else {
        await signInWithEmailAndPassword(auth, normalizedEmail, password);
        setIsDemoUser(false);
        setAuthMessage("Login successful.");
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Authentication failed.";
      setAuthMessage(message);
    }
  }

  async function handleLogout() {
    if (isDemoUser) {
      setIsDemoUser(false);
      setEmail("");
      setPassword("");
      setAuthMessage("Demo user logged out.");
      return;
    }
    await signOut(auth);
    setAuthMessage("Logged out.");
  }

  function downloadRecipe(recipe: Recipe) {
    const content = [
      `Recipe: ${recipe.title}`,
      `Time: ${recipe.time}`,
      `Servings: ${recipe.servings}`,
      `Difficulty: ${recipe.difficulty}`,
      "",
      "Ingredients:",
      ...recipe.ingredients.map((item) => `- ${item}`),
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${recipe.title.replace(/\s+/g, "-").toLowerCase()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function readAddRecipeImage(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      setNewImageData(result);
      setNewImageName(file.name);
    };
    reader.readAsDataURL(file);
  }

  function onAddRecipeFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    readAddRecipeImage(file);
  }

  function onAddRecipeDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (!file) {
      return;
    }
    readAddRecipeImage(file);
  }

  async function handleAddRecipe() {
    setRecipeMessage("");
    const parsedIngredients = parseManualIngredients(newIngredients);
    if (!newTitle.trim() || parsedIngredients.length === 0) {
      setRecipeMessage("Title and ingredients are required.");
      return;
    }
    try {
      await addDoc(collection(db, "recipes"), {
        title: newTitle.trim(),
        time: newTime.trim() || "20 min",
        servings: Number(newServings || "2"),
        difficulty: newDifficulty,
        image:
          newImageData ||
          "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1200",
        ingredients: parsedIngredients,
        createdAt: serverTimestamp(),
      });
      setNewTitle("");
      setNewTime("");
      setNewServings("2");
      setNewDifficulty("Easy");
      setNewIngredients("");
      setNewImageData("");
      setNewImageName("");
      setRecipeMessage("Recipe added. Home updates live.");
      setActiveTab("home");
    } catch (error) {
      setRecipeMessage(
        error instanceof Error ? error.message : "Could not add recipe."
      );
    }
  }

  if (authLoading) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <h1>Snap2Cook</h1>
          <p>Checking your login session...</p>
        </div>
      </main>
    );
  }

  const isLoggedIn = Boolean(user) || isDemoUser;
  const currentUserEmail = isDemoUser ? "demo@snap2cook.com" : user?.email ?? "";

  if (!isLoggedIn) {
    return (
      <main className="auth-shell">
        <section className="auth-card animate-float">
          <div className="graphic-row" aria-hidden>
            <span>🥕</span>
            <span>🥦</span>
            <span>🍅</span>
            <span>🧅</span>
          </div>
          <h1>Welcome to Snap2Cook</h1>
          <p>Login first, then upload veggies and get recipes instantly.</p>
          <p className="status">Demo account: demo@snap2cook.com / Demo@123</p>
          <div className="row" style={{ marginBottom: 10 }}>
            <button
              className={authMode === "login" ? "btn-primary" : "btn-soft"}
              onClick={() => setAuthMode("login")}
            >
              Login
            </button>
            <button
              className={authMode === "signup" ? "btn-primary" : "btn-soft"}
              onClick={() => setAuthMode("signup")}
            >
              Sign Up
            </button>
          </div>
          <label>Email</label>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@email.com"
          />
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimum 6 characters"
          />
          <button className="btn-primary w-full" onClick={handleAuthSubmit}>
            {authMode === "signup" ? "Create Account" : "Login"}
          </button>
          {authMessage ? <p className="status">{authMessage}</p> : null}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="container">
        <header className="hero animate-glow">
          <div className="hero-overlay" />
          <span className="floating-icon icon-1">🍅</span>
          <span className="floating-icon icon-2">🥕</span>
          <span className="floating-icon icon-3">🥬</span>
          <span className="floating-icon icon-4">🌶️</span>
          <div className="hero-content fade-in-up">
            <h1>Cook Smarter With Snap2Cook</h1>
            <p>
              Upload ingredients, discover recipes instantly, and enjoy a rich
              food-first experience.
            </p>
            <div className="hero-search">
              <Search size={18} />
              <input
                type="text"
                placeholder="Enter ingredients..."
                value={searchIngredients}
                onChange={(event) => setSearchIngredients(event.target.value)}
              />
              <button className="btn-accent" onClick={onHeroSearchSubmit}>
                Find Recipes
              </button>
            </div>
            <div className="hero-badges">
              <span className="chip">Live recipes</span>
              <span className="chip">Instant matching</span>
              <span className="chip">Download recipe</span>
              <span className="chip">Logged in: {currentUserEmail}</span>
            </div>
          </div>
        </header>

        <div className="top-actions">
          <div className="row">
            <button
              className={activeTab === "home" ? "btn-primary" : "btn-soft"}
              onClick={() => setActiveTab("home")}
            >
              <Flame size={16} /> Home
            </button>
            <button
              className={activeTab === "analyze" ? "btn-primary" : "btn-soft"}
              onClick={() => setActiveTab("analyze")}
            >
              <Search size={16} /> Analyze
            </button>
            <button
              className={activeTab === "add" ? "btn-primary" : "btn-soft"}
              onClick={() => setActiveTab("add")}
            >
              <PlusCircle size={16} /> Add Recipe
            </button>
          </div>
          <div className="row">
            <button className="btn-soft" onClick={() => setDarkMode((prev) => !prev)}>
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
              {darkMode ? "Light" : "Dark"}
            </button>
            <button className="btn-secondary" onClick={handleLogout}>
              <LogOut size={16} /> Logout
            </button>
          </div>
        </div>

        {activeTab === "home" ? (
          <section className="panel">
            <h2 className="section-title">
              <Flame size={18} /> Trending Recipes
            </h2>
            <p className="status">
              Recommended for you. New recipes appear here live from Firestore.
            </p>
            {loadingRecipes ? (
              <div className="recipes-grid">
                {Array.from({ length: 6 }).map((_, index) => (
                  <RecipeSkeleton key={index} />
                ))}
              </div>
            ) : recipes.length === 0 ? (
              <div className="empty-state">
                <div className="empty-emoji">🍳</div>
                <p>No recipes yet. Add your first recipe!</p>
              </div>
            ) : (
              <div className="recipes-grid">
                {recipes.map((recipe) => (
                  <article className="card card-hover" key={recipe.id}>
                    {recipe.image ? <img src={recipe.image} alt={recipe.title} /> : null}
                    <div className="card-body">
                      <h3>{recipe.title}</h3>
                      <p className="meta meta-row">
                        <span>
                          <Clock3 size={14} /> {recipe.time}
                        </span>
                        <span>
                          <Users size={14} /> {recipe.servings}
                        </span>
                        <span>
                          <UtensilsCrossed size={14} /> {recipe.difficulty}
                        </span>
                      </p>
                      <div className="ingredient-tags">
                        {recipe.ingredients.map((item) => (
                          <span key={`${recipe.id}-${item}`} className="tag">
                            {item}
                          </span>
                        ))}
                      </div>
                      <button
                        className="btn-primary"
                        style={{ marginTop: 10 }}
                        onClick={() => downloadRecipe(recipe)}
                      >
                        <Download size={15} />
                        Download Recipe
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {activeTab === "analyze" ? (
          <section className="panel">
            <h2 className="section-title">
              <Search size={18} /> Analyze Ingredients
            </h2>
            <div
              className="dropzone"
              onDrop={onAnalyzeDrop}
              onDragOver={(event) => event.preventDefault()}
              onClick={() => analyzeImageInputRef.current?.click()}
            >
              <ImagePlus size={20} />
              <p>Drag and drop ingredient image here, or click to upload</p>
              <input
                ref={analyzeImageInputRef}
                hidden
                type="file"
                accept="image/*"
                onChange={onPhotoSelect}
              />
            </div>

            <label>Optional manual ingredients</label>
            <input
              type="text"
              placeholder="tomato, onion, carrot"
              value={manualIngredients}
              onChange={(event) => setManualIngredients(event.target.value)}
            />

            <button className="btn-primary" onClick={onAnalyzeClick}>
              <Search size={16} /> Analyze Ingredients
            </button>
            {analysisMessage ? <p className="status">{analysisMessage}</p> : null}

            {photoPreview ? (
              <img className="preview" src={photoPreview} alt="Uploaded ingredients" />
            ) : null}

            <h3 className="sub-title">Matching Recipes</h3>
            {analyzing ? (
              <div className="recipes-grid">
                {Array.from({ length: 3 }).map((_, index) => (
                  <RecipeSkeleton key={index} />
                ))}
              </div>
            ) : matchedRecipes.length === 0 ? (
              <div className="empty-state">
                <div className="empty-emoji">🥗</div>
                <p>No matching recipe yet. Try a different ingredient mix.</p>
              </div>
            ) : (
              <div className="recipes-grid">
                {matchedRecipes.map(({ recipe, matches }) => (
                  <article className="card card-hover" key={recipe.id}>
                    {recipe.image ? <img src={recipe.image} alt={recipe.title} /> : null}
                    <div className="card-body">
                      <h3>{recipe.title}</h3>
                      <p className="meta meta-row">
                        <span>
                          <Timer size={14} /> {recipe.time}
                        </span>
                        <span>
                          <Users size={14} /> {recipe.servings}
                        </span>
                        <span>
                          <Leaf size={14} /> {recipe.difficulty}
                        </span>
                      </p>
                      <div className="ingredient-tags">
                        {recipe.ingredients.map((item) => (
                          <span
                            key={`${recipe.id}-match-${item}`}
                            className={`tag ${
                              matches.includes(item.toLowerCase()) ? "tag-match" : ""
                            }`}
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {activeTab === "add" ? (
          <section className="panel">
            <h2 className="section-title">
              <PlusCircle size={18} /> Add Recipe
            </h2>
            <div className="add-grid">
              <div className="add-form">
                <label>Recipe Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(event) => setNewTitle(event.target.value)}
                  placeholder="Tomato Rice"
                />
                <div className="row row-wrap">
                  <div className="field">
                    <label>
                      <Clock3 size={14} /> Time
                    </label>
                    <input
                      type="text"
                      value={newTime}
                      onChange={(event) => setNewTime(event.target.value)}
                      placeholder="25 min"
                    />
                  </div>
                  <div className="field">
                    <label>
                      <Users size={14} /> Servings
                    </label>
                    <input
                      type="text"
                      value={newServings}
                      onChange={(event) => setNewServings(event.target.value)}
                      placeholder="2"
                    />
                  </div>
                  <div className="field">
                    <label>
                      <Leaf size={14} /> Difficulty
                    </label>
                    <input
                      type="text"
                      value={newDifficulty}
                      onChange={(event) => setNewDifficulty(event.target.value)}
                      placeholder="Easy"
                    />
                  </div>
                </div>
                <label>Ingredients (comma separated)</label>
                <input
                  type="text"
                  value={newIngredients}
                  onChange={(event) => setNewIngredients(event.target.value)}
                  placeholder="tomato, onion, garlic"
                />

                <div
                  className="dropzone"
                  onDrop={onAddRecipeDrop}
                  onDragOver={(event) => event.preventDefault()}
                  onClick={() => addImageInputRef.current?.click()}
                >
                  <ImagePlus size={20} />
                  <p>Drag & drop recipe image, or click to upload</p>
                  <small>{newImageName ? `Selected: ${newImageName}` : ""}</small>
                  <input
                    ref={addImageInputRef}
                    hidden
                    type="file"
                    accept="image/*"
                    onChange={onAddRecipeFileChange}
                  />
                </div>

                <button className="btn-primary" onClick={handleAddRecipe}>
                  Save Recipe
                </button>
                {recipeMessage ? <p className="status">{recipeMessage}</p> : null}
              </div>

              <aside className="preview-pane">
                <h3 className="sub-title">Live Preview</h3>
                <article className="card">
                  {newImageData ? (
                    <img src={newImageData} alt="Recipe preview" />
                  ) : (
                    <div className="image-placeholder">🍽️ Recipe image preview</div>
                  )}
                  <div className="card-body">
                    <h3>{newTitle || "Your Recipe Title"}</h3>
                    <p className="meta meta-row">
                      <span>
                        <Clock3 size={14} /> {newTime || "20 min"}
                      </span>
                      <span>
                        <Users size={14} /> {newServings || "2"}
                      </span>
                      <span>
                        <Leaf size={14} /> {newDifficulty || "Easy"}
                      </span>
                    </p>
                    <div className="ingredient-tags">
                      {parseManualIngredients(newIngredients).length === 0 ? (
                        <span className="tag">No ingredients yet</span>
                      ) : (
                        parseManualIngredients(newIngredients).map((item) => (
                          <span key={`preview-${item}`} className="tag">
                            {item}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </article>
              </aside>
            </div>
          </section>
        ) : null}
      </section>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
