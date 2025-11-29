// script.js (type=module)
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore, collection, doc, setDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp, getDocs, writeBatch, getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

/* ---------- Firebase config ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyDqN8_D1R8bWDzFxJ8-S5FFXkkgwtL_29Y",
  authDomain: "habitforge-demo.firebaseapp.com",
  projectId: "habitforge-demo",
  storageBucket: "habitforge-demo.firebasestorage.app",
  messagingSenderId: "949116247664",
  appId: "1:949116247664:web:df62a5b22166dfe7a31eb5",
};
/* -------------------------------------- */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- Helper functions ---------- */
const $ = s => document.querySelector(s);
const $all = s => Array.from(document.querySelectorAll(s));
const todayStr = (d = new Date()) => d.toISOString().slice(0,10);

/* ---------- DOM ---------- */
const logoutBtn = $('#logoutBtn');
const habitListEl = $('#habitList');
const habitNameInput = $('#habitName');
const categorySelect = $('#categorySelect');
const prioritySelect = $('#prioritySelect');
const addBtn = $('#addBtn');
const clearBtn = $('#clearBtn');
const searchInput = $('#searchInput');
const filterCategory = $('#filterCategory');
const sortSelect = $('#sortSelect');
const progressFill = $('#progressFill');
const progressTextBig = $('#progressTextBig');
const weekChart = $('#weekChart');
const resetTodayBtn = $('#resetTodayBtn');
const exportBtn = $('#exportBtn');
const statusUser = $('#statusUser');
const themeToggle = $('#themeToggle');
let currentUser = null;
let unsubHabits = null;

/* ---------- Auth Guard ---------- */
onAuthStateChanged(auth, (user) => {
  if (!user) {
    location.href = "login.html";
  } else {
    currentUser = user;
    statusUser.textContent = `Signed in as: ${user.email}`;
    ensureDailyReset(user.uid);
    subscribeHabits(user.uid);
  }
});

/* ---------- Logout ---------- */
logoutBtn.onclick = () => {
  signOut(auth).then(() => location.href = "login.html");
};

/* ---------- Firestore Realtime ---------- */
function subscribeHabits(uid) {
  if (unsubHabits) unsubHabits(); // clear old

  const colRef = collection(db, "users", uid, "habits");
  const q = query(colRef, orderBy("createdAt", "desc"));

  unsubHabits = onSnapshot(q, (snap) => {
    const arr = [];
    snap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
    renderHabits(arr);
    renderProgress(arr);
    renderWeekChart(arr);
  });
}

/* ---------- CRUD ---------- */
async function addHabit() {
  if (!currentUser) return;

  const name = habitNameInput.value.trim();
  if (!name) return alert("Enter habit name");

  const category = categorySelect.value || "General";
  const priority = prioritySelect.value || "normal";

  await addDoc(collection(db, "users", currentUser.uid, "habits"), {
    name,
    category,
    priority,
    createdAt: serverTimestamp(),
    streak: 0,
    completedToday: false,
    history: {}
  });

  habitNameInput.value = "";
}

