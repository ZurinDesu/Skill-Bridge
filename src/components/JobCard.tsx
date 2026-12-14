import { MapPin, Building2, Briefcase, CheckCircle2, XCircle, TrendingUp, BadgeCheck, Lock, Users } from 'lucide-react';
import type { MatchedJob } from '../types';

interface JobCardProps {
  job: MatchedJob;
  applied: boolean;
  onApply: (jobId: string) => void;
  highlighted?: boolean;
}

export function JobCard({ job, applied, onApply, highlighted }: JobCardProps) {
  const scoreColor =
    job.matchScore >= 70
      ? 'text-green-600 bg-green-50'
      : job.matchScore >= 40
      ? 'text-amber-600 bg-amber-50'
      : 'text-red-500 bg-red-50';

  const minRate = job.min_match_rate ?? 0;
  const belowRate = job.matchScore < minRate;
  const canApply = !applied && !belowRate;

  return (
    <div
      id={`job-${job.id}`}
      className={`bg-white rounded-2xl p-6 border shadow-sm hover:shadow-md transition-all ${
        highlighted ? 'border-indigo-500 ring-4 ring-indigo-100' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex-1">
          <h3 className="font-bold text-lg text-slate-800">{job.title}</h3>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-slate-500">
            <span className="flex items-center gap-1">
              <Building2 size={14} /> {job.company}
            </span>
            <span className="flex items-center gap-1">
              <MapPin size={14} /> {job.location}
            </span>
            <span className="flex items-center gap-1">
              <Briefcase size={14} /> {job.type}
            </span>
          </div>
        </div>

        <div className={`px-3 py-2 rounded-xl text-center ${scoreColor}`}>
          <div className="flex items-center gap-1 font-bold text-xl">
            <TrendingUp size={16} />
            {job.matchScore}%
          </div>
          <p className="text-[10px] uppercase tracking-wider font-semibold">Match</p>
        </div>
      </div>

      {job.description && (
        <p className="text-sm text-slate-600 mb-4 line-clamp-2">{job.description}</p>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        <span
          className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
            belowRate ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600'
          }`}
        >
          <Lock size={12} /> Requires {minRate}% match
        </span>
        {(job.positions ?? 1) > 0 && (
          <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            <Users size={12} /> {job.positions ?? 1} position{(job.positions ?? 1) > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {job.salary && (
        <p className="text-sm font-semibold text-indigo-600 mb-4">{job.salary}</p>
      )}

      <div className="mb-4">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
          Job Location
        </p>
        <div className="rounded-xl overflow-hidden border border-slate-200 h-36 bg-slate-100 relative">
          <iframe
            title={`Map for ${job.location}`}
            width="100%"
            height="100%"
            frameBorder="0"
            style={{ border: 0 }}
            src={`https://maps.google.com/maps?q=${job.workplace_latitude != null && job.workplace_longitude != null
              ? `${job.workplace_latitude},${job.workplace_longitude}`
              : encodeURIComponent(job.workplace_address || job.location)}&t=&z=16&ie=UTF8&iwloc=&output=embed`}
            allowFullScreen
            loading="lazy"
          />
          <div className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-sm px-3 py-1.5 text-xs font-medium text-slate-700 flex items-center gap-1 border-t border-slate-200">
            <MapPin size={12} className="text-indigo-600 flex-shrink-0" />
            <span className="truncate">{job.workplace_address || job.location}</span>
          </div>
        </div>
      </div>

      <div className="mb-4">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
          Your Matched Skills
        </p>
        <div className="flex flex-wrap gap-1.5">
          {job.matchedSkills.length > 0 ? (
            job.matchedSkills.map((s) => {
              // Check if this specific skill is verified in the user's profile
              const isVerified = job.userSkills?.find(
                (us) => us.skills?.name === s.name
              )?.verified;
              
              return (
                <span
                  key={s.name}
                  className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${
                    isVerified 
                      ? 'bg-blue-50 text-blue-700 border border-blue-200' 
                      : 'bg-green-50 text-green-700'
                  }`}
                >
                  {isVerified ? (
                    <BadgeCheck size={12} className="text-blue-600" />
                  ) : (
                    <CheckCircle2 size={12} />
                  )}
                  {s.name}
                  {isVerified && <span className="text-[10px] ml-1 opacity-70">Verified</span>}
                </span>
              );
            })
          ) : (
            <span className="text-xs text-slate-400">No matching skills yet</span>
          )}
        </div>
      </div>

      {job.missingSkills.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Skills to Learn
          </p>
          <div className="flex flex-wrap gap-1.5">
            {job.missingSkills.map((s) => (
              <span
                key={s.name}
                className="flex items-center gap-1 text-xs bg-red-50 text-red-600 px-2.5 py-1 rounded-full font-medium"
              >
                <XCircle size={12} />
                {s.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {belowRate && !applied && (
        <p className="text-xs text-red-600 mb-2">
          Your match is {job.matchScore}%. You need at least {minRate}% to apply. Add or improve
          the skills listed above to unlock this job.
        </p>
      )}

      <button
        onClick={() => canApply && onApply(job.id)}
        disabled={!canApply}
        className={`w-full py-3 rounded-xl font-medium transition-all ${
          !canApply
            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
            : 'bg-indigo-600 hover:bg-indigo-700 text-white '
        }`}
      >
        {applied ? '✓ Applied' : belowRate ? `🔒 Need ${minRate}% to apply` : 'Apply Now'}
      </button>
    </div>
  );
}