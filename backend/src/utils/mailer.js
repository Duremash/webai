const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
});

// nodemailer/underlying socket errors can sometimes surface as an 'error'
// event on the transporter itself rather than rejecting the sendMail promise.
// Without a listener, that would crash the whole Node process.
transporter.on('error', (err) => {
  console.error('SMTP transporter error:', err.message);
});

async function sendVerificationEmail(toEmail, code) {
  const html = `
  <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #F7FAFB; border-radius: 16px;">
    <h1 style="color: #0EA5C9; font-size: 22px; margin-bottom: 8px;">WebAi</h1>
    <p style="color: #101828; font-size: 16px;">Добро пожаловать! Чтобы подтвердить вашу электронную почту, введите этот код на сайте:</p>
    <div style="font-size: 32px; letter-spacing: 6px; font-weight: 700; color: #101828; background: #ffffff; border: 1px solid #E4E9EF; border-radius: 12px; padding: 16px; text-align: center; margin: 20px 0;">${code}</div>
    <p style="color: #667085; font-size: 13px;">Код действителен 15 минут. Если вы не регистрировались на WebAi — просто проигнорируйте это письмо.</p>
  </div>`;

  const sendPromise = transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: toEmail,
    subject: 'Подтверждение почты — WebAi',
    html,
  });

  // Belt-and-suspenders timeout in case the transport hangs instead of rejecting.
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('SMTP timeout')), 20_000)
  );

  await Promise.race([sendPromise, timeoutPromise]);
}

module.exports = { sendVerificationEmail, transporter };
