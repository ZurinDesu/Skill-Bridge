// src/pages/LandingPage.tsx
import { Link } from 'react-router-dom';
import {
  Zap,
  Target,
  BadgeCheck,
  Briefcase,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  GraduationCap,
  Building2,
} from 'lucide-react';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* ===== NAVBAR ===== */}
      <nav className="fixed w-full top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2.5 rounded-xl ">
              <Zap className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800 leading-tight">SkillBridge</h1>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Career Matcher</p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition">Features</a>
            <a href="#how-it-works" className="hover:text-indigo-600 transition">How it Works</a>
            <a href="#roles" className="hover:text-indigo-600 transition">For You</a>
          </div>

          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-indigo-600 transition">
              Sign In
            </Link>
            <Link
              to="/login"
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700  transition-all"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* ===== HERO SECTION ===== */}
      <section className="pt-40 pb-20 px-6 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-indigo-100 rounded-full blur-3xl opacity-50 -z-10" />

        <div className="max-w-7xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 bg-indigo-50 text-indigo-700 border border-indigo-100 px-4 py-1.5 rounded-full text-sm font-semibold mb-6">
            <Zap size={16} className="text-indigo-500" />
            Bridge your skills to your career
          </span>
          <h1 className="text-5xl md:text-7xl font-extrabold text-slate-900 tracking-tight mb-6 leading-tight">
            Where skills <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-indigo-600 hover:bg-indigo-700">
              meet opportunity.
            </span>
          </h1>
          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto mb-10 leading-relaxed">
            SkillBridge connects students and fresh graduates with opportunities that match their unique skill set — powered by smart matching and verified credentials.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/login"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-bold text-lg hover:shadow-xl hover:shadow-indigo-300 transition-all"
            >
              Start Matching Now <ArrowRight size={20} />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white text-slate-700 border-2 border-slate-200 px-8 py-4 rounded-2xl font-bold text-lg hover:bg-slate-50 hover:border-slate-300 transition-all"
            >
              I'm an Employer
            </Link>
          </div>
        </div>
      </section>

      {/* ===== FEATURES SECTION ===== */}
      <section id="features" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Why choose SkillBridge?</h2>
            <p className="text-slate-600 max-w-2xl mx-auto text-lg">
              We don't just list jobs. We intelligently match your verified skills with the right opportunities.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: Target,
                title: 'Smart Matching',
                desc: 'Our algorithm calculates a match score based on your exact proficiency levels.',
                color: 'bg-blue-50 text-blue-600',
              },
              {
                icon: BadgeCheck,
                title: 'Verified Skills',
                desc: 'Upload certificates or take assessments to earn Verified badges that stand out.',
                color: 'bg-indigo-50 text-indigo-600',
              },
              {
                icon: Briefcase,
                title: 'Curated Jobs',
                desc: 'Browse internships and full-time roles posted by legitimate, vetted employers.',
                color: 'bg-purple-50 text-purple-600',
              },
              {
                icon: ShieldCheck,
                title: 'Secure System',
                desc: 'Your data is protected with enterprise-grade security and real-time admin moderation.',
                color: 'bg-green-50 text-green-600',
              },
            ].map((feature, i) => (
              <div key={i} className="p-8 rounded-3xl bg-slate-50 border border-slate-100 hover:shadow-xl hover:shadow-slate-200/50 transition-all group">
                <div className={`w-14 h-14 ${feature.color} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                  <feature.icon size={28} />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-3">{feature.title}</h3>
                <p className="text-slate-600 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section id="how-it-works" className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">How it works</h2>
            <p className="text-slate-600 max-w-2xl mx-auto text-lg">Get started in minutes and land your dream role.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="hidden md:block absolute top-12 left-1/6 right-1/6 h-0.5 bg-indigo-200 -z-10" />

            {[
              { step: '01', title: 'Create your profile', desc: 'Sign up as a student or employer. Add your basic info and upload your portfolio.' },
              { step: '02', title: 'Add & verify skills', desc: 'List your skills, set proficiency levels, and submit them for verification to boost trust.' },
              { step: '03', title: 'Match & apply', desc: 'Instantly see jobs ranked by how well they fit your skills, then apply with one click.' },
            ].map((item, i) => (
              <div key={i} className="text-center bg-white p-8 rounded-3xl border border-slate-200 shadow-sm relative">
                <div className="w-16 h-16 bg-indigo-600 text-white text-2xl font-bold rounded-2xl flex items-center justify-center mx-auto mb-6 ">
                  {item.step}
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-3">{item.title}</h3>
                <p className="text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== ROLES SECTION ===== */}
      <section id="roles" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* For Students */}
            <div className="bg-indigo-50 p-10 md:p-12 rounded-[2rem] border border-indigo-100">
              <div className="bg-indigo-600 w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ">
                <GraduationCap className="text-white" size={28} />
              </div>
              <h2 className="text-3xl font-bold text-slate-900 mb-4">For Students & Graduates</h2>
              <p className="text-slate-600 text-lg mb-8 leading-relaxed">
                Stop guessing which jobs you qualify for. Let your skills do the talking.
              </p>
              <ul className="space-y-4 mb-8">
                {[
                  'Get a personalized Match Score for every job',
                  'Earn Verified badges to stand out',
                  'Track all your applications in one place',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="text-indigo-600 mt-0.5 flex-shrink-0" size={20} />
                    <span className="text-slate-700 font-medium">{item}</span>
                  </li>
                ))}
              </ul>
              <Link to="/login" className="inline-flex items-center gap-2 text-indigo-700 font-bold hover:gap-3 transition-all">
                Join as a Student <ArrowRight size={20} />
              </Link>
            </div>

            {/* For Employers */}
            <div className="bg-[#1e293b] p-10 md:p-12 rounded-[2rem] border border-[#334155] text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20" />
              <div className="bg-white/10 backdrop-blur-sm w-14 h-14 rounded-2xl flex items-center justify-center mb-6 border border-white/20 relative z-10">
                <Building2 className="text-white" size={28} />
              </div>
              <h2 className="text-3xl font-bold mb-4 relative z-10">For Employers</h2>
              <p className="text-[#cbd5e1] text-lg mb-8 leading-relaxed relative z-10">
                Find the perfect candidate based on actual verified skills, not just keywords on a resume.
              </p>
              <ul className="space-y-4 mb-8 relative z-10">
                {[
                  'Post jobs and define required skill weights',
                  'See applicants ranked by Match Score',
                  'Review verified portfolios and certificates',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="text-indigo-400 mt-0.5 flex-shrink-0" size={20} />
                    <span className="text-[#e2e8f0] font-medium">{item}</span>
                  </li>
                ))}
              </ul>
              <Link to="/login" className="inline-flex items-center gap-2 text-white font-bold hover:gap-3 transition-all relative z-10">
                Post a Job <ArrowRight size={20} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="bg-[#0f172a] py-12 border-t border-[#1e293b] text-[#94a3b8]">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="bg-[#1e293b] p-2 rounded-lg">
              <Zap className="text-indigo-400" size={20} />
            </div>
            <span className="text-white font-bold text-lg">SkillBridge</span>
          </div>
          <p className="text-sm text-center md:text-left">
            © {new Date().getFullYear()} SkillBridge. Bridging skills to opportunity.
          </p>
          <div className="flex gap-6 text-sm font-medium">
            <Link to="/privacy" state={{ from: '/welcome' }} className="hover:text-white transition">Privacy</Link>
            <Link to="/terms" state={{ from: '/welcome' }} className="hover:text-white transition">Terms</Link>
            <Link to="/contact" state={{ from: '/welcome' }} className="hover:text-white transition">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}