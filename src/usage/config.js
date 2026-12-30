/* הגדרות הסטטיסטיקה וההרשמה. ההוראות המלאות: בתחתית דף הניהול. */
export const CFG = {
  // מזהה הכניסה עם Google (מסתיים ב-apps.googleusercontent.com). ריק = אין הרשמה.
  GOOGLE_CLIENT_ID: '574171292884-ia9ccitp6bn4072lrtq477dr95iefr8f.apps.googleusercontent.com',
  // כתובת גיליון הסטטיסטיקה (Apps Script, מסתיימת ב-exec). ריק = אין גיליון.
  STATS_URL: 'https://script.google.com/macros/s/AKfycbwcvgm4rnUnE0p9Ixeo32D05BelyedN6ZVEeeke4KZHiqDIZSqJTdvf11NPmcoySHapcQ/exec',
  // 'optional' = האפליקציה פתוחה והרשמה מרצון. 'required' = חובה להיכנס עם Google.
  LOGIN: 'required',
};
