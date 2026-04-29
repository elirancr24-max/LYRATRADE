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
    <div class="footer">OpenAlice &copy; 2026 &mdash; <a href="https://app.openalice.com" style="color: #58a6ff; text-decoration: none;">app.openalice.com</a></div>
  </div>
</body>
</html>`
}

export function renderDay7(name?: string | null): { subject: string; html: string } {
  const greeting = name ? `שלום ${name}` : 'שלום'
  const subject = 'גלה את מערכת האוטומציה שלך 🤖'
  const html = baseHtml(`
    <h1>${greeting},</h1>
    <p>שבוע ראשון מאחוריך! הגיע הזמן להפעיל את כוחות האוטומציה האמיתיים של OpenAlice.</p>

    <div class="feature-block">
      <h2>⏰ מתזמן Cron</h2>
      <p>הגדר משימות אוטומטיות שרצות בזמנים קבועים — ניתוח שוק בכל בוקר, דוח יומי בסוף היום, או כל לוגיקה שתרצה לפי לוח זמנים גמיש.</p>
    </div>

    <div class="feature-block">
      <h2>💓 Heartbeat</h2>
      <p>Alice שולחת לך עדכונים יזומים בכל פרק זמן שתבחר. ללא שאלה, ללא טריגר — היא סורקת, מנתחת, ומדווחת אוטומטית.</p>
    </div>

    <p>כל אלה מוגדרים בממשק פשוט אחד, ללא קוד.</p>
    <a href="https://app.openalice.com/automation" class="cta">פתח את מרכז האוטומציה</a>
  `)
  return { subject, html }
}
