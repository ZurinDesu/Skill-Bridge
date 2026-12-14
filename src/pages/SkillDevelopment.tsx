// src/pages/SkillDevelopment.tsx
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { CertificateModal } from '../components/CertificateModal';
import { BrainCircuit, CheckCircle2, XCircle, ChevronRight, Award, ShieldAlert, Timer, Flag, Maximize, Search } from 'lucide-react';
import { useQuizLockdown, fullscreenSupported } from '../lib/useQuizLockdown';
import { QUIZ_DATA, type QuizQuestion } from '../data/quizData';

interface SkillQuiz {
  id: string;
  skill_id: string;
  title: string;
  description: string;
  passing_score: number;
  skills: { name: string; category: string };
}

const SECONDS_PER_QUESTION = 30;
const MAX_STRIKES = 3;
const ACTIVE_KEY = 'sb_active_quiz';

type EndReason = 'normal' | 'timeout' | 'surrender' | 'violation';

// Shuffle questions AND options (remapping the correct index) so answers can't be shared
function shuffleQuiz(qs: QuizQuestion[]): QuizQuestion[] {
  const shuffle = <T,>(arr: T[]) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return shuffle(qs).map(q => {
    const order = shuffle(q.options.map((_, i) => i));
    return {
      ...q,
      options: order.map(i => q.options[i]),
      correct_option: order.indexOf(q.correct_option),
    };
  });
}

