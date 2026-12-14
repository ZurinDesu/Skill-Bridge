import { Link, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { ArrowLeft, ShieldCheck, FileText, MessageCircle, Zap } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';

type PageKey = 'privacy' | 'terms' | 'contact';

const pageContent: Record<PageKey, { title: string; subtitle: string; icon: typeof ShieldCheck }> = {
  privacy: { title: 'Privacy Policy', subtitle: 'How SkillBridge handles information when you use the platform.', icon: ShieldCheck },
  terms: { title: 'Terms of Service', subtitle: 'A few clear guidelines for using SkillBridge.', icon: FileText },
  contact: { title: 'Contact SkillBridge', subtitle: 'Questions, feedback, or need help? Here are the best ways to reach us.', icon: MessageCircle },
};

export function PublicInfoPage() {
  const location = useLocation();
  const { user } = useAuth();
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const { pathname, state } = location;
  const returnTo = typeof state?.from === 'string' && state.from.startsWith('/') && !state.from.startsWith('//')
    ? state.from
    : '/welcome';
  const returnToSignup = Boolean(state?.signup);
  const page = (pathname.split('/').pop() || 'privacy') as PageKey;
  const content = pageContent[page] || pageContent.privacy;
  const Icon = content.icon;


  return (
    <main className="public-info-page min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100 px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between mb-10">
          <Link to="/welcome" className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 font-bold hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><Zap size={19} /></span>
            SkillBridge
          </Link>
          <ThemeToggle />
        </div>

        <section className="public-info-card rounded-3xl border border-slate-200/80 bg-white p-7 sm:p-10 shadow-xl shadow-slate-200/60 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/20">
          <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
            <Icon size={27} />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">SkillBridge · Information</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">{content.title}</h1>
          <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">{content.subtitle}</p>
          <div className="my-8 h-px bg-slate-200 dark:bg-slate-700" />

          {page === 'privacy' && <div className="info-copy space-y-6">
            <section><h2>Information you provide</h2><p>When you create an account or use SkillBridge, you may provide details such as your email address, account role, profile information, skills, education, and career interests.</p></section>
            <section><h2>How information is used</h2><p>Information is used to operate your account, support skill-based matching, show relevant opportunities, manage applications, and improve the platform experience.</p></section>
            <section><h2>Sharing and visibility</h2><p>Some profile and skill information may be visible to employers when you use features intended for connecting students and employers. Avoid adding information you do not want included in your profile.</p></section>
            <section><h2>Account security and your choices</h2><p>Keep your sign-in details private. You can review and update available profile information through the platform. If you need help with a privacy-related request, use the Contact page.</p></section>
            <p className="text-xs text-slate-500 dark:text-slate-400">This page is a project policy draft. Update it to reflect the final platform practices before public deployment.</p>
          </div>}

          {page === 'terms' && <div className="info-copy space-y-6">
            <section><h2>Using SkillBridge</h2><p>Use the platform respectfully and only for legitimate education, recruitment, and career-development purposes. You are responsible for keeping your account information accurate.</p></section>
            <section><h2>Accounts and conduct</h2><p>Do not impersonate another person, submit misleading credentials, interfere with the platform, or misuse information made available through SkillBridge.</p></section>
            <section><h2>Profiles and opportunities</h2><p>Users are responsible for the accuracy of information they submit. Employers and students should communicate professionally and evaluate opportunities carefully.</p></section>
            <section><h2>Availability and updates</h2><p>Features may change as the project develops. Access may be temporarily interrupted for maintenance, updates, or technical reasons.</p></section>
            <p className="text-xs text-slate-500 dark:text-slate-400">This page is a project terms draft and should be reviewed and finalized before public deployment.</p>
          </div>}

          {page === 'contact' && <div className="space-y-6">
            <section>
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">We’re here to help</h2>
              <p className="mt-2 text-slate-600 dark:text-slate-300">Send complaints, requests, feedback, or questions directly to the SkillBridge administration team. You can leave your name and email blank if you prefer.</p>
            </section>

            <form
              className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 dark:border-indigo-400/20 dark:bg-indigo-500/10 space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();
                setFormError('');
                setSuccessMessage('');
                if (!subject.trim() || !message.trim()) {
                  setFormError('Please provide a subject and message.');
                  return;
                }
                setSubmitting(true);
                try {
                  const { data: authData } = await supabase.auth.getUser();
                  const currentUser = authData.user;
                  const { error } = await supabase.from('support_messages').insert({
                    sender_id: currentUser?.id || null,
                    sender_name: senderName.trim() || user?.full_name || null,
                    sender_email: senderEmail.trim() || user?.email || null,
                    subject: subject.trim(),
                    message: message.trim(),
                  });
                  if (error) throw error;
                  setSenderName('');
                  setSenderEmail('');
                  setSubject('');
                  setMessage('');
                  setSuccessMessage('Your message has been sent to the SkillBridge administration team.');
                } catch (error) {
                  console.error('Support message submission failed:', error);
                  setFormError('We could not send your message. Please try again in a moment.');
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              <div className="flex items-center gap-3 text-indigo-700 dark:text-indigo-300">
                <MessageCircle size={20} />
                <span className="font-semibold">Send a support message</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Your name <span className="font-normal text-slate-400">(Optional)</span></span>
                  <input value={senderName} onChange={(e) => setSenderName(e.target.value)} maxLength={100} placeholder={user?.full_name || 'Enter your name'} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-indigo-500/20" />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Email <span className="font-normal text-slate-400">(Optional)</span></span>
                  <input type="email" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} maxLength={255} placeholder={user?.email || 'you@example.com'} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-indigo-500/20" />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Subject <span className="text-rose-500">*</span></span>
                <input required value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={160} placeholder="What is your concern about?" className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-indigo-500/20" />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Message <span className="text-rose-500">*</span></span>
                <textarea required value={message} onChange={(e) => setMessage(e.target.value)} maxLength={5000} rows={6} placeholder="Describe your complaint, request, feedback, or question..." className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:ring-indigo-500/20" />
                <span className="mt-1 block text-right text-xs text-slate-400">{message.length}/5000</span>
              </label>

              {formError && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{formError}</p>}
              {successMessage && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{successMessage}</p>}

              <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2">
                <MessageCircle size={17} /> {submitting ? 'Sending...' : 'Send Message'}
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400">Your message will be delivered securely to the SkillBridge Admin Dashboard. Never include your password or other sensitive sign-in details.</p>
            </form>
          </div>}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 dark:border-slate-700">
            <Link to={returnTo} state={returnToSignup ? { signup: true } : undefined} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-300"><ArrowLeft size={16} /> {returnTo === '/login' ? (returnToSignup ? 'Back to sign up' : 'Back to sign in') : 'Back to home'}</Link>
            <Link to="/login" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700">Get started</Link>
          </div>
        </section>
        <p className="mt-6 text-center text-xs text-slate-400">© {new Date().getFullYear()} SkillBridge. Bridging skills to opportunity.</p>
      </div>
    </main>
  );
}
