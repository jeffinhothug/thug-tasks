import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getMessaging, Messaging } from "firebase/messaging";

// TODO: SUBSTITUA COM AS CONFIGURAÇÕES DO SEU PROJETO FIREBASE REAL
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);

// Cache persistente (IndexedDB): tarefa salva sem rede fica enfileirada
// NESTE aparelho, sobrevive a fechar/reabrir e sincroniza quando a rede
// voltar. A confirmação de cada escrita continua sendo aguardada em
// taskLogic — offline não finge sucesso, só não perde o digitado.
const db = initializeFirestore(app, {
  // Força HTTP para vencer AdGuard e Firewalls
  experimentalForceLongPolling: true,
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

const auth = getAuth(app);
let messaging: Messaging | null = null;
try {
  messaging = getMessaging(app);
} catch {
  messaging = null; // navegador sem suporte a push; o resto do app funciona
}

// O App.tsx lida com o monitoramento de Auth e login se necessário
export { db, auth, messaging };