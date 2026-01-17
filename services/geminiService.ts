import { Employee } from "../types";

/**
 * Generates synthetic salary data by calling the backend API.
 */
export const generateSalaryData = async (count: number, currency: string, context: string = "Corporate Office"): Promise<Partial<Employee>[]> => {
  try {
    const response = await fetch('/api/generate-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count, currency, context })
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.statusText}`);
    }

    return await response.json();
  } catch (e) {
    console.error("Failed to generate data:", e);
    throw e;
  }
};

/**
 * Chat with the AI using the backend API.
 * Returns an async iterable to mimic the behavior of the direct Gemini SDK stream.
 */
export const chatWithData = async (
  history: { role: string; parts: { text: string }[] }[],
  message: string,
  dataContext: Employee[],
  currency: string
) => {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ history, message, dataContext, currency })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Chat server error (${response.status}): ${errorText}`);
  }

  if (!response.body) throw new Error("No response body from chat server");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  return {
    async *[Symbol.asyncIterator]() {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const textChunk = decoder.decode(value, { stream: true });
        if (textChunk) {
          yield { text: textChunk };
        }
      }
      // Flush any remaining characters
      const final = decoder.decode();
      if (final) {
        yield { text: final };
      }
    }
  };
};

/**
 * Analyzes specific rows for insights via backend API.
 */
export const analyzeSelection = async (selectedEmployees: Employee[], currency: string): Promise<string> => {
  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedEmployees, currency })
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.text || "No analysis generated.";
  } catch (e) {
    console.error("Failed to analyze selection:", e);
    return "Analysis failed due to server error.";
  }
};