async function toggleComplete(id, checked) {
  const ref = doc(db, "users", currentUser.uid, "habits", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const data = snap.data();
  const newStreak = checked ? (data.streak || 0) + 1 : 0;

  await updateDoc(ref, { completedToday: checked, streak: newStreak });
}

async function editHabit(id) {
  const ref = doc(db, "users", currentUser.uid, "habits", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const newName = prompt("Edit habit name:", snap.data().name);
  if (newName && newName.trim()) {
    await updateDoc(ref, { name: newName.trim() });
  }
}

async function deleteHabit(id) {
  if (!confirm("Delete this habit?")) return;
  await deleteDoc(doc(db, "users", currentUser.uid, "habits", id));
}

async function clearAllHabits() {
  if (!confirm("Delete ALL habits?")) return;

  const col = collection(db, "users", currentUser.uid, "habits");
  const snap = await getDocs(col);
  const batch = writeBatch(db);

  snap.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

/* ---------- Daily Reset ---------- */
async function ensureDailyReset(uid) {
  const userRef = doc(db, "users", uid);
  const userSnap = await getDoc(userRef);

  const userDoc = userSnap.exists()
    ? userSnap.data()
    : { lastActiveDate: todayStr() };

  const last = userDoc.lastActiveDate;
  const now = todayStr();

  if (last === now) return;

  const colSnap = await getDocs(collection(db, "users", uid, "habits"));
  const batch = writeBatch(db);

  colSnap.forEach((d) => {
    const data = d.data();
    const history = data.history || {};
    history[last] = !!data.completedToday;

    const newStreak = data.completedToday ? data.streak : 0;

    batch.update(d.ref, { history, completedToday: false, streak: newStreak });
  });

  batch.update(userRef, { lastActiveDate: now });
  await batch.commit();
}

/* ---------- Render Habits ---------- */
function renderHabits(habits) {
  if (!habits.length) {
    habitListEl.innerHTML = `<div class="card muted">No habits yet.</div>`;
    return;
  }

  let list = habits.slice();
  const search = searchInput.value.toLowerCase();
  const filter = filterCategory.value;
  const sort = sortSelect.value;

  if (filter !== "All") {
    list = list.filter(h => h.category === filter);
  }
  if (search) {
    list = list.filter(h => h.name.toLowerCase().includes(search));
  }
  if (sort === "az") list.sort((a,b)=>a.name.localeCompare(b.name));
  if (sort === "za") list.sort((a,b)=>b.name.localeCompare(a.name));
  if (sort === "streak") list.sort((a,b)=>(b.streak||0)-(a.streak||0));

  habitListEl.innerHTML = "";

  list.forEach(h => {
    const created = h.createdAt?.toDate?.()
      ? h.createdAt.toDate().toISOString().slice(0,10)
      : "—";

    const el = document.createElement("div");
    el.classList.add("habit-item");

    el.innerHTML = `
      <div class="habit-left">
        <input type="checkbox" data-id="${h.id}" ${h.completedToday ? "checked" : ""}>
        <div>
          <div class="habit-name">${h.name}</div>
          <div style="font-size:12px;color:var(--muted)">
            ${h.category} • Created ${created}
          </div>
        </div>
      </div>

      <div class="chips">
        <div class="chip">🔥 ${h.streak}</div>
        <button class="icon-btn" data-action="edit" data-id="${h.id}">✏</button>
        <button class="icon-btn" data-action="delete" data-id="${h.id}">🗑</button>
      </div>
    `;

    habitListEl.appendChild(el);
  });

  // checkbox listeners
  $all("input[type=checkbox]").forEach(cb =>
    cb.addEventListener("change", e => {
      toggleComplete(e.target.dataset.id, e.target.checked);
    })
  );

  // edit/delete buttons
  $all(".icon-btn").forEach(btn =>
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "edit") editHabit(id);
      if (action === "delete") deleteHabit(id);
    })
  );
}

/* ---------- Progress ---------- */
function renderProgress(habits) {
  const total = habits.length;
  const completed = habits.filter(h => h.completedToday).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  progressTextBig.textContent = `${completed} / ${total} completed`;
  progressFill.style.width = `${percent}%`;
}

/* ---------- Week Chart ---------- */
function renderWeekChart(habits) {
  const ctx = weekChart.getContext("2d");
  const w = weekChart.width;
  const h = weekChart.height;

  ctx.clearRect(0,0,w,h);

  const vals = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);

    const ds = d.toISOString().slice(0,10);
    let count = habits.filter(h => h.history && h.history[ds]).length;

    vals.push(count);
  }

  const max = Math.max(...vals, 1);
  const pad = 20;
  const bw = (w - pad*2) / 7 * 0.6;
  const gap = ((w - pad*2) / 7) - bw;

  vals.forEach((v,i)=>{
    const x = pad + i*(bw+gap);
    const barH = (v/max)*(h-pad*2);
    const y = h - pad - barH;

    const g = ctx.createLinearGradient(x,y,x,y+barH);
    g.addColorStop(0, "#00d084");
    g.addColorStop(1, "#1db954");

    ctx.fillStyle = g;
    ctx.fillRect(x,y,bw,barH);

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillText(v, x + bw/2 - 4, y - 4);
  });
}

/* ---------- Export JSON ---------- */
exportBtn.onclick = async () => {
  const snap = await getDocs(collection(db, "users", currentUser.uid, "habits"));
  const arr = [];
  snap.forEach(d => arr.push({ id: d.id, ...d.data() }));

  const blob = new Blob([JSON.stringify(arr, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `habitforge-${currentUser.uid}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

/* ---------- Reset Today ---------- */
resetTodayBtn.onclick = async () => {
  if (!currentUser) return;

  const col = collection(db, "users", currentUser.uid, "habits");
  const snap = await getDocs(col);

  const batch = writeBatch(db);
  snap.forEach(d => batch.update(d.ref, { completedToday: false, streak: 0 }));
  await batch.commit();
};

/* ---------- Add Habit ---------- */
addBtn.onclick = addHabit;
clearBtn.onclick = clearAllHabits;

/* ---------- Theme Toggle ---------- */
let theme = localStorage.getItem("hf_theme") || "dark";
applyTheme(theme);

function applyTheme(mode) {
  if (mode === "light") {
    document.documentElement.style.setProperty("--bg", "#f7faf9");
    document.documentElement.style.setProperty("--text", "#071019");
  } else {
    document.documentElement.style.setProperty("--bg", "#071019");
    document.documentElement.style.setProperty("--text", "#e6f7ef");
  }
}

themeToggle.onclick = () => {
  theme = theme === "dark" ? "light" : "dark";
  localStorage.setItem("hf_theme", theme);
  applyTheme(theme);
};
