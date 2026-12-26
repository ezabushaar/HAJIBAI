/* HAJIB website chat. Add to a site with:
   <script src="https://hajib.ai/hajib-chat.js" data-key="YOUR_CHAT_KEY" async></script> */
(function () {
  var s = document.currentScript;
  var key = s && s.getAttribute("data-key");
  if (!key || document.getElementById("hajib-chat-btn")) return;
  var base = new URL(s.src).origin;
  var btn = document.createElement("button");
  btn.id = "hajib-chat-btn";
  btn.type = "button";
  btn.setAttribute("aria-label", "Chat with us");
  btn.textContent = "Chat";
  btn.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483000;border:0;border-radius:999px;padding:14px 20px;background:#111827;color:#fff;font:600 15px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.2);cursor:pointer";
  var frame = null;
  btn.addEventListener("click", function () {
    if (!frame) {
      frame = document.createElement("iframe");
      frame.src = base + "/chat/" + encodeURIComponent(key);
      frame.title = "Chat";
      frame.style.cssText = "position:fixed;right:20px;bottom:84px;z-index:2147483000;width:min(380px,calc(100vw - 40px));height:min(560px,calc(100vh - 120px));border:1px solid #e5e7eb;border-radius:16px;background:#fff;box-shadow:0 12px 40px rgba(0,0,0,.18)";
      document.body.appendChild(frame);
      btn.textContent = "Close";
    } else {
      var open = frame.style.display !== "none";
      frame.style.display = open ? "none" : "block";
      btn.textContent = open ? "Chat" : "Close";
    }
  });
  document.body.appendChild(btn);
})();
