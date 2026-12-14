import type { JobWithSkills, UserSkill, MatchedJob } from '../types';

export function calculateMatchScore(
  job: JobWithSkills,
  userSkills: UserSkill[]
): { score: number; matched: any[]; missing: any[] } {
  // Map by Name -> { proficiency, verified }
  const userSkillMap = new Map<string, { proficiency: number; verified: boolean }>();
  
  userSkills.forEach((us) => {
    if (us.skills) {
      userSkillMap.set(us.skills.name, { 
        proficiency: us.proficiency, 
        verified: us.verified || false 
      });
    }
  });

  let score = 0;
  let maxScore = 0;
  const matched: { name: string; userLevel: number; requiredWeight: number; verified: boolean }[] = [];
  const missing: { name: string; requiredWeight: number }[] = [];

  job.job_skills.forEach((js) => {
    const skillName = js.skills.name;
    const weight = js.weight;
    maxScore += weight;

    const userRecord = userSkillMap.get(skillName);

    if (userRecord) {
      score += weight * (userRecord.proficiency / 5);
      matched.push({ 
        name: skillName, 
        userLevel: userRecord.proficiency, 
        requiredWeight: weight,
        verified: userRecord.verified // <-- Pass verified status here
      });
    } else {
      missing.push({ name: skillName, requiredWeight: weight });
    }
  });

  const finalScore = maxScore === 0 ? 0 : Math.round((score / maxScore) * 100);
  return { score: finalScore, matched, missing };
}

export function rankJobs(jobs: JobWithSkills[], userSkills: UserSkill[]): MatchedJob[] {
  return jobs
    .map((job) => {
      const { score, matched, missing } = calculateMatchScore(job, userSkills);
      return {
        ...job,
        matchScore: score,
        matchedSkills: matched,
        missingSkills: missing,
        userSkills,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}