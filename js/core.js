import { firebaseConfig } from "./firebase.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, writeBatch, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const configured = !Object.values(firebaseConfig).some(v => String(v).startsWith("WEKA_"));
const app = configured ? initializeApp(firebaseConfig) : null;
export const auth = configured ? getAuth(app) : null;
export const db = configured ? getFirestore(app) : null;
export const NOT_READY = "Website bado haijaunganishwa na Firebase. Admin aweke config kwenye js/firebase.js.";

export const $ = (s) => document.querySelector(s);

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

export function say(node, text, ok = false) {
  node.textContent = text;
  node.classList.toggle("ok", ok);
}

export function errorText(err) {
  const map = {
    "auth/invalid-credential": "Email au password si sahihi.",
    "auth/user-not-found": "Email au password si sahihi.",
    "auth/wrong-password": "Email au password si sahihi.",
    "auth/invalid-email": "Andika email sahihi.",
    "auth/email-already-in-use": "Email hii imeshasajiliwa. Tumia Login.",
    "auth/weak-password": "Password iwe na angalau herufi 6.",
    "auth/too-many-requests": "Umejaribu mara nyingi. Subiri kidogo kisha jaribu tena.",
    "auth/network-request-failed": "Hakuna mtandao. Angalia internet yako.",
    "auth/operation-not-allowed": "Admin hajawasha Email/Password kwenye Firebase.",
    "permission-denied": "Huna ruhusa. Admin ahakikishe firestore.rules imechapishwa (Publish)."
  };
  return map[err?.code] || "Imeshindikana: " + (err?.message || err);
}

// Profile ya umma iko "users"; email na simu ziko "private" (hazionekani hadharani).
export async function ensureProfile(user, extra = {}) {
  const ref = doc(db, "users", user.uid);
  if ((await getDoc(ref)).exists()) return;
  const batch = writeBatch(db);
  batch.set(ref, {
    uid: user.uid,
    fullName: extra.fullName || user.email.split("@")[0],
    bio: extra.bio || "",
    approved: false,
    role: "member",
    createdAt: serverTimestamp()
  });
  batch.set(doc(db, "private", user.uid), { email: user.email, phone: extra.phone || "" });
  await batch.commit();
}

export async function isAdmin(uid) {
  try { return (await getDoc(doc(db, "admins", uid))).exists(); }
  catch { return false; }
}

// Inapunguza picha na kuirudisha kama maandishi, ili ikae Firestore (haihitaji Storage).
export async function compressImage(file, max = 1100) {
  if (!file || !file.type.startsWith("image/")) throw new Error("Chagua faili la picha.");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error("Picha haisomeki. Tumia JPG, PNG au WebP."); });
    for (let size = max, q = 0.82; size >= 300; size = Math.round(size * 0.8), q = Math.max(0.6, q - 0.05)) {
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      const c = el("canvas", { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL("image/jpeg", q);
      if (data.length < 450000) return data;
    }
    throw new Error("Picha ni kubwa mno. Chagua nyingine.");
  } finally { URL.revokeObjectURL(url); }
}

export const todayTZ = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dar_es_Salaam" }).format(new Date());

export function share(text) {
  const url = location.href.split("#")[0];
  return el("a", { className: "btn outline small", textContent: "Share WhatsApp", target: "_blank", rel: "noopener",
    href: "https://wa.me/?text=" + encodeURIComponent(text + " " + url) });
}

// Link za https tu (zinazuia link hatari).
export const safeLink = s => /^https:\/\/[^\s"'<>]+$/i.test(s);
