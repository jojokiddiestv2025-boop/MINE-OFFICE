import express from 'express';
import cors from 'cors';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Initialize Gemini with API Key from environment (Server-side)
const apiKey = process.env.API_KEY;
if (!apiKey) {
  console.warn("Warning: process.env.API_KEY is not set. AI features will fail.");
}
const ai = new GoogleGenAI({ apiKey: apiKey || '' });

app.post('/api/generate-data', async (req, res) => {
  try {
    const { count, currency, context } = req.body;
    
    const prompt = `Generate ${count} realistic salary records for a "${context}" where the currency is ${currency}. 
    Include realistic base salaries for ${currency} considering the context.
    Roles should be relevant to the business type (e.g., if Tech: Developer, PM; if Hospital: Nurse, Doctor).
    Department should correspond to functions.
    Return ONLY a JSON array.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              role: { type: Type.STRING },
              department: { type: Type.STRING },
              baseSalary: { type: Type.NUMBER },
              bonus: { type: Type.NUMBER },
              taxRate: { type: Type.NUMBER },
              deductions: { type: Type.NUMBER },
            },
            required: ["name", "role", "department", "baseSalary", "bonus", "taxRate", "deductions"]
          }
        }
      }
    });

    res.json(JSON.parse(response.text));
  } catch (error) {
    console.error('Error generating data:', error);
    res.status(500).json({ error: 'Failed to generate data' });
  }
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { selectedEmployees, currency } = req.body;
    const dataString = JSON.stringify(selectedEmployees);
    
    const prompt = `Analyze this payroll data (Currency: ${currency}) and provide 3 key insights regarding pay scales, budget allocation, or anomalies. Keep it brief. Data: ${dataString}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (error) {
    console.error('Error analyzing data:', error);
    res.status(500).json({ error: 'Failed to analyze data' });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { history, message, dataContext, currency } = req.body;

    // Summarize data context
    const dataString = dataContext.map(e => 
      `${e.name} (${e.role}, ${e.department}): Base ${currency} ${e.baseSalary}, Bonus ${currency} ${e.bonus}, Net ${currency} ${e.netPay}`
    ).join('\n');

    const systemInstruction = `You are an intelligent data assistant for "Mine Office", a payroll management app.
    The current currency setting is ${currency}. Ensure all monetary values in your answers are formatted with ${currency}.
    You have access to the current staff data below.
    When answering, analyze the data provided. Be concise, professional, and helpful.
    
    CURRENT STAFF DATA:
    ${dataString}
    `;

    const chat = ai.chats.create({
      model: 'gemini-3-pro-preview',
      history: history,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    const result = await chat.sendMessageStream({ message });
    
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Transfer-Encoding', 'chunked');

    for await (const chunk of result) {
      const text = chunk.text || '';
      if (text) {
        res.write(text);
      }
    }
    res.end();

  } catch (error) {
    console.error('Error in chat:', error);
    if (!res.headersSent) {
      res.status(500).send("Error processing chat request");
    } else {
      res.end();
    }
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Mine Office Server running on http://localhost:${PORT}`);
});