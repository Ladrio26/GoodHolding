export default {
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET || 'DEV_SECRET',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || null,
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || null,
  vapidEmail: process.env.VAPID_EMAIL || 'mailto:admin@example.com',
};
