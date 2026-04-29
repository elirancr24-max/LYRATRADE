function baseHtml(content: string): string {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    body { margin: 0; padding: 0; background-color: #0d1117; color: #e6edf3; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; direction: rtl; }
    .container { max-width: 600px; margin: 0 auto; padding: 40px 24px; }
    .card { background-color: #161b22; border: 1px solid #30363d; border-radius: 12px; padding: 32px; }
    h1 { color: #e6edf3; font-size: 24px; margin: 0 0 16px; }
    p { color: #8b949e; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
    .cta { display: inline-block; background-color: #58a6ff; color: #0d1117; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 15px; margin-top: 8px; }
    .steps { list-style: none; padding: 0; margin: 16px 0; }
    .steps li { color: #8b949e; font-size: 15px; padding: 8px 0; border-bottom: 1px solid #21262d; }
    .steps li:last-child { border-bottom: none; }
    .footer { text-align: center; margin-top: 32px; color: #484f58; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">${content}</div>
    <div class="footer">LyraTrade &copy; 2026 &mdash; <a href="https://app.lyratrade.com" style="color: #58a6ff; text-decoration: none;">app.lyratrade.com</a></div>
  </div>
</body>
</html>`
}

export function renderDay1(name?: string | null): { subject: string; html: string } {
  const greeting = name ? `׳©׳׳•׳ ${name}` : '׳©׳׳•׳'
  const subject = '׳‘׳¨׳•׳ ׳”׳‘׳ ׳-LyraTrade נ¯'
  const html = baseHtml(`
    <h1>${greeting} נ‘‹</h1>
    <p>׳‘׳¨׳•׳ ׳”׳‘׳ ׳-LyraTrade ג€” ׳¡׳•׳›׳ ׳”׳׳¡׳—׳¨ ׳”׳׳•׳˜׳•׳׳˜׳™ ׳©׳׳ ׳׳‘׳•׳¡׳¡ AI.</p>
    <p style="font-size: 17px; color: #e6edf3; font-weight: 600;">׳—׳©׳‘׳•׳ ׳ ׳׳•׳›׳ ׳׳©׳™׳׳•׳©.</p>
    <p>׳›׳“׳™ ׳׳”׳×׳—׳™׳, ׳”׳ ׳” 3 ׳¦׳¢׳“׳™׳ ׳¨׳׳©׳•׳ ׳™׳:</p>
    <ol class="steps">
      <li>נ’¬ <strong>׳₪׳×׳— ׳©׳™׳—׳” ׳¢׳ Lyra</strong> ג€” <a href="https://app.lyratrade.com/chat" style="color: #58a6ff; text-decoration: none;">/chat</a></li>
      <li>נ”— <strong>׳—׳‘׳¨ ׳—׳©׳‘׳•׳ ׳‘׳¨׳•׳§׳¨</strong> ג€” <a href="https://app.lyratrade.com/connectors" style="color: #58a6ff; text-decoration: none;">/connectors</a></li>
      <li>ג±ן¸ <strong>׳”׳₪׳¢׳ ׳׳•׳— ׳”׳–׳׳ ׳™׳ ׳”׳׳•׳˜׳•׳׳˜׳™</strong> ג€” <a href="https://app.lyratrade.com/automation" style="color: #58a6ff; text-decoration: none;">/automation</a></li>
    </ol>
    <a href="https://app.lyratrade.com" class="cta">׳”׳×׳—׳ ׳¢׳›׳©׳™׳•</a>
  `)
  return { subject, html }
}

