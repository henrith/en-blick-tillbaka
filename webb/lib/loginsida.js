// Det enda en utloggad besökare ser. Inga namn här, eftersom vem som helst kan öppna den.
export const loginsida = (besked = "") => `<!DOCTYPE html>
<html lang="sv"><head><meta charset="utf-8"><title>En blick långt tillbaka</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Italianno&family=Source+Sans+3:wght@300;400;600&display=swap">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#231f20;color:#f4eee4;font:300 18px/1.6 "Source Sans 3",system-ui,sans-serif;padding:24px}
main{width:100%;max-width:360px}h1{font:400 clamp(56px,16vw,72px)/.9 Italianno,cursive;color:#f6d55c;margin:0 0 28px}
label{display:block;font-weight:400;margin-bottom:8px}input,button{width:100%;min-height:50px;font:inherit;font-weight:400;border-radius:2px}
input{background:#fffdf6;color:#231f20;border:1px solid #fffdf6;padding:0 14px}button{margin-top:14px;background:#f6d55c;color:#231f20;border:0;font-weight:600;cursor:pointer}
:focus-visible{outline:3px solid #9db2f5;outline-offset:3px}p{margin:16px 0 0}.fel{color:#f08fa9;font-weight:400}
</style></head><body><main><h1>En blick<br>långt tillbaka</h1>
<form method="post" action="/logga-in"><label for="l">Familjens lösenord</label><input id="l" name="losenord" type="password" autocomplete="current-password" autocapitalize="none" required autofocus><button>Öppna</button></form>
${besked ? `<p class="fel" role="alert">${besked}</p>` : ""}</main></body></html>`;
