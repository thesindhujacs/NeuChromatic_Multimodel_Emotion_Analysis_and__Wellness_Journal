export function notify(message, type = "error") {
  if (typeof document === "undefined" || !message) return;
  let host = document.getElementById("nc-toasts");
  if (!host) {
    host = document.createElement("div");
    host.id = "nc-toasts";
    host.style.cssText = "position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;";
    document.body.appendChild(host);
  }
  const el = document.createElement("div");
  el.style.cssText = "pointer-events:auto;max-width:min(92vw,460px);padding:12px 18px;border-radius:14px;font:14px/1.5 Inter,sans-serif;color:white;background:#1C1C2E;box-shadow:0 8px 30px rgba(0,0,0,.25);animation:ncToast .25s ease;border-left:4px solid " + (type === "error" ? "#F59E0B" : "#10B981");
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .3s";
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 300);
  }, 5500);
}