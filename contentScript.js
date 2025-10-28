// contentScript.js
(function() {
  // Lắng nghe tin nhắn từ background để hiển thị tooltip
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type === "CRYPTO_PEEK_SHOW") {
      const text = msg.text || msg.error || "Không có dữ liệu.";
      const isError = !!msg.error;
      console.log('Crypto Peek: Received message:', { text, isError, msg });
      showTooltipNearSelection(text, isError);
    }
  });

  // Tạo tooltip tại vị trí selection hiện tại
  function showTooltipNearSelection(text, isError=false) {
    console.log('Crypto Peek: Showing tooltip:', { text, isError });
    
    const sel = window.getSelection();
    let rect = null;
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0).cloneRange();
      if (range.getBoundingClientRect) {
        rect = range.getBoundingClientRect();
      }
    }
    
    // Fallback position nếu không có selection
    const x = (rect ? rect.left : 20) + window.scrollX;
    const y = (rect ? rect.bottom : 20) + window.scrollY;

    const host = document.createElement("div");
    host.setAttribute("data-crypto-peek", "1");
    host.style.position = "absolute";
    host.style.left = `${Math.max(8, x)}px`;
    host.style.top = `${Math.max(8, y + 6)}px`;
    host.style.zIndex = 2147483647;

    // Shadow DOM để tránh xung đột CSS
    const shadow = host.attachShadow({ mode: "open" });
    const wrapper = document.createElement("div");
    wrapper.className = "cpp-tooltip " + (isError ? "cpp-error" : "");
    
    // Thêm icon và styling cho error message
    if (isError) {
      const icon = document.createElement("span");
      icon.textContent = "⚠️ ";
      icon.style.marginRight = "6px";
      icon.style.fontSize = "14px";
      wrapper.appendChild(icon);
      
      // Thêm border highlight cho error
      wrapper.style.border = "2px solid #fbbf24";
      wrapper.style.boxShadow = "0 0 0 1px #f59e0b";
    }
    
    const textNode = document.createElement("span");
    textNode.textContent = text;
    wrapper.appendChild(textNode);

    const closeBtn = document.createElement("button");
    closeBtn.className = "cpp-close";
    closeBtn.textContent = "×";
    closeBtn.title = "Đóng";
    closeBtn.addEventListener("click", () => host.remove());

    const style = document.createElement("style");
    style.textContent = `
      .cpp-tooltip {
        font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
        font-size: 13px;
        background: #111;
        color: #fff;
        padding: 10px 35px 10px 12px;
        border-radius: 12px;
        box-shadow: 0 8px 30px rgba(0,0,0,.25);
        max-width: 320px;
        line-height: 1.35;
        position: relative;
      }
      .cpp-tooltip.cpp-error { 
        background: #dc2626; 
        border: 2px solid #b91c1c;
        box-shadow: 0 8px 30px rgba(220, 38, 38, 0.4);
        animation: cpp-error-pulse 0.5s ease-in-out;
      }
      @keyframes cpp-error-pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.05); }
        100% { transform: scale(1); }
      }
      .cpp-close {
        position: absolute;
        top: 6px;
        right: 8px;
        width: 20px;
        height: 20px;
        border: none;
        background: transparent;
        color: rgba(255,255,255,.7);
        font-size: 16px;
        cursor: pointer;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .cpp-tooltip::after {
        content: "";
        position: absolute;
        top: -6px;
        left: 16px;
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-bottom: 6px solid #111;
      }
      .cpp-error::after { 
        border-bottom-color: #b91c1c; 
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-bottom: 6px solid #b91c1c;
      }
    `;

    wrapper.appendChild(closeBtn);
    shadow.appendChild(style);
    shadow.appendChild(wrapper);
    document.documentElement.appendChild(host);

    // Tự động đóng sau 6 giây (8 giây cho error để user có thời gian đọc)
    setTimeout(() => { host.remove(); }, isError ? 8000 : 6000);
  }
})();
