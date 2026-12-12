const nodemailer = require('nodemailer');
const QRCode = require('qrcode');
const env = require('../config/env');

let transporter = null;

function getTransporter() {
  if (!env.smtpUser || !env.smtpPass) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return transporter;
}

/**
 * Sends a booking confirmation email with event details and per-ticket QR codes.
 */
async function sendBookingConfirmationEmail(booking) {
  if (process.env.NODE_ENV === 'test') return;
  const mailer = getTransporter();
  if (!mailer || !booking?.user?.email) {
    return;
  }

  const qrAttachments = [];
  const passBlocks = [];

  for (let i = 0; i < booking.tickets; i += 1) {
    const passNumber = i + 1;
    const passId = `${booking.id}-P${passNumber}`;
    const seatNumber = booking.selectedSeats?.[i] || null;
    const payload = JSON.stringify({
      passId,
      ticketNumber: passNumber,
      seatNumber,
      bookingId: booking.id,
      status: booking.status,
      attendeeName: booking.user.name,
      attendeeEmail: booking.user.email,
      eventCode: booking.event.eventCode,
      eventName: booking.event.name,
      venue: booking.event.venue,
      dateTime: booking.event.dateTime,
      totalPriceINR: booking.totalPrice,
    });

    const dataUrl = await QRCode.toDataURL(payload, { width: 180, margin: 1 });
    const base64 = dataUrl.split(',')[1];
    const cid = `qr-${passNumber}@ticketbox`;

    qrAttachments.push({
      filename: `ticket-pass-${passNumber}.png`,
      content: base64,
      encoding: 'base64',
      cid,
    });

    passBlocks.push(`
      <div style="display:inline-block;margin:8px;padding:12px;border:1px solid #e4e4e7;border-radius:12px;text-align:center;background:#fafafa;">
        <p style="margin:0 0 6px;font-weight:700;font-size:13px;color:#4f46e5;">Pass ${passNumber} of ${booking.tickets}${seatNumber ? ` (${seatNumber})` : ''}</p>
        <img src="cid:${cid}" alt="QR Pass ${passNumber}" width="150" height="150" />
        <p style="margin:6px 0 0;font-size:11px;color:#71717a;">#${passId.slice(-6).toUpperCase()}</p>
      </div>
    `);
  }

  const seatsText =
    booking.selectedSeats?.length > 0 ? booking.selectedSeats.join(', ') : `${booking.tickets} General`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#ffffff;color:#18181b;border:1px solid #e4e4e7;border-radius:16px;">
      <h1 style="margin:0 0 8px;font-size:22px;color:#18181b;">🎉 Booking Confirmed!</h1>
      <p style="margin:0 0 18px;color:#52525b;font-size:14px;">Hi ${booking.user.name}, your tickets for <strong>${booking.event.name}</strong> are confirmed.</p>
      <div style="background:#f4f4f5;padding:16px;border-radius:12px;font-size:14px;line-height:1.6;">
        <p style="margin:0;"><strong>🎟️ Event:</strong> ${booking.event.name} (${booking.event.eventCode})</p>
        <p style="margin:0;"><strong>📍 Venue:</strong> ${booking.event.venue}</p>
        <p style="margin:0;"><strong>📅 Date & Time:</strong> ${new Date(booking.event.dateTime).toLocaleString()}</p>
        <p style="margin:0;"><strong>💺 Seats:</strong> ${seatsText}</p>
        <p style="margin:0;"><strong>💳 Total Paid:</strong> ₹${booking.totalPrice.toFixed(2)}</p>
        <p style="margin:0;"><strong>🆔 Booking ID:</strong> ${booking.id}</p>
      </div>
      <h2 style="margin:20px 0 8px;font-size:16px;">Your Entry QR Passes</h2>
      <p style="margin:0 0 12px;font-size:13px;color:#52525b;">Present these QR codes at the venue entrance:</p>
      <div>${passBlocks.join('')}</div>
    </div>
  `;

  await mailer.sendMail({
    from: env.emailFrom,
    to: booking.user.email,
    subject: `🎟️ Booking Confirmed: ${booking.event.name} (${booking.tickets} Ticket${booking.tickets > 1 ? 's' : ''})`,
    html,
    attachments: qrAttachments,
  });
}

/**
 * Sends a 6-digit OTP verification email for account registration or password reset.
 */
async function sendOtpEmail(email, otp, purpose, name = '') {
  if (process.env.NODE_ENV === 'test') return;
  const mailer = getTransporter();
  if (!mailer) {
    throw new Error('Email service is not configured on the server.');
  }

  const isReset = purpose === 'RESET_PASSWORD';
  const subject = isReset
    ? '🔐 TicketBox Password Reset OTP'
    : '✉️ Verify Your TicketBox Account (OTP)';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#ffffff;color:#18181b;border:1px solid #e4e4e7;border-radius:16px;">
      <h2 style="margin:0 0 8px;font-size:20px;">${isReset ? '🔐 Reset Your Password' : '✉️ Verify Your Email'}</h2>
      <p style="margin:0 0 16px;color:#52525b;font-size:14px;">
        ${name ? `Hi ${name}, ` : ''}Use the 6-digit OTP below to ${isReset ? 'reset your TicketBox password' : 'complete your TicketBox registration'}. It expires in 10 minutes.
      </p>
      <div style="background:#f4f4f5;padding:18px;border-radius:12px;text-align:center;letter-spacing:8px;font-size:28px;font-weight:800;color:#4f46e5;">
        ${otp}
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#71717a;">If you did not request this, you can safely ignore this email.</p>
    </div>
  `;

  await mailer.sendMail({
    from: env.emailFrom,
    to: email,
    subject,
    html,
  });
}

module.exports = { sendBookingConfirmationEmail, sendOtpEmail };
