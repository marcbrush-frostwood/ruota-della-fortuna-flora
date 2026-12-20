import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { getDatabase, ref, set, remove, onValue, get, runTransaction } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
import { firebaseConfig, GAME_ID } from './firebase-config.js';

export const configured = !Object.values(firebaseConfig).some(value => String(value).includes('INCOLLA'));
export const app = configured ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getDatabase(app) : null;
export const refs = db ? {
  public: ref(db, `games/${GAME_ID}/public`),
  private: ref(db, `games/${GAME_ID}/private/phrases`),
  spinRequest: ref(db, `games/${GAME_ID}/requests/spin`),
  mysteryRequest: ref(db, `games/${GAME_ID}/requests/mystery`),
  jollyRequest: ref(db, `games/${GAME_ID}/requests/jolly`),
  connected: ref(db, '.info/connected')
} : {};
export { onValue, get, set, remove, ref, runTransaction, onAuthStateChanged, signInWithEmailAndPassword, signOut };

export async function anonymous() {
  if (!configured) throw new Error('Firebase non configurato. Apri public/js/firebase-config.js.');
  // Riutilizza l'utente già autenticato (anche se il conduttore apre uno schermo pubblico).
  if (!auth.currentUser) await new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, async user => {
      stop();
      if (user) resolve();
      else signInAnonymously(auth).then(resolve, reject);
    }, reject);
  });
}
export function connectionWatch(callback) {
  return onValue(refs.connected, s => callback(s.val() === true));
}
export function subscribe(callback, failure) {
  return onValue(refs.public, s => callback(s.val()), e => failure?.(e));
}
export async function transact(change) {
  if (!db) throw new Error('Firebase non configurato');
  const outcome = await runTransaction(refs.public, state => {
    if (!state) return; // il database va inizializzato tramite lo script / import
    return change(state) || undefined;
  }, { applyLocally: false });
  return outcome.committed;
}
export async function requestSpin(turnId, uid, launch = {mode: 'auto'}) {
  return set(refs.spinRequest, { kind: 'spin', turnId, uid, ...launch });
}
export async function requestMystery(spinSeq, uid) {
  return set(refs.mysteryRequest, { kind: 'mystery', spinSeq, uid });
}

export function requestJolly(turnId,key,uid) { return set(refs.jollyRequest,{turnId,key,uid}); }
