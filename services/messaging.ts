import { messaging, db } from "./firebase";
import { getToken } from "firebase/messaging";
import { doc, setDoc, getDoc, arrayUnion, addDoc, collection, serverTimestamp } from "firebase/firestore";

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;

// Só chamar a partir de um toque do usuário (botão nas Configurações).
// Nunca pedir permissão sozinho ao abrir/logar.
// Retorna o token só quando ele foi SALVO; qualquer falha retorna null
// para a tela mostrar o erro — nunca finge sucesso.
export const requestNotificationPermission = async (userId: string): Promise<string | null> => {
  try {
    if (!messaging || !("Notification" in window)) return null;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return null;

    const token = await getToken(messaging, { vapidKey: VAPID_KEY });
    if (!token) return null;

    // setDoc com merge: cria o documento do usuário se ainda não existir
    // (updateDoc falharia em silêncio nesse caso) e não apaga os outros campos.
    await setDoc(
      doc(db, "users", userId),
      { fcmTokens: arrayUnion(token) },
      { merge: true }
    );
    return token;
  } catch {
    // Sem log de token/payload. A tela trata o null como erro visível.
    return null;
  }
};

// dedupeId estável (ex.: tarefa+hora) evita o mesmo lembrete ser gravado
// duas vezes quando PC e celular estão abertos ao mesmo tempo: o segundo
// aparelho encontra o documento e não cria outro.
export const sendBroadcastNotification = async (
  title: string,
  body: string,
  senderId: string,
  type: string = "broadcast",
  dedupeId?: string
): Promise<boolean> => {
  try {
    const payload = {
      title,
      body,
      createdAt: serverTimestamp(),
      senderId,
      type
    };
    if (dedupeId) {
      const ref = doc(db, "notifications", dedupeId);
      const existing = await getDoc(ref);
      if (existing.exists()) return true; // outro aparelho já avisou
      await setDoc(ref, payload);
    } else {
      await addDoc(collection(db, "notifications"), payload);
    }
    return true;
  } catch {
    return false;
  }
};
