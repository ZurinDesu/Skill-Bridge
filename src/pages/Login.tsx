import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Zap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Target,
  Briefcase,
  BadgeCheck,
  Sparkles,
  ArrowRight,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'student' | 'employer'>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp } = useAuth();

  // Show a flash banner if we were redirected here after a password change
  useEffect(() => {
    const state = location.state as { passwordChanged?: boolean; signup?: boolean } | null;
    if (state?.signup) setIsSignUp(true);
    if (state?.passwordChanged) {
      setInfo('Password updated! Please sign in with your new password.');
      // Clear the router state so a refresh doesn't re-show the banner
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (isSignUp && !acceptedPolicies) {
      setError('Please agree to the Terms of Service and Privacy Policy before creating an account.');
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        await signUp(email, password, role);
        alert('Account created! You can now sign in.');
        setIsSignUp(false);
        setEmail('');
        setPassword('');
        setConfirmPassword('');
        setRole('student');
        setAcceptedPolicies(false);
      } else {
        await signIn(email, password);
        navigate('/'); // Redirect to root, which handles role-based routing
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsSignUp(!isSignUp);
    setError('');
    setInfo('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setRole('student');
    setAcceptedPolicies(false);
  };

  const features = [
    {
      icon: Target,
      title: 'Skill-Based Matching',
      desc: 'Get matched to jobs that fit your exact skill set.',
    },
    {
      icon: BadgeCheck,
      title: 'Verified Skills',
      desc: 'Earn verified badges to stand out to employers.',
    },
    {
      icon: Briefcase,
      title: 'Real Opportunities',
      desc: 'Browse curated internships and job listings.',
    },
    {
      icon: Sparkles,
      title: 'Smart Insights',
      desc: 'See match scores and skill gaps instantly.',
    },
  ];

  return (
    <div className="min-h-screen flex">
      {/* ===== LEFT SIDE — Branding & Info ===== */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#4338ca] overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-16 w-96 h-96 bg-pink-400/20 rounded-full blur-3xl" />
        <div className="absolute top-1/3 right-1/4 w-64 h-64 bg-indigo-400/20 rounded-full blur-3xl" />

        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 flex flex-col justify-between p-12 xl:p-16 w-full">
          {/* FIX: Changed to /welcome */}
          <Link to="/welcome" className="flex items-center gap-3 hover:opacity-80 transition w-fit">
            <div className="bg-white/15 backdrop-blur-sm p-2.5 rounded-2xl border border-white/20">
              <Zap className="text-white" size={26} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white leading-tight">
                SkillBridge
              </h1>
              <p className="text-[10px] text-white/70 uppercase tracking-[0.2em] font-semibold">
                Career Matcher
              </p>
            </div>
          </Link>

          <div className="max-w-md">
            <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-sm border border-white/20 text-white text-xs font-medium px-3 py-1.5 rounded-full mb-5">
              <Sparkles size={12} />
              Bridge your skills to your career
            </span>

            <h2 className="text-4xl xl:text-5xl font-bold text-white leading-tight mb-4">
              Where skills
              <br />
              meet opportunity.
            </h2>
            <p className="text-white/80 text-base leading-relaxed mb-8">
              SkillBridge connects students and fresh graduates with
              opportunities that match their unique skill set — powered by
              smart matching and verified credentials.
            </p>

            <div className="space-y-4">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="flex items-start gap-3">
                    <div className="bg-white/15 backdrop-blur-sm p-2 rounded-xl border border-white/20 flex-shrink-0">
                      <Icon className="text-white" size={16} />
                    </div>
                    <div>
                      <p className="text-white font-semibold text-sm">
                        {f.title}
                      </p>
                      <p className="text-white/70 text-xs mt-0.5">
                        {f.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-white/60 text-xs">
            <Shield size={14} />
            <span>Secure authentication powered by Supabase</span>
          </div>
        </div>
      </div>

      {/* ===== RIGHT SIDE — Form ===== */}
      <div className="auth-form-side flex-1 flex items-center justify-center p-4 sm:p-6 bg-slate-100 dark:bg-slate-950">
        <div className="auth-form-card w-full max-w-[32rem] rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xl shadow-slate-300/40 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30">
          {/* FIX: Changed to /welcome */}
          <Link to="/welcome" className="lg:hidden flex items-center justify-center gap-3 mb-8 hover:opacity-80 transition">
            <div className="bg-indigo-600 p-2.5 rounded-2xl">
              <Zap className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800 leading-tight">
                SkillBridge
              </h1>
              <p className="text-[10px] text-slate-500 uppercase tracking-[0.2em] font-semibold">
                Career Matcher
              </p>
            </div>
          </Link>

          <div className="mb-5">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">
              {isSignUp ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="text-slate-500 mt-2 text-sm">
              {isSignUp
                ? 'Join SkillBridge and start matching with opportunities.'
                : 'Sign in to continue to your dashboard.'}
            </p>
          </div>

          <div className="flex bg-slate-100 rounded-xl p-1 mb-4">
            <button
              onClick={() => !isSignUp || toggleMode()}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                !isSignUp
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => isSignUp || toggleMode()}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${
                isSignUp
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign Up
            </button>
          </div>

          {info && (
            <div className="mb-5 p-3 rounded-xl bg-green-50 text-green-700 text-sm border border-green-200">
              {info}
            </div>
          )}

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 text-red-600 text-sm border border-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  size={18}
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-11 pr-4 py-2.5 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  size={18}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-11 py-2.5 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {isSignUp && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  I am a...
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`py-2.5 rounded-xl font-medium text-sm border transition ${
                      role === 'student'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    🎓 Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('employer')}
                    className={`py-2.5 rounded-xl font-medium text-sm border transition ${
                      role === 'employer'
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    🏢 Employer
                  </button>
                </div>
              </div>
            )}

            {isSignUp && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-11 pr-11 py-2.5 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {isSignUp && (
              <label className="auth-consent-row flex items-center gap-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={acceptedPolicies}
                  onChange={(e) => {
                    setAcceptedPolicies(e.target.checked);
                    if (e.target.checked) setError('');
                  }}
                  required
                  className="h-4 w-4 shrink-0 cursor-pointer accent-indigo-600"
                />
                <span>
                  I agree to the{' '}
                  <Link
                    to="/terms"
                    state={{ from: '/login', signup: true }}
                    className="legal-link font-semibold text-indigo-600 dark:text-indigo-400"
                  >
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link
                    to="/privacy"
                    state={{ from: '/login', signup: true }}
                    className="legal-link font-semibold text-indigo-600 dark:text-indigo-400"
                  >
                    Privacy Policy
                  </Link>.
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading || (isSignUp && !acceptedPolicies)}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold  transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Please wait...
                </>
              ) : (
                <>
                  {isSignUp ? 'Create Account' : 'Sign In'}
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              onClick={toggleMode}
              className="text-indigo-600 font-semibold hover:underline"
            >
              {isSignUp ? 'Sign In' : 'Sign Up'}
            </button>
          </p>


        </div>
      </div>
    </div>
  );
}