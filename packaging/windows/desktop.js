// Keep the loopback server alive while the installed studio has an open tab.
setInterval(() => fetch("/_forma", {cache:"no-store"}).catch(()=>{}), 25000);
const box=document.createElement("div");
box.setAttribute("role","status");
box.style.cssText="position:fixed;bottom:18px;left:18px;z-index:9999;padding:13px 16px;border-radius:11px;border:1px solid #695d4e;background:#1e1e23;color:#fff6e5;max-width:min(365px,85vw);font:500 13px/1.55 system-ui;box-shadow:0 4px 28px #0005";
box.textContent="Checking for FORMA updates…";
document.body.append(box);
async function check(){
  let result;
  try{
    const response=await fetch("/_forma/check",{headers:{"X-Forma-Launch":"1"},cache:"no-store"});
    result=await response.json();
  }catch{}
  if (result?.status==="newer"){
    box.textContent="New changes are available on GitHub. ";
    const link=document.createElement("a");
    link.href="https://github.com/madema-art/ccreator/releases/latest";
    link.textContent="Check Windows releases";
    link.style.color="#e7c593";link.target="_blank";link.rel="noopener noreferrer";
    const close=document.createElement("button");
    close.textContent="Dismiss";close.onclick=()=>box.remove();
    box.append(link,close);
  }else{
    box.textContent=result?.status==="current"?"FORMA is up to date.":"Couldn’t check for updates. Opening your installed version.";
    setTimeout(()=>box.remove(),3300);
  }
}
check();
