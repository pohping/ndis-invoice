import OpenAI from 'openai';

if (!process.env.OPENAI_API_KEY) {
   throw new Error('Missing OPENAI_API_KEY');
}

export const openai = new OpenAI({
   apiKey: process.env.OPENAI_API_KEY,
   baseURL: 'https://openrouter.ai/api/v1',
});

export const extractionModel =
   process.env.OPENROUTER_MODEL ?? 'google/gemma-4-31b-it:free';
