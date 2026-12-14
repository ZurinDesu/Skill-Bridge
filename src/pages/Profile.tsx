import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera, Save, Mail, GraduationCap, User as UserIcon,
  FileText, Upload, Eye, Trash2, Phone, Calendar, Briefcase, Clock,
  Lock, LogOut, Building2, Globe, Users, AlignLeft
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { AdminSidebar } from '../components/AdminSidebar';
import { Avatar } from '../components/Avatar';
import { extractTextFromFile } from '../lib/fileParser';
import { changeMyPassword, type PasswordChangeMode } from '../lib/password';

export function Profile() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  // Shared State
  const [fullName, setFullName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Student State
  const [bio, setBio] = useState('');
  const [education, setEducation] = useState('');
  const [course, setCourse] = useState('');
  const [yearLevel, setYearLevel] = useState('');
  const [experience, setExperience] = useState('');
  const [availability, setAvailability] = useState('');
  const [portfolioName, setPortfolioName] = useState<string | null>(null);
  const [portfolioText, setPortfolioText] = useState<string | null>(null);
  const [portfolioUrl, setPortfolioUrl] = useState<string | null>(null); // Added to track the URL
  const [showPortfolio, setShowPortfolio] = useState(false);

  // Employer State (Mapped to existing DB columns to avoid schema changes)
  const [industry, setIndustry] = useState(''); // Maps to `course`
  const [companySize, setCompanySize] = useState(''); // Maps to `year_level`
  const [website, setWebsite] = useState(''); // Maps to `education`
  const [aboutCompany, setAboutCompany] = useState(''); // Maps to `bio`
  const [companyPerks, setCompanyPerks] = useState(''); // Maps to `experience`
  const [hiringStatus, setHiringStatus] = useState(''); // Maps to `availability`

  // UI State
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [message, setMessage] = useState('');

  // ---- Password change state ----
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<
    { type: 'error' | 'success'; text: string } | null
  >(null);

  const isAdmin = user?.role === 'admin';
  const isEmployer = user?.role === 'employer';

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setContactNumber(user.contact_number || '');
      setContactEmail(user.contact_email || '');
      setAvatarUrl(user.avatar_url);

      // Student Fields
      setBio(user.bio || '');
      setEducation(user.education || '');
      setCourse(user.course || '');
      setYearLevel(user.year_level || '');
      setExperience(user.experience || '');
      setAvailability(user.availability || '');
      setPortfolioName(user.portfolio_name || null);
      setPortfolioText(user.portfolio_text || null);
      setPortfolioUrl(user.portfolio_url || null); // Set the URL

      // Employer Fields (Pulling from same DB columns)
      setIndustry(user.course || '');
      setCompanySize(user.year_level || '');
      setWebsite(user.education || '');
      setAboutCompany(user.bio || '');
      setCompanyPerks(user.experience || '');
      setHiringStatus(user.availability || '');
    }
  }, [user]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `${user.id}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setAvatarUrl(publicUrl);
      await refreshProfile();
      setMessage('Photo updated!');
      setTimeout(() => setMessage(''), 2500);
    } catch (err: any) {
      alert(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handlePortfolioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setParsing(true);
    try {
      const text = await extractTextFromFile(file);
      const fileExt = file.name.split('.').pop();
      const filePath = `${user.id}/portfolio.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('portfolios')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('portfolios').getPublicUrl(filePath);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          portfolio_url: publicUrl,
          portfolio_name: file.name,
          portfolio_type: file.type || fileExt || null,
          portfolio_text: text.slice(0, 20000),
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setPortfolioName(file.name);
      setPortfolioText(text.slice(0, 20000));
      setPortfolioUrl(publicUrl); // Save URL to state so iframe updates immediately
      await refreshProfile();
      setMessage('Portfolio uploaded & parsed!');
      setTimeout(() => setMessage(''), 2500);
    } catch (err: any) {
      alert(err.message || 'Portfolio upload failed');
    } finally {
      setParsing(false);
    }
  };

  const removePortfolio = async () => {
    if (!user || !confirm('Remove your portfolio?')) return;
    await supabase
      .from('profiles')
      .update({
        portfolio_url: null,
        portfolio_name: null,
        portfolio_type: null,
        portfolio_text: null,
      })
      .eq('id', user.id);
    setPortfolioName(null);
    setPortfolioText(null);
    setPortfolioUrl(null);
    setShowPortfolio(false);
    await refreshProfile();
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const payload: any = {
        full_name: fullName,
        contact_number: contactNumber || null,
        contact_email: contactEmail || null,
      };

      if (isEmployer) {
        // Map company fields back to existing DB columns
        payload.bio = aboutCompany;
        payload.course = industry || null;
        payload.year_level = companySize || null;
        payload.education = website || null;
        payload.experience = companyPerks || null;
        payload.availability = hiringStatus || null;
      } else if (!isAdmin) {
        payload.bio = bio;
        payload.education = education;
        payload.course = course || null;
        payload.year_level = yearLevel || null;
        payload.experience = experience || null;
        payload.availability = availability || null;
      }

      const { error } = await supabase
        .from('profiles')
        .update(payload)
        .eq('id', user.id);

      if (error) throw error;

      await refreshProfile();
      setMessage('Profile saved!');
      setTimeout(() => setMessage(''), 2500);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (mode: PasswordChangeMode) => {
    setPasswordMessage(null);

    if (newPassword.length < 6) {
      setPasswordMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordMessage({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setChangingPassword(true);
    try {
      await changeMyPassword(newPassword, mode);
      setNewPassword('');
      setConfirmNewPassword('');

      if (mode === 'force_relogin') {
        navigate('/login', { state: { passwordChanged: true } });
      } else {
        setPasswordMessage({
          type: 'success',
          text: 'Password updated. You are still signed in.',
        });
        setTimeout(() => setPasswordMessage(null), 3500);
      }
    } catch (err: any) {
      setPasswordMessage({
        type: 'error',
        text: err.message || 'Failed to update password.',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {isAdmin ? <AdminSidebar /> : <Sidebar />}
      <main className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-2xl mx-auto">
          <div className="mb-4">
            <h1 className="text-2xl font-bold text-slate-800">
              {isEmployer ? 'Company Profile' : 'My Profile'}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {isEmployer 
                ? 'Update your company info, branding, and contact details' 
                : 'Update your info, picture, and portfolio'}
            </p>
          </div>

          {message && (
            <div className="mb-4 p-3 text-sm rounded-xl bg-green-50 text-green-700 border border-green-200">
              {message}
            </div>
          )}

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-4 mb-4 pb-4 border-b border-slate-100">
              <div className="relative">
                <Avatar url={avatarUrl} name={fullName || user?.email || null} size="md" />
                <label className="absolute -bottom-1 -right-1 bg-indigo-600 text-white p-1.5 rounded-full cursor-pointer hover:bg-indigo-700 transition shadow-lg">
                  <Camera size={12} />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800">
                  {fullName || (isEmployer ? 'Company Name' : 'Your Name')}
                </h2>
                <p className="text-sm text-slate-500 flex items-center gap-1 mt-1">
                  <Mail size={14} /> {user?.email}
                </p>
                {uploading && <p className="text-xs text-indigo-600 mt-2">Uploading...</p>}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {isEmployer ? <Building2 size={14} className="inline mr-1" /> : <UserIcon size={14} className="inline mr-1" />} 
                  {isEmployer ? 'Company Name' : 'Full Name'}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={isEmployer ? "Acme Corporation" : "Juan Dela Cruz"}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* ================= EMPLOYER SPECIFIC FIELDS ================= */}
              {isEmployer && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        <Briefcase size={14} className="inline mr-1" /> Industry
                      </label>
                      <input
                        type="text"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        placeholder="e.g. Information Technology"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        <Users size={14} className="inline mr-1" /> Company Size
                      </label>
                      <select
                        value={companySize}
                        onChange={(e) => setCompanySize(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">-- Select --</option>
                        <option value="1-10 employees">1-10 employees</option>
                        <option value="11-50 employees">11-50 employees</option>
                        <option value="51-200 employees">51-200 employees</option>
                        <option value="201-500 employees">201-500 employees</option>
                        <option value="500+ employees">500+ employees</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      <Globe size={14} className="inline mr-1" /> Website
                    </label>
                    <input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://www.yourcompany.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      <Clock size={14} className="inline mr-1" /> Hiring Status
                    </label>
                    <select
                      value={hiringStatus}
                      onChange={(e) => setHiringStatus(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">-- Select --</option>
                      <option value="Actively Hiring">Actively Hiring</option>
                      <option value="Always Accepting Applications">Always Accepting Applications</option>
                      <option value="Not Currently Hiring">Not Currently Hiring</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      <AlignLeft size={14} className="inline mr-1" /> About the Company
                    </label>
                    <textarea
                      value={aboutCompany}
                      onChange={(e) => setAboutCompany(e.target.value)}
                      placeholder="Tell candidates about your company's mission, culture, and values..."
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Perks & Benefits
                    </label>
                    <textarea
                      value={companyPerks}
                      onChange={(e) => setCompanyPerks(e.target.value)}
                      placeholder="e.g. Health Insurance, Flexible Hours, Remote Work..."
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>
                </>
              )}

              {/* ================= STUDENT SPECIFIC FIELDS ================= */}
              {!isEmployer && !isAdmin && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        <GraduationCap size={14} className="inline mr-1" /> Course / Program
                      </label>
                      <input
                        type="text"
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        placeholder="BS Computer Science"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        <Calendar size={14} className="inline mr-1" /> Year Level
                      </label>
                      <select
                        value={yearLevel}
                        onChange={(e) => setYearLevel(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        <option value="">-- Select --</option>
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                        <option value="5th Year">5th Year</option>
                        <option value="Graduate">Graduate</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      <GraduationCap size={14} className="inline mr-1" /> School / University
                    </label>
                    <input
                      type="text"
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      placeholder="University of XYZ"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      <Briefcase size={14} className="inline mr-1" /> Experience
                    </label>
                    <textarea
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      placeholder="List your internships, projects, part-time jobs, or org roles..."
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      <Clock size={14} className="inline mr-1" /> Availability
                    </label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">-- Select --</option>
                      <option value="Full-time (40 hrs/week)">Full-time (40 hrs/week)</option>
                      <option value="Part-time (20 hrs/week)">Part-time (20 hrs/week)</option>
                      <option value="Weekends only">Weekends only</option>
                      <option value="Summer 2026">Summer 2026</option>
                      <option value="Immediately available">Immediately available</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell us about yourself..."
                      rows={3}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>
                </>
              )}

              {/* Shared Contact Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    <Phone size={14} className="inline mr-1" /> Contact Number
                  </label>
                  <input
                    type="tel"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+63 912 345 6789"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    <Mail size={14} className="inline mr-1" /> Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="hr@yourcompany.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 py-2 text-sm rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold  transition-all disabled:opacity-50"
              >
                <Save size={18} />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>

            {/* Portfolio section (STUDENT ONLY) */}
            {!isEmployer && !isAdmin && (
              <div className="mt-5 pt-5 border-t border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                    <FileText size={18} className="text-indigo-600" /> Portfolio
                  </h3>
                  {portfolioName && (
                    <button
                      onClick={removePortfolio}
                      className="text-xs text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg flex items-center gap-1"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  )}
                </div>

                {!portfolioName ? (
                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition">
                    <Upload className="text-slate-400 mb-2" size={32} />
                    <p className="text-sm font-medium text-slate-700">
                      {parsing ? 'Parsing file...' : 'Upload PDF, DOCX, or TXT'}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Resume, CV, or portfolio document
                    </p>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt"
                      onChange={handlePortfolioUpload}
                      disabled={parsing}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="bg-indigo-100 p-2 rounded-lg">
                          <FileText className="text-indigo-600" size={20} />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-800">{portfolioName}</p>
                          <p className="text-xs text-slate-500">Parsed & ready to view</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowPortfolio(!showPortfolio)}
                        className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 px-3 py-2 rounded-lg"
                      >
                        <Eye size={16} />
                        {showPortfolio ? 'Hide' : 'View'}
                      </button>
                    </div>

                    {/* --- NEW DOCUMENT VIEWER --- */}
                    {showPortfolio && portfolioUrl && (
                      <div className="mt-3 bg-white rounded-lg p-2 border border-slate-200">
                        {portfolioUrl.toLowerCase().split('?')[0].endsWith('.pdf') ? (
                          <iframe 
                            src={`${portfolioUrl}#toolbar=0&navpanes=0`} 
                            className="w-full h-96 rounded-md" 
                            title="My Portfolio PDF"
                          />
                        ) : (
                          <iframe 
                            src={`https://docs.google.com/viewer?url=${encodeURIComponent(portfolioUrl)}&embedded=true`} 
                            className="w-full h-96 rounded-md" 
                            title="My Portfolio Document"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ===== Change Password Section ===== */}
            <div className="mt-5 pt-5 border-t border-slate-100">
              <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Lock size={18} className="text-indigo-600" /> Change Password
              </h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    minLength={6}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat new password"
                    minLength={6}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {passwordMessage && (
                  <div
                    className={`p-3 rounded-xl text-sm border ${
                      passwordMessage.type === 'error'
                        ? 'bg-red-50 text-red-600 border-red-200'
                        : 'bg-green-50 text-green-700 border-green-200'
                    }`}
                  >
                    {passwordMessage.text}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleChangePassword('stay_logged_in')}
                    disabled={
                      changingPassword || !newPassword || !confirmNewPassword
                    }
                    className="flex items-center justify-center gap-2 py-2 text-sm rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Lock size={18} />
                    {changingPassword ? 'Updating...' : 'Stay Logged In'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChangePassword('force_relogin')}
                    disabled={
                      changingPassword || !newPassword || !confirmNewPassword
                    }
                    className="flex items-center justify-center gap-2 py-2 text-sm rounded-xl border-2 border-slate-800 text-slate-800 font-semibold hover:bg-slate-800 hover:text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <LogOut size={18} />
                    {changingPassword ? 'Updating...' : 'Log In With New Password'}
                  </button>
                </div>

                <p className="text-xs text-slate-400 text-center">
                  "Stay Logged In" keeps your current session active.
                  "Log In With New Password" signs you out and takes you to the login page.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}