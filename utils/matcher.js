function calculateMatch(candidateSkills, jobSkillsString) {
  const jobSkills = jobSkillsString.toLowerCase().split(',').map(s => s.trim());
  const matched = candidateSkills.filter(skill => jobSkills.includes(skill));
  const percentage = (matched.length / jobSkills.length) * 100;
  return {
    matchPercentage: Math.round(percentage),
    matchedSkills: matched.join(', ')
  };
}

module.exports = { calculateMatch };