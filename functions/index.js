const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const OpenAI = require("openai");
const cors = require('cors')({ origin: true });
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const openAiKey = defineSecret('OPENAI_API_KEY');

async function getUserStylePrompt(userId) {
  if (!userId) return "";
  try {
    const userSnap = await db.collection('users').doc(userId).get();
    if (userSnap.exists) {
      const style = userSnap.data().styleProfile;
      if (style && style.signature) {
        const { tone, style: writingStyle, themes } = style.signature;
        return `\n\n[USER PERSONAL STYLE INSTRUCTIONS]\nSubtly incorporate the author's personal writing style. Tone: ${(tone||[]).join(', ')}. Style: ${(writingStyle||[]).join(', ')}. Common themes: ${(themes||[]).join(', ')}. Match this vibe naturally without breaking the requested form.`;
      }
    }
  } catch(e) { console.error("Error fetching user style:", e); }
  return "";
}

exports.generatePoemContent = onRequest({ secrets: [openAiKey] }, (req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

    try {
      const openai = new OpenAI({ apiKey: openAiKey.value() });
      const { prompt, type, mode, userId } = req.body;
      let finalPrompt = prompt;

      if (mode === 'extract') {
        const extraction = await openai.chat.completions.create({
          model: "gpt-5.2",
          messages: [
            { role: "system", content: "Analyze the provided poem and extract its core theme in one sentence." },
            { role: "user", content: `Poem:\n${prompt}` }
          ]
        });
        finalPrompt = extraction.choices[0].message.content;
      }

      let structuralGuide = "";
      if (type === "Haiku") structuralGuide = "Strictly follow the 5-7-5 syllable structure.";
      else if (type === "Sonnet") structuralGuide = "Write a Shakespearean sonnet (14 lines, iambic pentameter, ABAB CDCD EFEF GG).";
      else if (type === "Villanelle") structuralGuide = "Write a Villanelle (19 lines, 5 tercets + 1 quatrain).";
      else structuralGuide = "No fixed structure, focus on rhythm.";

      const stylePrompt = await getUserStylePrompt(userId);

      const completion = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          { role: "system", content: "You are a poet. Output ONLY the poem content." + stylePrompt },
          { role: "user", content: `Write a ${type} about "${finalPrompt}". ${structuralGuide}` }
        ],
      });

      res.status(200).json({ result: completion.choices[0].message.content, extractedTopic: finalPrompt });
    } catch (error) {
      console.error("OpenAI Error:", error);
      res.status(500).json({ error: error.message });
    }
  });
});

exports.updateUserStyle = onRequest({ secrets: [openAiKey] }, (req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

    try {
      const { poemContent, userId } = req.body;
      if (!poemContent || !userId) return res.status(400).json({ error: "Missing info" });

      const openai = new OpenAI({ apiKey: openAiKey.value() });
      const userRef = db.collection('users').doc(userId);

      const analysis = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `Analyze the poem and update the user's style profile.
                        Return ONLY valid JSON with this EXACT structure:
                        {
                            "signature": { 
                                "tone": ["string"], 
                                "voice": "string", 
                                "style": ["string"], 
                                "themes": ["string"] 
                            },
                            "formatting": { "avgLineLength": number, "punctuation": { "commaRate": number } },
                            "lexicon": { "topTokens": ["string"], "imageryDomains": ["string"] }
                        }
                        
                        CRITICAL INSTRUCTIONS:
                        1. Even if this is the only poem, you MUST infer the poet's style and themes.
                        2. Do NOT return empty arrays. Provide at least 2-3 tags for 'tone', 'style', and 'themes'.
                        3. Use concrete adjectives for tone/style (e.g., Melancholic, Vivid, Minimalist).
                        4. Extract concrete themes (e.g., Nature, Love, Time).
                        `
          },
          { role: "user", content: poemContent }
        ]
      });

      let newStyle;
      try {
        newStyle = JSON.parse(analysis.choices[0].message.content);
      } catch (e) {
        return res.status(200).json({ success: false, message: "Failed to parse AI response" });
      }

      await userRef.set({ styleProfile: newStyle }, { merge: true });
      res.status(200).json({ success: true, style: newStyle });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

exports.generateReading = onRequest({ secrets: [openAiKey] }, (req, res) => {
  cors(req, res, async () => {
    try {
      const openai = new OpenAI({ apiKey: openAiKey.value() });
      const { text } = req.body;
      const mp3 = await openai.audio.speech.create({ model: "tts-1", voice: "onyx", input: text });
      const buffer = Buffer.from(await mp3.arrayBuffer());
      res.set('Content-Type', 'audio/mpeg');
      res.send(buffer);
    } catch (error) { res.status(500).send(error.message); }
  });
});

