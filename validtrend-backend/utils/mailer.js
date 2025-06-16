const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  sendmail: true,
  newline: "unix",
  path: "/usr/sbin/sendmail",
});

exports.sendTrendEmail = async (trend) => {
  const html = `
    <h2>New Trend Submitted</h2>
    <ul>
      <li><strong>Type:</strong> ${trend.type}</li>
      <li><strong>Title:</strong> ${trend.title}</li>
      <li><strong>URL:</strong> ${trend.url || "n/a"}</li>
      <li><strong>Tags:</strong> ${trend.tags?.join(", ") || "n/a"}</li>
      <li><strong>Submitted By:</strong> ${trend.submitted_by}</li>
    </ul>
  `;

  return transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: process.env.MAIL_TO,
    subject: "ValidTrend – New Trend Submitted",
    html,
  });
};
