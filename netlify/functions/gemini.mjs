export default async (request) => {
  if (request.method !== 'POST') return Response.json({error:'POST required'}, {status:405});
  const key = Netlify.env.get('GEMINI_API_KEY') || process.env.GEMINI_API_KEY;
  if (!key) return Response.json({error:'GEMINI_API_KEY not configured'}, {status:500});
  let body;
  try { body = await request.json(); } catch { return Response.json({error:'Invalid JSON'}, {status:400}); }
  const { mode, idea, answers } = body || {};
  if (!['interview','brands'].includes(mode) || typeof idea !== 'string' || !idea.trim() || idea.length > 3000) return Response.json({error:'Invalid request'}, {status:400});
  const instruction = mode === 'interview'
    ? `You are a brand discovery consultant. Given an idea, return JSON object with "questions": array of 5 to 7 objects {"question":string,"options":array of 4 to 6 strings}. Include target audience, language, geography, style, differentiation. No markdown.`
    : `You are a brand strategist. Return JSON object with "brands": array of EXACTLY 10 distinct objects {"concept":string,"positioning":string,"audience":string,"names":array of EXACTLY 10 distinct brand names,"tagline":string}. Names are suggestions only, not availability verified. No markdown.`;
  const prompt = `${instruction}\nIdea: ${idea}\nAnswers: ${JSON.stringify(answers||{})}`;
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',temperature:0.8}})
    });
    const data = await res.json();
    if (!res.ok) return Response.json({error:'AI provider request failed', detail:data.error?.message||'Check model access or quota'}, {status:502});
    const text=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
    if (!text) return Response.json({error:'No AI response'}, {status:502});
    return Response.json(JSON.parse(text));
  } catch { return Response.json({error:'Unable to process AI response'}, {status:502}); }
};
