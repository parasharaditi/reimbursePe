const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

class NotificationService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async send({ to, subject, html }) {
    if (!process.env.SMTP_USER) {
      logger.debug(`[Notification SKIP — no SMTP config] To: ${to} | ${subject}`);
      return;
    }
    try {
      await this.transporter.sendMail({
        from: `"ReimbursePe" <${process.env.SMTP_USER}>`,
        to,
        subject,
        html,
      });
      logger.info(`Email sent to ${to}: ${subject}`);
    } catch (err) {
      logger.error(`Email send failed to ${to}: ${err.message}`);
    }
  }

  async notifyStatusChange({ employee, claim, newStatus, reason }) {
    const statusLabel = {
      SUBMITTED: 'submitted',
      MANAGER_APPROVED: 'approved by your manager',
      MANAGER_REJECTED: 'rejected by your manager',
      FINANCE_APPROVED: 'approved by finance (settled)',
      FINANCE_REJECTED: 'rejected by finance',
      WITHDRAWN: 'withdrawn',
    }[newStatus] || newStatus;

    const reasonHtml = reason
      ? `<p><strong>Reason:</strong> ${reason}</p>`
      : '';

    await this.send({
      to: employee.email,
      subject: `[ReimbursePe] Your ${claim.type} claim has been ${statusLabel}`,
      html: `
        <p>Hi ${employee.name},</p>
        <p>Your <strong>${claim.type}</strong> reimbursement claim (₹${claim.amountClaimed.toLocaleString('en-IN')}) has been <strong>${statusLabel}</strong>.</p>
        ${reasonHtml}
        <p>Log in to <a href="${process.env.CLIENT_URL}">ReimbursePe</a> to view details.</p>
      `,
    });
  }
}

module.exports = new NotificationService();