export function SkillDevelopment() {
  const { user, refreshProfile } = useAuth();
  const [quizzes, setQuizzes] = useState<SkillQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [skillSearch, setSkillSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  
  // Quiz taking state
  const [activeQuiz, setActiveQuiz] = useState<SkillQuiz | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);
  
  const [started, setStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [endReason, setEndReason] = useState<EndReason>('normal');
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const answersRef = useRef<Record<number, number>>({});
  const submittedRef = useRef(false);
  const submitRef = useRef<(r: EndReason) => void>(() => {});
  const deadlineRef = useRef(0);

  // Result state
  const [result, setResult] = useState<{ score: number; passed: boolean; total: number } | null>(null);
  const [showCertificate, setShowCertificate] = useState(false);
  const [certData, setCertData] = useState({ skillName: '', score: 0, date: '' });

  const inQuiz = !!activeQuiz && started && !result;
  const lockdown = useQuizLockdown({
    active: inQuiz,
    maxStrikes: MAX_STRIKES,
    onStrikeOut: () => submitRef.current('violation'),
  });

  useEffect(() => {
    fetchQuizzes();
  }, []);

  // Refreshing mid-quiz = forfeit
  useEffect(() => {
    if (!user) return;
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return;
    try {
      const { quizId, userId } = JSON.parse(raw);
      localStorage.removeItem(ACTIVE_KEY);
      if (userId === user.id) {
        supabase.from('quiz_attempts').insert([{ user_id: user.id, quiz_id: quizId, score: 0, total_questions: 1, passed: false }]);
      }
    } catch { localStorage.removeItem(ACTIVE_KEY); }
  }, [user]);

  // Per-question countdown (deadline based, so throttling can't stretch it)
  useEffect(() => {
    if (!inQuiz) return;
    deadlineRef.current = Date.now() + SECONDS_PER_QUESTION * 1000;
    setTimeLeft(SECONDS_PER_QUESTION);
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) {
        clearInterval(id);
        if (currentQIndex >= questions.length - 1) submitRef.current('timeout');
        else setCurrentQIndex(i => i + 1);
      }
    }, 250);
    return () => clearInterval(id);
  }, [inQuiz, currentQIndex, questions.length]);

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      // Fetch the quiz metadata from the database
      const { data, error } = await supabase
        .from('skill_quizzes')
        .select('id, skill_id, title, description, passing_score, skills(name, category)');
      
      if (error) throw error;
      
      // Ensure the skill actually exists in our local TS file before showing it
      const availableQuizzes = (data as any[] || []).filter(q => 
        QUIZ_DATA[q.skills?.name]
      );

      setQuizzes(availableQuizzes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = (quiz: SkillQuiz) => {
    const skillName = quiz.skills?.name;
    const localData = QUIZ_DATA[skillName];

    if (!localData) {
      alert(`Quiz questions for ${skillName} are not available yet.`);
      return;
    }

    setActiveQuiz(quiz);
    setResult(null);
    setAnswers({});
    answersRef.current = {};
    submittedRef.current = false;
    setStarted(false);
    setConfirmSurrender(false);
    setEndReason('normal');
    setCurrentQIndex(0);
    setQuestions(shuffleQuiz(localData.questions));
    lockdown.resetStrikes();
  };

  // Must be triggered by a click (browser rule for fullscreen)
  const beginQuiz = async () => {
    if (!fullscreenSupported()) {
      alert('Your browser/device does not support fullscreen, so this assessment cannot be taken here. Please use a desktop browser.');
      return;
    }
    const ok = await lockdown.enterFullscreen();
    if (!ok) {
      alert('Fullscreen was blocked. Allow fullscreen and try again.');
      return;
    }
    if (user && activeQuiz) localStorage.setItem(ACTIVE_KEY, JSON.stringify({ quizId: activeQuiz.id, userId: user.id }));
    setStarted(true);
  };

  const closeQuiz = () => {
    lockdown.exitFullscreen();
    localStorage.removeItem(ACTIVE_KEY);
    setStarted(false);
    setActiveQuiz(null);
  };

  const handleSelectOption = (index: number, optionIndex: number) => {
    answersRef.current = { ...answersRef.current, [index]: optionIndex };
    setAnswers(answersRef.current);
  };

  const submitQuiz = async (reason: EndReason = 'normal') => {
    if (!activeQuiz || !user || submittedRef.current) return;
    submittedRef.current = true;

    setSubmitting(true);
    setEndReason(reason);
    setConfirmSurrender(false);
    localStorage.removeItem(ACTIVE_KEY);
    lockdown.exitFullscreen();

    let correctCount = 0;
    const final = answersRef.current;

    // Surrender / cheating strike-out = automatic zero
    if (reason === 'normal' || reason === 'timeout') {
      questions.forEach((q, index) => {
        if (final[index] === q.correct_option) correctCount++;
      });
    }

    const total = questions.length;
    const score = Math.round((correctCount / total) * 100);
    const passed = score >= activeQuiz.passing_score;

    // 1. Save the score to the database
    const { error: attemptError } = await supabase
      .from('quiz_attempts')
      .insert([{
        user_id: user.id,
        quiz_id: activeQuiz.id,
        score: score,
        total_questions: total,
        passed: passed
      }]);

    if (attemptError) console.error("Log error:", attemptError);

    // 2. If passed, automatically add/update the user's skill
    if (passed) {
      let proficiency = 1;
      if (score >= 95) proficiency = 5;
      else if (score >= 85) proficiency = 4;
      else if (score >= 75) proficiency = 3;
      else proficiency = 2;

      const { data: existingSkill } = await supabase
        .from('user_skills')
        .select('id, proficiency')
        .eq('user_id', user.id)
        .eq('skill_id', activeQuiz.skill_id)
        .maybeSingle();

      if (existingSkill) {
        if (proficiency > existingSkill.proficiency) {
          await supabase
            .from('user_skills')
            .update({ proficiency })
            .eq('id', existingSkill.id);
        }
      } else {
        await supabase
          .from('user_skills')
          .insert([{
            user_id: user.id,
            skill_id: activeQuiz.skill_id,
            proficiency: proficiency,
            verified: false
          }]);
      }
      await refreshProfile();
    }

    setResult({ score, passed, total });
    setSubmitting(false);
    
    setCertData({
      skillName: activeQuiz.skills.name,
      score: score,
      date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    });
  };

  submitRef.current = submitQuiz;

  // --- RENDERING QUIZ VIEW ---
  if (activeQuiz) {
    if (result) {
      return (
        <div className="flex min-h-screen bg-slate-50">
          <Sidebar />
          <main className="flex-1 p-4 sm:p-8 flex items-center justify-center">
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full text-center border border-slate-200 shadow-xl">
              {result.passed ? (
                <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle2 className="text-green-600" size={48} />
                </div>
              ) : (
                <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <XCircle className="text-red-600" size={48} />
                </div>
              )}
              
              <h2 className="text-2xl font-bold text-slate-800 mb-2">
                {result.passed ? 'Assessment Passed!' : 'Assessment Failed'}
              </h2>
              {endReason === 'surrender' && <p className="text-sm text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200 mb-4">You surrendered. This counts as a fail (0%).</p>}
              {endReason === 'violation' && <p className="text-sm text-red-700 bg-red-50 p-3 rounded-xl border border-red-200 mb-4">Disqualified: you left the quiz {MAX_STRIKES} times. Score set to 0%.</p>}
              {endReason === 'timeout' && <p className="text-sm text-slate-600 bg-slate-100 p-3 rounded-xl border border-slate-200 mb-4">Time ran out on the last question. Unanswered items count as wrong.</p>}
              <p className="text-slate-500 mb-6">
                You scored <strong className="text-slate-800">{result.score}%</strong> ({result.total} items)
              </p>

              {result.passed ? (
                <div className="space-y-3">
                  <p className="text-sm text-green-700 bg-green-50 p-3 rounded-xl border border-green-200">
                    🎉 Skill added to your profile! You can now generate your certificate.
                  </p>
                  <button
                    onClick={() => setShowCertificate(true)}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold hover:shadow-lg transition"
                  >
                    <Award size={20} /> View Certificate
                  </button>
                  <button
                    onClick={closeQuiz}
                    className="w-full py-3 rounded-xl border border-slate-300 font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Back to Assessments
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-red-700 bg-red-50 p-3 rounded-xl border border-red-200">
                    You need {activeQuiz.passing_score}% to pass. Keep practicing and try again!
                  </p>
                  <button
                    onClick={() => startQuiz(activeQuiz)}
                    className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition"
                  >
                    Retake Assessment
                  </button>
                  <button
                    onClick={closeQuiz}
                    className="w-full py-3 rounded-xl border border-slate-300 font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Back to Assessments
                  </button>
                </div>
              )}
            </div>
            
            <CertificateModal 
              isOpen={showCertificate}
              onClose={() => setShowCertificate(false)}
              studentName={user?.full_name || 'Student'}
              skillName={certData.skillName}
              score={certData.score}
              date={certData.date}
            />
          </main>
        </div>
      );
    }

    const q = questions[currentQIndex];
    
    if (!q) {
      return (
        <div className="flex min-h-screen bg-slate-50">
          <Sidebar />
          <main className="flex-1 p-8 flex items-center justify-center">
            <div className="bg-white rounded-3xl p-10 max-w-md w-full text-center border border-slate-200 shadow-xl">
              <XCircle className="text-red-500 mx-auto mb-4" size={48} />
              <h2 className="text-xl font-bold text-slate-800 mb-2">No Questions Found</h2>
              <p className="text-slate-500 mb-6">This assessment has no questions yet.</p>
              <button
                onClick={closeQuiz}
                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition"
              >
                Back to Assessments
              </button>
            </div>
          </main>
        </div>
      );
    }
    
    // ---- RULES SCREEN (before fullscreen starts) ----
    if (!started) {
      return (
        <div className="flex min-h-screen bg-slate-50">
          <Sidebar />
          <main className="flex-1 p-4 sm:p-8 flex items-center justify-center">
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full border border-slate-200 shadow-xl">
              <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mb-5">
                <ShieldAlert className="text-red-600" size={32} />
              </div>
              <h2 className="text-2xl font-bold text-slate-800 mb-1">{activeQuiz.title}</h2>
              <p className="text-slate-500 mb-5">Strict mode. Read carefully before you start.</p>
              <ul className="space-y-2 text-sm text-slate-700 mb-6 list-disc pl-5">
                <li>The quiz runs in <b>fullscreen</b>. Leaving it, switching tabs, or Alt+Tab gives a <b>strike</b>.</li>
                <li><b>{MAX_STRIKES} strikes</b> = disqualified with a score of 0%.</li>
                <li>You get <b>{SECONDS_PER_QUESTION} seconds per question</b>. When time is up, it moves on automatically.</li>
                <li>No going back to previous questions. Questions and answers are shuffled.</li>
                <li>Copy/paste, right-click, refresh and dev-tools shortcuts are disabled. Refreshing counts as a fail.</li>
                <li>You can press <b>Surrender</b> any time, which counts as a fail (0%).</li>
              </ul>
              <div className="flex gap-3">
                <button onClick={closeQuiz} className="flex-1 py-3 rounded-xl border border-slate-300 font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
                <button onClick={beginQuiz} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700">
                  <Maximize size={18} /> I'm ready, start
                </button>
              </div>
            </div>
          </main>
        </div>
      );
    }

    // ---- LIVE QUIZ (fullscreen, no sidebar) ----
    const danger = timeLeft <= 10;
    return (
      <div className="fixed inset-0 z-50 bg-[#0f172a] flex items-center justify-center p-6 select-none">
        <div className="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl">
          <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-bold text-slate-800">{activeQuiz.title}</h2>
              <p className="text-sm text-slate-500">Question {currentQIndex + 1} of {questions.length}</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-full">
                <ShieldAlert size={14} /> Strikes {lockdown.strikes}/{MAX_STRIKES}
              </div>
              <div className={`flex items-center gap-1 text-lg font-bold px-4 py-1.5 rounded-full tabular-nums ${danger ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-100 text-slate-800'}`}>
                <Timer size={18} /> {timeLeft}s
              </div>
            </div>
          </div>

          <div className="h-1.5 bg-slate-100 rounded-full mb-6 overflow-hidden">
            <div className={`h-full transition-all duration-300 ${danger ? 'bg-red-500' : 'bg-indigo-500'}`} style={{ width: `${(timeLeft / SECONDS_PER_QUESTION) * 100}%` }} />
          </div>

          <div className="mb-8">
            <p className="text-lg font-medium text-slate-800 mb-6">{q.question_text}</p>
            <div className="space-y-3">
              {q.options.map((opt: string, idx: number) => (
                <button
                  key={idx}
                  onClick={() => handleSelectOption(currentQIndex, idx)}
                  className={`w-full text-left px-5 py-4 rounded-xl border-2 transition-all ${
                    answers[currentQIndex] === idx
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center pt-4 border-t border-slate-100">
            <button
              onClick={() => setConfirmSurrender(true)}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-red-300 text-red-600 font-medium hover:bg-red-50"
            >
              <Flag size={16} /> Surrender
            </button>

            {currentQIndex === questions.length - 1 ? (
              <button
                onClick={() => submitQuiz('normal')}
                disabled={submitting || answers[currentQIndex] === undefined}
                className="px-8 py-2.5 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 disabled:opacity-50 transition"
              >
                {submitting ? 'Submitting...' : 'Submit Assessment'}
              </button>
            ) : (
              <button
                onClick={() => setCurrentQIndex(prev => prev + 1)}
                disabled={answers[currentQIndex] === undefined}
                className="px-8 py-2.5 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                Next
              </button>
            )}
          </div>
        </div>

        {/* Left the quiz: must return to fullscreen to continue (timer keeps running) */}
        {lockdown.needsReturn && lockdown.strikes < MAX_STRIKES && (
          <div className="fixed inset-0 z-[60] bg-red-950/95 flex items-center justify-center p-6">
            <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center">
              <ShieldAlert className="text-red-600 mx-auto mb-3" size={44} />
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Strike {lockdown.strikes} of {MAX_STRIKES}</h3>
              <p className="text-slate-600 mb-1">{lockdown.lastReason}</p>
              <p className="text-sm text-red-600 font-medium mb-5">The timer is still running. {MAX_STRIKES - lockdown.strikes} more and you're disqualified.</p>
              <button onClick={lockdown.enterFullscreen} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700">
                <Maximize size={18} /> Return to fullscreen
              </button>
            </div>
          </div>
        )}

        {confirmSurrender && (
          <div className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-6">
            <div className="bg-white rounded-3xl p-8 max-w-sm w-full text-center">
              <Flag className="text-red-600 mx-auto mb-3" size={36} />
              <h3 className="text-xl font-bold text-slate-800 mb-2">Surrender?</h3>
              <p className="text-slate-500 text-sm mb-5">This ends the quiz now and counts as a fail (0%).</p>
              <div className="flex gap-3">
                <button onClick={() => setConfirmSurrender(false)} className="flex-1 py-2.5 rounded-xl border border-slate-300 font-medium text-slate-700">Keep going</button>
                <button onClick={() => submitQuiz('surrender')} className="flex-1 py-2.5 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700">Surrender</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- RENDERING LIST VIEW ---
  const visibleQuizzes = quizzes.filter((quiz) => {
    const q = skillSearch.trim().toLowerCase();
    return (categoryFilter === 'All' || (quiz.skills?.category || 'General') === categoryFilter) && (!q || [quiz.title, quiz.description, quiz.skills?.name, quiz.skills?.category].some((v) => String(v || '').toLowerCase().includes(q)));
  });
  const quizCategories = Array.from(new Set(quizzes.map((quiz) => quiz.skills?.category || 'General'))).sort();
  return (
    <div className="student-skill-development-page flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          <div className="student-page-heading mb-8 flex items-center gap-3">
            <div className="student-page-heading-icon bg-indigo-100 rounded-xl">
              <BrainCircuit className="text-indigo-600" size={26} strokeWidth={2.2} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Skill Development</h1>
              <p className="text-slate-500 mt-1">Take assessments to prove your skills, earn certificates, and automatically level up your profile.</p>
            </div>
          </div>

          {quizzes.length > 0 && <div className="mb-5 grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-3">
            <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={skillSearch} onChange={(e) => setSkillSearch(e.target.value)} placeholder="Search assessments or skills..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500" /></div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full px-3 py-3 rounded-xl border border-slate-200 bg-white text-sm"><option value="All">All categories</option>{quizCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select>
          </div>}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" />
            </div>
          ) : visibleQuizzes.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <BrainCircuit className="text-slate-300 mx-auto mb-3" size={48} />
              <p className="text-slate-500">{quizzes.length === 0 ? 'No assessments available right now. Check back later!' : 'No assessments match your search or category.'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {visibleQuizzes.map(quiz => (
                <div key={quiz.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                      {quiz.skills?.category || 'General'}
                    </span>
                    <h3 className="text-xl font-bold text-slate-800 mt-3">{quiz.title}</h3>
                    <p className="text-sm text-slate-500 mt-2 line-clamp-2">{quiz.description}</p>
                  </div>
                  
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-sm text-slate-500 font-medium">
                      Target: <span className="text-indigo-600 font-bold">{quiz.skills?.name}</span>
                    </div>
                    <button
                      onClick={() => startQuiz(quiz)}
                      className="flex items-center gap-1 text-sm font-bold text-white bg-indigo-600 px-4 py-2 rounded-xl hover:bg-indigo-700 transition"
                    >
                      Start <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}