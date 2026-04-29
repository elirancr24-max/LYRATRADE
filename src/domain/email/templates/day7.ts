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
    .feature-block { background-color: #0d1117; border: 1px solid #21262d; border-radius: 8px; padding: 20px; margin: 16px 0; }
    .feature-block h2 { color: #58a6ff; font-size: 16px; margin: 0 0 8px; }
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

export function renderDay7(name?: string | null): { subject: string; html: string } {
  const greeting = name ? `׳©׳׳•׳ ${name}` : '׳©׳׳•׳'
  const subject = '׳’׳׳” ׳׳× ׳׳¢׳¨׳›׳× ׳”׳׳•׳˜׳•׳׳¦׳™׳” ׳©׳׳ נ₪–'
  const html = baseHtml(`
    <h1>${greeting},</h1>
    <p>׳©׳‘׳•׳¢ ׳¨׳׳©׳•׳ ׳׳׳—׳•׳¨׳™׳! ׳”׳’׳™׳¢ ׳”׳–׳׳ ׳׳”׳₪׳¢׳™׳ ׳׳× ׳›׳•׳—׳•׳× ׳”׳׳•׳˜׳•׳׳¦׳™׳” ׳”׳׳׳™׳×׳™׳™׳ ׳©׳ LyraTrade.</p>

    <div class="feature-block">
      <h2>ג° ׳׳×׳–׳׳ Cron</h2>
      <p>׳”׳’׳“׳¨ ׳׳©׳™׳׳•׳× ׳׳•׳˜׳•׳׳˜׳™׳•׳× ׳©׳¨׳¦׳•׳× ׳‘׳–׳׳ ׳™׳ ׳§׳‘׳•׳¢׳™׳ ג€” ׳ ׳™׳×׳•׳— ׳©׳•׳§ ׳‘׳›׳ ׳‘׳•׳§׳¨, ׳“׳•׳— ׳™׳•׳׳™ ׳‘׳¡׳•׳£ ׳”׳™׳•׳, ׳׳• ׳›׳ ׳׳•׳’׳™׳§׳” ׳©׳×׳¨׳¦׳” ׳׳₪׳™ ׳׳•׳— ׳–׳׳ ׳™׳ ׳’׳׳™׳©.</p>
    </div>

    <div class="feature-block">
      <h2>נ’“ Heartbeat</h2>
      <p>Lyra ׳©׳•׳׳—׳× ׳׳ ׳¢׳“׳›׳•׳ ׳™׳ ׳™׳–׳•׳׳™׳ ׳‘׳›׳ ׳₪׳¨׳§ ׳–׳׳ ׳©׳×׳‘׳—׳¨. ׳׳׳ ׳©׳׳׳”, ׳׳׳ ׳˜׳¨׳™׳’׳¨ ג€” ׳”׳™׳ ׳¡׳•׳¨׳§׳×, ׳׳ ׳×׳—׳×, ׳•׳׳“׳•׳•׳—׳× ׳׳•׳˜׳•׳׳˜׳™׳×.</p>
    </div>

    <p>׳›׳ ׳׳׳” ׳׳•׳’׳“׳¨׳™׳ ׳‘׳׳׳©׳§ ׳₪׳©׳•׳˜ ׳׳—׳“, ׳׳׳ ׳§׳•׳“.</p>
    <a href="https://app.lyratrade.com/automation" class="cta">׳₪׳×׳— ׳׳× ׳׳¨׳›׳– ׳”׳׳•׳˜׳•׳׳¦׳™׳”</a>
  `)
  return { subject, html }
}

