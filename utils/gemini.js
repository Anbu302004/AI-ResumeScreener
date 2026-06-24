require('dotenv').config();

async function matchWithAI(resumeText, jobTitle, jobDescription, requiredSkills) {
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
       model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'user',
            content: `You are a recruitment expert. Analyze the resumre and job description below.

JOB TITLE: ${jobTitle}
REQUIRED SKILLS: ${requiredSkills}
JOB DESCRIPTION: ${jobDescription}

RESUME TEXT:
${resumeText.substring(0, 500)}

Reply ONLY in this JSON format, nothing else:
{
  "matchPercentage": 85,
  "matchedSkills": "react, javascript, mysql",
  "reason": "Candidate has strong frontend skills matching the role"
}`
          }
        ],
        temperature: 0.3
      })
    });

    const data = await response.json();
    console.log('Groq response:', JSON.stringify(data).substring(0, 200));
    const text = data.choices[0].message.content;
    const clean = text.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);

  } catch (err) {
    console.log('Groq error:', err.message);
    console.log('Fallback for:', jobTitle);
    const jobSkills = requiredSkills.toLowerCase().split(',').map(s => s.trim());
    const resumeLower = resumeText.toLowerCase();
    const matched = jobSkills.filter(skill => resumeLower.includes(skill));
    const percentage = Math.round((matched.length / jobSkills.length) * 100);
    return {
      matchPercentage: percentage,
      matchedSkills: matched.join(', '),
      reason: 'Matched based on keyword analysis'
    };
  }
}

module.exports = { matchWithAI };