import "server-only";
import nodemailer from "nodemailer";

/**
 * Mail transport.
 *
 * With SMTP_HOST configured we send for real. Without it we fall back to a
 * JSON transport that renders the message to the server log instead of
 * delivering it - so employee creation works on every machine in the sprint
 * without anyone having to own SMTP credentials, and the credentials are still
 * recoverable from the terminal during a demo.
 */
function buildTransport() {
  const host = process.env.SMTP_HOST;

  if (!host) {
    return {
      transport: nodemailer.createTransport({ jsonTransport: true }),
      live: false as const,
    };
  }

  return {
    transport: nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    }),
    live: true as const,
  };
}

export type MailResult = { delivered: boolean; reason?: string };

export async function sendMail(opts: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<MailResult> {
  const { transport, live } = buildTransport();
  const from = process.env.SMTP_FROM ?? "Dayflow HR <no-reply@dayflow.local>";

  try {
    const info = await transport.sendMail({ from, ...opts });

    if (!live) {
      // Nothing left the machine - surface it so it is not mistaken for a send.
      console.info(
        `[mail] SMTP_HOST is not set, so this message was NOT delivered to ${opts.to}. Rendered message:\n${
          (info as { message?: string }).message ?? JSON.stringify(info)
        }`
      );
      return { delivered: false, reason: "SMTP is not configured on this server." };
    }

    return { delivered: true };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unknown mail error";
    console.error(`[mail] Failed to send to ${opts.to}: ${reason}`);
    return { delivered: false, reason };
  }
}

export function credentialsEmail(opts: {
  firstName: string;
  companyName: string;
  loginId: string;
  tempPassword: string;
  appUrl: string;
}) {
  const { firstName, companyName, loginId, tempPassword, appUrl } = opts;

  const text = [
    `Hi ${firstName},`,
    ``,
    `An account has been created for you on Dayflow for ${companyName}.`,
    ``,
    `Login ID:       ${loginId}`,
    `Temp password:  ${tempPassword}`,
    ``,
    `Sign in at ${appUrl}/login. You will be asked to choose a new password`,
    `the first time you sign in.`,
    ``,
    `If you were not expecting this email, please contact your HR team.`,
  ].join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0f1e3d;line-height:1.6">
      <p>Hi ${firstName},</p>
      <p>An account has been created for you on <strong>Dayflow</strong> for ${companyName}.</p>
      <table style="border-collapse:collapse;margin:16px 0">
        <tr>
          <td style="padding:6px 16px 6px 0;color:#5b6883">Login ID</td>
          <td style="padding:6px 0"><code style="font-size:15px"><strong>${loginId}</strong></code></td>
        </tr>
        <tr>
          <td style="padding:6px 16px 6px 0;color:#5b6883">Temp password</td>
          <td style="padding:6px 0"><code style="font-size:15px"><strong>${tempPassword}</strong></code></td>
        </tr>
      </table>
      <p>
        <a href="${appUrl}/login" style="background:#16305c;color:#fdf8ef;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">
          Sign in to Dayflow
        </a>
      </p>
      <p style="color:#5b6883;font-size:14px">
        You will be asked to choose a new password the first time you sign in.
        If you were not expecting this email, please contact your HR team.
      </p>
    </div>
  `;

  return {
    subject: `Your Dayflow login for ${companyName}`,
    text,
    html,
  };
}
