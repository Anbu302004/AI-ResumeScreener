const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db/connection');
const { extractText, extractSkills } = require('../utils/parser');
const { matchWithAI } = require('../utils/gemini');

// ── Multer config ──────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + file.originalname;
    cb(null, unique);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX files are allowed'));
    }
  }
});

// ── Test route ─────────────────────────────────────────
router.get('/test', (req, res) => {
  res.json({ message: 'API is working' });
});

// ── Upload + Match route ───────────────────────────────
router.post('/upload', upload.single('resume'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    const rawText = await extractText(file.path, file.mimetype);
    const extractedSkills = extractSkills(rawText);
    const userId = req.body.userId;

    // Check if same resume already exists for this user
    const [existing] = await db.promise().query(
      'SELECT * FROM candidates WHERE user_id = ? AND file_name = ? ORDER BY uploaded_at DESC LIMIT 1',
      [userId, file.originalname]
    );

    let candidateId;

    if (existing.length > 0) {
      // Same resume found — reuse
      candidateId = existing[0].candidate_id;
      console.log('Resume already exists, reusing ID:', candidateId);
    } else {
      // New resume — insert
      const [candidateResult] = await db.promise().query(
        `INSERT INTO candidates (user_id, file_name, file_path, raw_text, extracted_skills)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, file.originalname, file.path, rawText, extractedSkills.join(', ')]
      );
      candidateId = candidateResult.insertId;
      console.log('New resume saved, ID:', candidateId);
    }

    const [jobs] = await db.promise().query('SELECT * FROM job_descriptions');

    if (jobs.length === 0) {
      return res.status(200).json({
        message: 'Resume uploaded but no jobs found',
        extractedSkills
      });
    }

    const results = [];
    for (const job of jobs) {
      // Check if match already exists
      const [existingMatch] = await db.promise().query(
        'SELECT * FROM match_results WHERE candidate_id = ? AND job_id = ?',
        [candidateId, job.job_id]
      );

      let matchPercentage, matchedSkills, reason;

      if (existingMatch.length > 0) {
        // Reuse existing match
        matchPercentage = existingMatch[0].match_percentage;
        matchedSkills = existingMatch[0].matched_skills;
        reason = 'Previously analyzed result';
      } else {
        // New AI match
        const aiResult = await matchWithAI(
          rawText,
          job.title,
          job.description,
          job.required_skills
        );
        matchPercentage = aiResult.matchPercentage;
        matchedSkills = aiResult.matchedSkills;
        reason = aiResult.reason;

        await db.promise().query(
          `INSERT INTO match_results (candidate_id, job_id, match_percentage, matched_skills)
           VALUES (?, ?, ?, ?)`,
          [candidateId, job.job_id, matchPercentage, matchedSkills]
        );
      }

      results.push({ jobTitle: job.title, matchPercentage, matchedSkills, reason });
    }

    results.sort((a, b) => b.matchPercentage - a.matchPercentage);

    res.json({
      candidateId,
      extractedSkills,
      results,
      topRecommendation: results[0],
      aiPowered: true
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ── Get latest resume by user ──────────────────────────
router.get('/latest-resume/:userId', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM candidates WHERE user_id = ? ORDER BY uploaded_at DESC LIMIT 1`,
      [req.params.userId]
    );
    if (rows.length > 0) {
      res.json({ found: true, candidate: rows[0] });
    } else {
      res.json({ found: false });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Reanalyze existing resume ──────────────────────────
router.post('/reanalyze/:candidateId', async (req, res) => {
  try {
    const { candidateId } = req.params;

    const [candidates] = await db.promise().query(
      'SELECT * FROM candidates WHERE candidate_id = ?',
      [candidateId]
    );
    if (candidates.length === 0) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    const candidate = candidates[0];
    const extractedSkills = candidate.extracted_skills
      ? candidate.extracted_skills.split(', ')
      : [];

    const [jobs] = await db.promise().query('SELECT * FROM job_descriptions');
    const [existingMatches] = await db.promise().query(
      'SELECT * FROM match_results WHERE candidate_id = ?',
      [candidateId]
    );

    if (existingMatches.length > 0) {
      const results = [];
      for (const match of existingMatches) {
        const job = jobs.find(j => j.job_id === match.job_id);
        if (job) {
          results.push({
            jobTitle: job.title,
            matchPercentage: match.match_percentage,
            matchedSkills: match.matched_skills,
            reason: 'Previously analyzed result'
          });
        }
      }
      results.sort((a, b) => b.matchPercentage - a.matchPercentage);
      return res.json({
        candidateId,
        extractedSkills,
        results,
        topRecommendation: results[0],
        reused: true
      });
    }

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ── Get previous resumes by user ───────────────────────
router.get('/my-resumes/:userId', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM candidates WHERE user_id = ? ORDER BY uploaded_at DESC',
      [req.params.userId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Register ───────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const [existing] = await db.promise().query(
      'SELECT * FROM users WHERE email = ?', [email]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    const [result] = await db.promise().query(
      'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
      [name, email, password]
    );
    res.json({ message: 'Registered successfully', userId: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Login ──────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM users WHERE email = ? AND password = ?',
      [email, password]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.json({ message: 'Login successful', userId: rows[0].user_id, name: rows[0].name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;