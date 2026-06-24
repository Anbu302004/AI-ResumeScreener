const mammoth = require('mammoth');
const fs = require('fs');
const PDFParser = require('pdf2json');

const SKILLS_LIST = [
  'javascript', 'python', 'java', 'react', 'node.js', 'nodejs',
  'express', 'mysql', 'mongodb', 'html', 'css', 'php', 'c++', 'c#',
  'spring boot', 'django', 'flask', 'angular', 'vue', 'typescript',
  'docker', 'git', 'aws', 'rest api', 'sql', 'linux', 'kotlin',
  'android', 'machine learning', 'data science', 'tensorflow'
];

function extractTextFromPDF(filePath) {
  return new Promise((resolve, reject) => {
    const parser = new PDFParser();

    parser.on('pdfParser_dataReady', (data) => {
      const text = data.Pages.map(page =>
        page.Texts.map(t => {
          try {
            return decodeURIComponent(t.R.map(r => r.T).join(''));
          } catch {
            return t.R.map(r => r.T).join('');
          }
        }).join(' ')
      ).join('\n');
      resolve(text);
    });

    parser.on('pdfParser_dataError', (err) => {
      reject(err);
    });

    parser.loadPDF(filePath);
  });
}

async function extractText(filePath, mimeType) {
  if (mimeType === 'application/pdf') {
    return await extractTextFromPDF(filePath);
  } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const buffer = fs.readFileSync(filePath);
    const data = await mammoth.extractRawValue({ buffer });
    return data.value;
  } else {
    throw new Error('Unsupported file type');
  }
}

function extractSkills(text) {
  const lower = text.toLowerCase();
  return SKILLS_LIST.filter(skill => lower.includes(skill));
}

module.exports = { extractText, extractSkills };