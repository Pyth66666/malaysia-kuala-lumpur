// Shared DOM helpers + stylesheet for all game UI (phone, HUD, prompts, results card). One cartoon style.
export const css = `
:root{--g-bg:#14202e;--g-card:#1f3147;--g-hi:#2d4a6b;--g-ink:#f4f1e8;--g-dim:#9db1c8;--g-acc:#ffc233;--g-ok:#4fd18b;--g-bad:#ff6b5e;--g-r:14px}
body.game #hud,body.game #mode,body.game #topBtns,body.game #teleport,body.game #joystick,body.game #jumpBtn,body.game .padBtn,body.game #crosshair,body.game #credit{display:none!important}
.g-ui{font-family:system-ui,'Segoe UI',Roboto,sans-serif;color:var(--g-ink);-webkit-user-select:none;user-select:none}
#gHud{position:fixed;inset:0;pointer-events:none;z-index:20}
#gHud>*{position:absolute;pointer-events:none}
.g-pill{background:rgba(20,32,46,.82);border:2px solid #0b121b;border-radius:999px;padding:6px 14px;font-weight:800;font-size:16px;box-shadow:0 3px 0 #0b121b}
#gMoney{top:12px;left:12px}#gObj{top:12px;left:50%;transform:translateX(-50%);max-width:56vw;text-align:center;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gCompass{top:52px;left:50%;transform:translateX(-50%);font-size:12px;letter-spacing:.2em;color:var(--g-dim)}
#gPhoneBtn{top:12px;right:12px;pointer-events:auto;cursor:pointer;font-size:20px;padding:4px 12px}
#gPrompt{bottom:22%;left:50%;transform:translateX(-50%);display:none;pointer-events:auto;cursor:pointer;background:var(--g-acc);color:#2b1f00;border-color:#6b4a00;font-size:18px}
#gToast{bottom:14%;left:50%;transform:translateX(-50%);display:none}
#gSpeed{bottom:22px;right:18px;font-size:30px;display:none}
#gMini{bottom:16px;left:16px;width:140px;height:140px;border-radius:50%;border:3px solid #0b121b;background:#0c1520;overflow:hidden;display:none;box-shadow:0 3px 0 #0b121b}
#gTouch{inset:auto 0 0 0;height:100%;display:none}
.g-btn{pointer-events:auto;position:absolute;border-radius:50%;background:rgba(20,32,46,.7);border:3px solid #0b121b;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;touch-action:none}
.g-btn.on{background:var(--g-acc);color:#2b1f00}
#gJoy{left:22px;bottom:22px;width:130px;height:130px}#gJoy i{width:54px;height:54px;border-radius:50%;background:var(--g-acc);border:3px solid #0b121b;position:absolute}
#gE{right:24px;bottom:150px;width:74px;height:74px}#gRun{right:116px;bottom:44px;width:60px;height:60px}
#gGas{right:22px;bottom:24px;width:84px;height:110px;border-radius:22px;background:rgba(79,209,139,.55)}#gBrk{right:118px;bottom:24px;width:84px;height:84px;border-radius:22px;background:rgba(255,107,94,.55)}
#gL{left:22px;bottom:30px;width:80px;height:80px}#gR{left:120px;bottom:30px;width:80px;height:80px}#gHB{left:70px;bottom:124px;width:70px;height:70px}
@media (max-width:520px){#gObj{max-width:42vw;font-size:12px;padding:8px 12px}#gMoney{font-size:14px;padding:6px 11px}#gToast{bottom:34%;width:max-content;max-width:78vw;text-align:center}}
.g-ov{position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;background:rgba(5,10,16,.55)}
#gFade{position:fixed;inset:0;z-index:90;background:#000;opacity:0;pointer-events:none;transition:opacity .45s}
#gPhone{width:min(380px,96vw);height:min(720px,94vh);background:#0b121b;border-radius:34px;border:5px solid #26303d;box-shadow:0 20px 60px #000a;display:flex;flex-direction:column;overflow:hidden}
#gPhone .bar{display:flex;justify-content:space-between;padding:10px 20px 4px;font-size:12px;color:var(--g-dim)}
#gPhone .screen{flex:1;overflow:auto;padding:10px 14px;background:var(--g-bg)}
#gPhone .tabs{display:flex;background:#0b121b}#gPhone .tabs button{flex:1;padding:12px 0;background:none;border:0;color:var(--g-dim);font-weight:800;font-size:13px;cursor:pointer}
#gPhone .tabs button.on{color:var(--g-acc);box-shadow:inset 0 3px 0 var(--g-acc)}
.g-card{background:var(--g-card);border-radius:var(--g-r);padding:12px;margin:0 0 10px;border:2px solid #0b121b}
.g-card h3{margin:0 0 4px;font-size:16px}.g-card small{color:var(--g-dim)}
.g-go{background:var(--g-acc);color:#2b1f00;border:3px solid #6b4a00;border-radius:12px;padding:8px 14px;font-weight:900;cursor:pointer;font-size:14px}
.g-go.sec{background:var(--g-hi);color:var(--g-ink);border-color:#0b121b}.g-go[disabled]{opacity:.4;cursor:default}
.g-row{display:flex;justify-content:space-between;align-items:center;gap:8px}
.g-bar{height:10px;border-radius:6px;background:#0b121b;overflow:hidden}.g-bar>i{display:block;height:100%;background:var(--g-ok)}
.g-stars{font-size:34px;letter-spacing:6px;color:var(--g-acc)}.g-stars .off{color:#45566b}
#gResult .g-card{width:min(420px,92vw);text-align:center;padding:20px}
#gMap canvas{width:100%;border-radius:var(--g-r);background:#0c1520;touch-action:none}
.g-job2d{position:fixed;inset:0;z-index:50;background:#1b2b3d}.g-job3d{position:fixed;inset:0;z-index:25;pointer-events:none}.g-job2d canvas{width:100%;height:100%;display:block;touch-action:none}
`;
export function injectCss(){ if (document.getElementById('gCss')) return; const s = document.createElement('style'); s.id = 'gCss'; s.textContent = css; document.head.append(s); }
export function el(tag, props = {}, ...kids){
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)){ if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
export const rm = n => 'RM ' + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
export const stars = n => { const w = el('div', { class: 'g-stars' }); for (let i = 1; i <= 3; i++) w.append(el('span', { class: i <= n ? '' : 'off' }, '★')); return w; };
