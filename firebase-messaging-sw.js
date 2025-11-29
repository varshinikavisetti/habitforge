// firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyDqN8_D1R8bWDzFxJ8-S5FFXkkgwtL_29Y",
  authDomain: "habitforge-demo.firebaseapp.com",
  projectId: "habitforge-demo",
  storageBucket: "habitforge-demo.firebasestorage.app",
  messagingSenderId: "949116247664",
  appId: "1:949116247664:web:df62a5b22166dfe7a31eb5",
};
firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage(function(payload) {
  const title = payload.notification.title || 'HabitForge';
  const options = {
    body: payload.notification.body,
    icon: '/logo192.png'
  };
  self.registration.showNotification(title, options);
});
