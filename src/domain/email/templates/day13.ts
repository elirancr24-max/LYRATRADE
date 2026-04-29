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
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background-color: #21262d; color: #e6edf3; padding: 10px 14px; text-align: right; font-size: 13px; }
    td { padding: 10px 14px; border-bottom: 1px solid #21262d; color: #8b949e; font-size: 14px; }
    td.highlight { color: #58a6ff; font-weight: 600; }
    .benefits { list-style: none; padding: 0; margin: 16px 0; }
    .benefits li { color: #8b949e; font-size: 15px; padding: 6px 0; }
    .benefits li::before { content: "ג“ "; color: #3fb950; }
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

export function renderDay13(name?: string | null): { subject: string; html: string } {
  const greeting = name ? `׳©׳׳•׳ ${name}` : '׳©׳׳•׳'
  const subject = '׳©׳“׳¨׳’ ׳-Pro ׳•׳§׳‘׳ ׳₪׳™ 20 ׳™׳•׳×׳¨ נ€'
  const html = baseHtml(`
    <h1>${greeting},</h1>
    <p>׳׳×׳” ׳׳©׳×׳׳© ׳‘-LyraTrade ׳›׳‘׳¨ ׳©׳‘׳•׳¢׳™׳™׳. ׳”׳’׳™׳¢ ׳”׳–׳׳ ׳׳©׳—׳¨׳¨ ׳׳× ׳׳׳•׳ ׳”׳₪׳•׳˜׳ ׳¦׳™׳׳.</p>

    <table>
      <thead>
        <tr>
          <th>׳×׳•׳›׳ ׳™׳×</th>
          <th>׳”׳•׳“׳¢׳•׳× ׳‘׳™׳•׳</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Free</td>
          <td>50</td>
        </tr>
        <tr>
          <td class="highlight">Pro ג­</td>
          <td class="highlight">1,000</td>
        </tr>
        <tr>
          <td>Enterprise</td>
          <td>10,000</td>
        </tr>
      </tbody>
    </table>

    <p><strong style="color: #e6edf3;">׳׳” ׳׳§׳‘׳׳™׳ ׳‘-Pro:</strong></p>
    <ul class="benefits">
      <li>׳₪׳™ 20 ׳™׳•׳×׳¨ ׳”׳•׳“׳¢׳•׳× ׳‘׳™׳•׳ (1,000 ׳‘׳׳§׳•׳ 50)</li>
      <li>׳¢׳“׳™׳₪׳•׳× ׳‘׳×׳’׳•׳‘׳•׳× AI ׳‘׳©׳¢׳•׳× ׳¢׳•׳׳¡</li>
      <li>׳’׳™׳©׳” ׳׳₪׳™׳¦'׳¨׳™׳ ׳׳×׳§׳“׳׳™׳ ׳׳₪׳ ׳™ ׳›׳•׳׳</li>
      <li>׳×׳׳™׳›׳” ׳™׳©׳™׳¨׳” ׳‘׳¢׳“׳™׳₪׳•׳× ׳’׳‘׳•׳”׳”</li>
      <li>׳”׳™׳¡׳˜׳•׳¨׳™׳™׳× ׳©׳™׳—׳•׳× ׳׳׳ ׳”׳’׳‘׳׳”</li>
    </ul>

    <a href="https://app.lyratrade.com/billing" class="cta">׳©׳“׳¨׳’ ׳-Pro</a>
  `)
  return { subject, html }
}

