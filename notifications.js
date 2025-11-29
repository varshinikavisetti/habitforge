// notifications.js (type=module)
// Re-uses existing Firebase app if present (prevents duplicate-initialize error)

import { getApps, getApp, initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore, collection, addDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDqN8_D1R8bWDzFxJ8-S5FFXkkgwtL_29Y",
  authDomain: "habitforge-demo.firebaseapp.com",
  projectId: "habitforge-demo",
  storageBucket: "habitforge-demo.firebasestorage.app",
  messagingSenderId: "949116247664",
  appId: "1:949116247664:web:df62a5b22166dfe7a31eb5",
};

// Use existing app if already initialized, else initialize
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* small UI insertion: add reminder button into top controls if present */
const topControls = document.querySelector('.top-controls');
if (topControls) {
  const btn = document.createElement('button');
  btn.className = 'btn small ghost';
  btn.textContent = 'Reminders';
  btn.onclick = openReminderPrompt;
  // insert before logout button (if present)
  const logout = document.getElementById('logoutBtn');
  if (logout) topControls.insertBefore(btn, logout);
  else topControls.appendChild(btn);
}

let uid = null;
onAuthStateChanged(auth, user => {
  if (user) {
    uid = user.uid;
    // listen to cloud reminders and schedule client notifications while tab is open
    listenReminders();
  } else {
    uid = null;
  }
});

async function openReminderPrompt(){
  if (!uid) return alert('Sign in to set reminders');
  const time = prompt('Set daily reminder time (HH:MM, 24h) e.g. 20:30 — leave empty to cancel');
  if (!time) return;
  const parts = time.split(':').map(x => parseInt(x, 10));
  if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) return alert('Invalid time format');
  const hh = parts[0], mm = parts[1];
  await addDoc(collection(db, 'users', uid, 'reminders'), { hh, mm, createdAt: new Date().toISOString() });
  alert('Reminder saved. Keep the app open for client reminders to trigger on this device.');
}

function listenReminders(){
  if (!uid) return;
  const col = collection(db, 'users', uid, 'reminders');
  onSnapshot(col, snap => {
    snap.forEach(doc => {
      const r = doc.data();
      scheduleLocalReminder(r.hh, r.mm, r);
    });
  });
}

function scheduleLocalReminder(hh, mm, meta){
  // compute next occurrence
  const now = new Date();
  const target = new Date();
  target.setHours(hh, mm, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  const delay = target - now;
  setTimeout(() => {
    showNotification('HabitForge Reminder', 'Time to check your habits!');
    scheduleLocalReminder(hh, mm, meta);
  }, delay);
}

function showNotification(title, body){
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification(title, { body, icon: '/logo192.png' });
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then(permission => {
      if (permission === "granted") new Notification(title, { body, icon: '/logo192.png' });
    });
  }
}
