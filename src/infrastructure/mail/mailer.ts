import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const smtpHost = process.env.SMTP_HOST || 'localhost';
const smtpPort = parseInt(process.env.SMTP_PORT || '1025', 10);
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASS;
const smtpFrom = process.env.SMTP_FROM || 'noreply@taskflow.local';

const authConfig = smtpUser && smtpPass ? { user: smtpUser, pass: smtpPass } : undefined;

export const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: smtpPort === 465,
  auth: authConfig,
  tls: {
    rejectUnauthorized: false, // Prevents certificate verification errors for local testing
  },
});

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail({ to, subject, text, html }: SendMailOptions) {
  const mailOptions = {
    from: smtpFrom,
    to,
    subject,
    text,
    html,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`✉️  [SMTP Mail Sent] Message ID: ${info.messageId} | To: ${to}`);
    return info;
  } catch (error) {
    console.error(`❌ [SMTP Mail Error] Failed to send email to ${to}:`, error);
    throw error;
  }
}
