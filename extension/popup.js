const $=i=>document.getElementById(i);
chrome.storage.local.get("cfg",({cfg})=>{ if(cfg){ $("name").value=cfg.name; $("ok").checked=cfg.consent; } });
$("save").onclick=async()=>{
  const name=$("name").value.trim(), srv=DEFAULT_SERVER;
  if(!$("ok").checked) return $("msg").textContent="Bạn cần tích đồng ý.";
  if(!name) return $("msg").textContent="Nhập họ tên.";
  await chrome.storage.local.set({cfg:{name,srv,consent:true},joined:{}}); chrome.runtime.sendMessage({type:"start"});
  $("msg").style.color="#1a7"; $("msg").textContent="Đã lưu. Vào Meet là tự tham gia lớp.";
};
$("off").onclick=async()=>{ await chrome.storage.local.remove(["cfg","joined"]); chrome.action.setBadgeText({text:""}); $("ok").checked=false; $("msg").style.color="#c00"; $("msg").textContent="Đã tắt giám sát."; };