exports.aiPoemAssistant = onRequest({ secrets: [openAiKey] }, (req, res) => {
  cors(req, res, async () => {
    if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

    const { action, text, context, type, scope, targetSyllables, villanConstraint, sonnetConstraint, lineIndex, userId } = req.body;
    const openai = new OpenAI({ apiKey: openAiKey.value() });

    let systemPrompt = "You are a poetic assistant. ";
    let userPrompt = "";

    if (action === 'synonym') {
      systemPrompt = "You are a thesaurus. Provide 5 synonyms. Output ONLY words separated by commas.";
      userPrompt = `Word: "${text}". Context: "${context}"`;
    }
    else if (action === 'suggest') {
      const stylePrompt = await getUserStylePrompt(userId);
      systemPrompt += `You are helping write a ${type} poem. Follow the strict rules of this form.`;
      systemPrompt += stylePrompt;

      if (scope === 'word') {
        systemPrompt += " Output exactly ONE single word that naturally follows the text.";
        if (type === 'Haiku' && targetSyllables) {
             systemPrompt += ` STRICT CONSTRAINT: The word MUST fit into a line that needs exactly ${targetSyllables} syllables total.`;
        }
        userPrompt = `Current text: "${context}". Suggest the next word.`;

      } else if (scope === 'line') {
        systemPrompt += " Output exactly ONE single line of poetry.";
        
        if (type === 'Haiku' && targetSyllables) {
             systemPrompt += ` CRITICAL RULE: You are writing Line ${lineIndex + 1}. The output line MUST have EXACTLY ${targetSyllables} syllables.`;
        }
        
        if (type === 'Villanelle' && villanConstraint) {
            if (villanConstraint.type === 'repeat') {
                systemPrompt += ` CRITICAL: This line is a Refrain (${villanConstraint.refrainType}). You MUST output exactly this text: "${villanConstraint.contentToMatch}"`;
                userPrompt = `Output the required refrain: "${villanConstraint.contentToMatch}"`;
            } else if (villanConstraint.type === 'rhyme') {
                systemPrompt += ` This line must end with a word that rhymes with "${villanConstraint.rhymeTarget}".`;
            }
        }
        
        if (type === 'Sonnet') {
            systemPrompt += " Use iambic pentameter (10 syllables, da-DUM da-DUM...).";
            if (sonnetConstraint && sonnetConstraint.type === 'rhyme') {
                systemPrompt += ` CRITICAL: The line MUST end with a word that rhymes with "${sonnetConstraint.rhymeTarget}" (Scheme: ${sonnetConstraint.scheme}).`;
            }
        }
        
        if (!userPrompt) userPrompt = `Current poem context:\n${context}\n\nTask: Write the next line.`;
      
      } else if (scope === 'stanza') {
        systemPrompt += " Output a full stanza. Use real line breaks.";
        
        if (type === 'Sonnet') {
            const currentLine = lineIndex || 0;
            if (currentLine >= 12) {
                systemPrompt += " Write the final rhyming couplet (GG). Two lines that rhyme with each other.";
            } else {
                systemPrompt += " Write a Quatrain (4 lines) with an ABAB rhyme scheme. Using iambic pentameter.";
            }
        } else {
            systemPrompt += " Write 3-4 lines that fit the flow.";
        }

        userPrompt = `Current poem: "${context}". Write the next stanza.`;
      }
    }
    else if (action === 'grade') {
      systemPrompt = `You are a thoughtful but STRICT poetry critic.
      Your task is to provide a balanced evaluation of the user's poem, weighing both "Structural Integrity" and "Literary Depth" equally.

      SCORING GUIDELINES (STRICT):
      - Do not inflate scores. Be critical.
      - 9-10: Professional masterpiece. Perfect structure and moving imagery.
      - 7-8: Good solid poem. Minor structural flaws or slightly cliché imagery.
      - 5-6: Average. Meets basic requirements but lacks depth or has structural errors.
      - Below 5: Major structural failures or incoherent content.

      EVALUATION CRITERIA:
      1. Structural Rules (Form):
         - Sonnet: Check for 14 lines and rhyme scheme.
         - Haiku: Check for 5-7-5 syllables.
         - Villanelle: Check for 19 lines and refrains.
         *NOTE: If the structure is imperfect but the poem is beautiful, do not punish the score too harshly. Acknowledge the error but praise the effort.*

      2. Literary Depth (Feeling):
         - Analyze imagery, metaphor, emotion, and word choice.
         - Does the poem evoke a strong feeling? Is the language creative?
         - A poem with perfect structure but no soul should score lower than a poem with a slight structural error but deep emotional resonance.

      OUTPUT FORMAT:
      Return ONLY a JSON object with this structure: 
      { 
        "score": number (0-10, allow decimals like 8.5), 
        "feedback": "string (Provide a rich literary analysis. Mention structural hits/misses, but focus on the poem's meaning, imagery, and emotional impact.)", 
        "suggestions": "string (Specific actionable advice on both form and content)" 
      }`;
      userPrompt = `Poem Type: ${type}\n\nContent:\n"${text}"\n\nProvide a comprehensive critique balancing structure and literary interpretation. Be strict with scoring.`;
    }

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ]
      });

      const result = completion.choices[0].message.content;
      
      if (action === 'grade') {
        try { res.status(200).json(JSON.parse(result)); } 
        catch (e) { res.status(200).json({ score: "-", feedback: result, suggestions: [] }); }
      } else {
        let cleanResult = result.replace(/^"|"$/g, '');
        cleanResult = cleanResult.replace(/\\n/g, '\n');
        res.status(200).json({ result: cleanResult });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});