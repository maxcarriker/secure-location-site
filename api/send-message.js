import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Parse form data from x-www-form-urlencoded
  const body = await parseFormData(req);
  const { name = '', email = '', message = '', website = '' } = body;

  // Hidden field that people never see; bots tend to fill it in
  if (website) return res.status(200).json({ success: true });

  if (!message.trim() || message.length > 5000 || name.length > 100 || email.length > 200) {
    return res.status(400).json({ error: 'Invalid message' });
  }

  try {
    await resend.emails.send({
      from: 'Website Message Box <noreply@message.maxcarriker.me>',
      to: 'maxcarriker@gmail.com',
      subject: `📬 New Message from ${name.replace(/[\r\n]+/g, ' ') || 'someone'}`,
      html: buildEmailHTML(escapeHTML(name), escapeHTML(email), escapeHTML(message))
    });

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('Error sending email:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
}

// Parse form-urlencoded data
async function parseFormData(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => raw += chunk);
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(raw))));
    req.on('error', reject);
  });
}

function escapeHTML(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return text.replace(/[&<>"']/g, c => map[c]);
}

// Build a clean, styled email
function buildEmailHTML(name, email, message) {
  return `
    <div style="font-family: sans-serif; padding: 1.5rem; background: #f9f9f9; border-radius: 8px;">
      <h2 style="margin-top: 0;">📬 New Message from ${name}</h2>
      ${email ? `<p><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>` : ''}
      <p><strong>Message:</strong></p>
      <div style="white-space: pre-wrap; padding: 0.75rem; background: #fff; border: 1px solid #ccc; border-radius: 6px;">
        ${message.replace(/\n/g, '<br>')}
      </div>
    </div>
  `;
}
