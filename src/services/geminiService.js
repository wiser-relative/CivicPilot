const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_API_KEY = 'AQ.Ab8RN6Lhv1WYbxQYo1jbpU-bBVsyjQEMz2sGJgaOsGzg8xqVDA';

// Free-tier multimodal Gemini models suited for fast vision + structured reasoning
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

const REPORT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    isCivicIssue: { type: 'BOOLEAN' },
    issueTitle: { type: 'STRING' },
    category: {
      type: 'STRING',
      enum: ['roads', 'lighting', 'sanitation', 'parks', 'water', 'other'],
    },
    categoryLabel: { type: 'STRING' },
    severity: {
      type: 'STRING',
      enum: ['Low', 'Medium', 'High', 'Critical'],
    },
    confidencePercent: { type: 'INTEGER' },
    visualFindings: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    department: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        division: { type: 'STRING' },
        suggestedEmail: { type: 'STRING' },
        escalationChannel: { type: 'STRING' },
        routingReason: { type: 'STRING' },
        secondaryDepartment: { type: 'STRING' },
      },
      required: [
        'name',
        'division',
        'suggestedEmail',
        'escalationChannel',
        'routingReason',
        'secondaryDepartment',
      ],
    },
    email: {
      type: 'OBJECT',
      properties: {
        subject: { type: 'STRING' },
        body: { type: 'STRING' },
      },
      required: ['subject', 'body'],
    },
  },
  required: [
    'isCivicIssue',
    'issueTitle',
    'category',
    'categoryLabel',
    'severity',
    'confidencePercent',
    'visualFindings',
    'department',
    'email',
  ],
};

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({
        base64,
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function prepareImageForGemini(file) {
  const MAX_DIMENSION = 1280;

  if (typeof window === 'undefined' || !file.type.startsWith('image/')) {
    return readFileAsBase64(file);
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image decode failed'));
      image.src = objectUrl;
    });

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
    const targetWidth = Math.max(1, Math.round(img.width * scale));
    const targetHeight = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    URL.revokeObjectURL(objectUrl);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    return {
      base64: dataUrl.split(',')[1],
      mimeType: 'image/jpeg',
    };
  } catch {
    return readFileAsBase64(file);
  }
}

function buildSystemPrompt() {
  return [
    'You are CivicPilot, a municipal civic intake specialist that inspects citizen-submitted street photos and location context to route public service complaints accurately.',
    '',
    'Your responsibilities:',
    '1. Examine the uploaded image carefully and combine it with the citizen-provided details.',
    '2. Determine whether the image depicts a genuine public/civic infrastructure, safety, sanitation, lighting, parks, or drainage issue (set isCivicIssue accordingly). If it does not depict a civic issue, still fill all fields thoughtfully and note clearly in visualFindings and email that no public infrastructure issue was clearly detected.',
    '3. Select the single best municipal category among: roads, lighting, sanitation, parks, water, other, and provide a clean human-readable categoryLabel.',
    '4. Identify the best municipal department and specific division to handle the issue:',
    '   - IMPORTANT: If the citizen provided a "Manually Specified Department", prioritize routing the report directly to that exact department/office. Set department.name and department.division to match it, determine the most accurate official department.suggestedEmail for that specific department and city (or use the exact email if the citizen included one), and note in routingReason that the report is directed to the citizen-specified department.',
    '   - Otherwise, tailor department names and suggestedEmail realistically to the provided city/municipality when supplied (or use standard municipal Public Works / Transportation / Parks / Water / Sanitation naming if no city is provided), and explain clearly in routingReason (1 concise sentence) why this department is the right recipient.',
    '   - Provide a secondaryDepartment if coordination is helpful (or "None" if single-department).',
    '5. List 2 to 3 crisp, concise visualFindings (each under 14 words) describing what is visible in the photo.',
    '6. Draft a clean, highly readable complaint letter:',
    '   - Never mention AI, automated models, algorithms, confidence scores, or APIs in the subject or body.',
    '   - If a Manually Specified Department was provided, address the greeting and letter appropriately to that specific department.',
    '   - email.subject: Specific, polite, actionable (include issue type and location if available).',
    '   - email.body: Clean, well-spaced, polite, and easy to scan (~95-135 words).',
    '   - Format email.body with blank lines (\\n\\n) separating short sections: (1) Greeting, (2) 2-sentence summary of the issue and exact location, (3) 2-sentence impact & inspection request, and (4) Clean multi-line sign-off using the reporter name (or "Concerned Resident") and optional contact email if given.',
  ].join('\n');
}

function buildUserPrompt(details) {
  const safeLocation =
    details.geo?.formattedAddress?.trim() ||
    details.location?.trim() ||
    'Not specified (infer from photo if visible)';
  const safeCity =
    details.city?.trim() ||
    details.geo?.city?.trim() ||
    'Local Municipality';
  const safeDescription = details.description?.trim() || 'No additional written description provided.';
  const safeManualDepartment = details.manualDepartment?.trim();
  const safeUrgency = details.urgencyHint || 'Auto';
  const safeReporter = details.reporterName?.trim() || 'Concerned Resident';
  const safeContact = details.reporterEmail?.trim() || 'Not provided';

  const lines = [
    'Analyze the attached photo together with the citizen report context below and return the structured JSON report.',
    '',
    'CITIZEN REPORT CONTEXT:',
    `- City / Municipality: ${safeCity}`,
    `- Location / Street / Landmark: ${safeLocation}`,
  ];

  if (typeof details.geo?.lat === 'number' && typeof details.geo?.lng === 'number') {
    lines.push(
      `- Pinned Coordinates: ${details.geo.lat.toFixed(5)}, ${details.geo.lng.toFixed(5)} (${details.geo.confirmed ? 'User-confirmed pin' : `Source: ${details.geo.source || 'map'}`})`
    );
  }

  if (safeManualDepartment) {
    lines.push(`- Manually Specified Department: ${safeManualDepartment}`);
  }

  lines.push(
    `- Citizen Description: ${safeDescription}`,
    `- Urgency Preference: ${safeUrgency}`,
    `- Reporter Name: ${safeReporter}`,
    `- Reporter Contact: ${safeContact}`,
  );

  return lines.join('\n');
}

async function callGeminiModel({ model, apiKey, imagePayload, details }) {
  const endpoint = `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: buildSystemPrompt() }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: buildUserPrompt(details) },
            {
              inlineData: {
                mimeType: imagePayload.mimeType,
                data: imagePayload.base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: REPORT_RESPONSE_SCHEMA,
      },
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(
      'Unable to review your report right now. Please try again in a moment.'
    );
    err.status = response.status;
    throw err;
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Could not generate the report draft. Please try again.');
  }

  return JSON.parse(rawText);
}

export async function analyzeCivicIssue({ file, details }) {
  const apiKey = GEMINI_API_KEY.trim();
  if (!apiKey) {
    throw new Error(
      'Report processing service is currently unavailable. Please try again later.'
    );
  }

  if (!file) {
    throw new Error('Please upload a photo before continuing.');
  }

  const imagePayload = await prepareImageForGemini(file);

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      return await callGeminiModel({ model, apiKey, imagePayload, details });
    } catch (error) {
      lastError = error;
      const shouldRetryFallback = error.status === 429 || error.status === 503;
      if (!shouldRetryFallback) {
        throw error;
      }
    }
  }

  throw lastError || new Error('Unable to review the uploaded photo right now. Please try again.');
}
