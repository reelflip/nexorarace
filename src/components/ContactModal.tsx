import React, { useState } from 'react';
import { CheckCircle2, Mail, Send, X } from 'lucide-react';

interface ContactModalProps {
  onClose: () => void;
}

const DIRECT_RELAY_ENDPOINT = 'https://formsubmit.co/ajax/vikas.00@gmail.com';

export const ContactModal: React.FC<ContactModalProps> = ({ onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('General Feedback');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || trimmedMessage.length < 5) {
      setStatus('error');
      setErrorMsg('Please enter your name, a valid email address, and a message (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    setStatus('idle');
    setErrorMsg('');

    const payload = {
      name: trimmedName,
      email: trimmedEmail,
      topic,
      message: trimmedMessage,
      _honey: honeypot,
    };

    try {
      // 1. Prefer same-origin backend /api/contact (works reliably inside iframes & sets clean Referer)
      const apiRes = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      const isJsonApi = apiRes.headers.get('content-type')?.includes('application/json') ?? false;
      if (apiRes.status !== 404 && apiRes.status !== 405 && isJsonApi) {
        const apiData = (await apiRes.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;
        if (apiRes.ok && apiData?.ok) {
          setStatus('success');
          setName('');
          setEmail('');
          setMessage('');
          return;
        }
        throw new Error(apiData?.error || `HTTP ${apiRes.status}`);
      }

      // 2. Fallback for purely static CDN hosts (e.g., nexorarush.com without Node server)
      const directRes = await fetch(DIRECT_RELAY_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          topic,
          _subject: `[Nexora Rush] ${topic} from ${trimmedName}`,
          _replyto: trimmedEmail,
          _template: 'table',
          _captcha: 'false',
          message: trimmedMessage,
        }),
      });

      const directData = (await directRes.json().catch(() => null)) as {
        success?: string | boolean;
        message?: string;
      } | null;
      const isOk = directData?.success === true || directData?.success === 'true';
      const needsActivation = /needs activation/i.test(directData?.message ?? '');

      if (!directRes.ok || (!isOk && !needsActivation)) {
        throw new Error('Could not send your message right now. Please try again in a moment.');
      }

      setStatus('success');
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Could not send your message right now. Please try again in a moment.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090B10]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-title"
        className="w-full max-w-lg bg-[#11151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-orange-400" />
            <h2 id="contact-title" className="font-display font-bold text-xl text-white">
              Contact Us
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Contact Us"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Have feedback, found a bug, or interested in advertising and sponsorships on{' '}
          <strong className="text-white">Nexora Rush</strong>? Fill out the form below and our team
          will get back to you.
        </p>

        {status === 'success' ? (
          <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-4 space-y-2 text-sm text-emerald-100">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Message Sent Successfully</span>
            </div>
            <p className="text-xs text-emerald-200/90 leading-relaxed">
              Thanks for reaching out! Your message has been received and we&apos;ll reply soon.
            </p>
            <button
              type="button"
              onClick={() => setStatus('idle')}
              className="mt-2 text-xs font-semibold text-emerald-300 hover:text-white underline cursor-pointer"
            >
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Spam honeypot */}
            <input
              type="text"
              name="_honey"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-1">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl bg-[#0B0E14] border border-white/12 focus:border-orange-500 focus:outline-none px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-1">
                  Your Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-[#0B0E14] border border-white/12 focus:border-orange-500 focus:outline-none px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-topic" className="block text-xs font-medium text-slate-300 mb-1">
                Topic
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-xl bg-[#0B0E14] border border-white/12 focus:border-orange-500 focus:outline-none px-3 py-2 text-sm text-white"
              >
                <option value="General Feedback">General Feedback</option>
                <option value="Bug Report">Bug Report</option>
                <option value="Advertising & Sponsorship">Advertising &amp; Sponsorship</option>
                <option value="Business Inquiry">Business Inquiry</option>
              </select>
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-xs font-medium text-slate-300 mb-1">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here..."
                className="w-full rounded-xl bg-[#0B0E14] border border-white/12 focus:border-orange-500 focus:outline-none px-3 py-2 text-sm text-white placeholder:text-slate-500 resize-y"
              />
            </div>

            {status === 'error' && (
              <div className="rounded-xl bg-red-950/45 border border-red-500/40 p-3 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Send Message'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
