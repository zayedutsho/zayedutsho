const { VITE_EMAILJS_SERVICE_ID: service_id, VITE_EMAILJS_TEMPLATE_ID: template_id, VITE_EMAILJS_PUBLIC_KEY: user_id } = import.meta.env;
const TO = 'zayedutsho@gmail.com';

export function startContact() {
  const form = document.querySelector<HTMLFormElement>('#form')!;
  const note = document.querySelector('#form-note')!;
  const button = form.querySelector('button')!;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const [name, email, message] = ['name', 'email', 'message'].map((k) => String(data.get(k)).trim());
    const subject = `Portfolio message from ${name}`;

    if (!service_id || !template_id || !user_id) {
      location.href = `mailto:${TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${message}\n\n${name}\n${email}`)}`;
      note.textContent = `Your email app should open with the message ready to send. If it doesn't, write to ${TO}.`;
      return;
    }

    button.disabled = true;
    note.textContent = 'Sending…';
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service_id, template_id, user_id, template_params: { from_name: name, reply_to: email, subject, message } }),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      note.textContent = "Message sent. I'll get back to you soon.";
    } catch {
      note.textContent = `The message didn't go through. Please email ${TO} instead.`;
    } finally {
      button.disabled = false;
    }
  });
}
