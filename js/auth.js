import { auth, configured, NOT_READY, $, say, errorText, ensureProfile, el } from "./core.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged,
  sendPasswordResetEmail, signOut }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const message = $("#message");
const form = $("#loginForm") || $("#registerForm");
const button = form.querySelector("button[type=submit]");
let busy = false;

$("#showPassword").addEventListener("change", e => {
  $("#password").type = e.target.checked ? "text" : "password";
});

if (!configured) {
  say(message, NOT_READY);
  button.disabled = true;
} else {
  onAuthStateChanged(auth, user => {
    if (!user || busy) return;
    const out = el("button", { type: "button", className: "text-button", textContent: "Logout" });
    out.onclick = () => signOut(auth).then(() => location.reload());
    say(message, "");
    message.append("Umeshaingia kama " + user.email + ". ",
      el("a", { href: "dashboard.html", textContent: "Fungua akaunti yako" }), " au ", out);
  });
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!configured) return say(message, NOT_READY);
  busy = true;
  button.disabled = true;
  say(message, "Subiri...", true);
  const email = $("#email").value.trim();
  const password = $("#password").value;
  try {
    if (form.id === "loginForm") {
      const { user } = await signInWithEmailAndPassword(auth, email, password);
      await ensureProfile(user);
    } else {
      if (password !== $("#password2").value) throw new Error("Password hazifanani.");
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await ensureProfile(user, {
        fullName: $("#fullName").value.trim(),
        phone: $("#phone").value.trim(),
        bio: $("#bio").value.trim()
      });
    }
    location.href = "dashboard.html";
  } catch (err) {
    say(message, errorText(err));
    busy = false;
    button.disabled = false;
  }
});

$("#forgot")?.addEventListener("click", async () => {
  if (!configured) return say(message, NOT_READY);
  const email = $("#email").value.trim();
  if (!email) return say(message, "Andika email yako kwanza, kisha bonyeza tena.");
  try {
    await sendPasswordResetEmail(auth, email);
    say(message, "Kama email imesajiliwa, utapokea link ya kubadili password. Angalia pia Spam.", true);
  } catch (err) { say(message, errorText(err)); }
});
