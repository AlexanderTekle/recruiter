import { GoogleGenerativeAI } from '@google/generative-ai';

export class LLMInteractionCore {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error('Gemini API key is required');
    }
    
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-pro' });
  }

  async generateOutreachMessage(candidateProfile, jobContext) {
    try {
      const prompt = this.constructPrompt(candidateProfile, jobContext);
      
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      
      // Parse the JSON response from Gemini
      const parsedResponse = this.parseGeminiResponse(text);
      
      return {
        success: true,
        data: parsedResponse
      };
      
    } catch (error) {
      console.error('LLM generation failed:', error.message);
      return {
        success: false,
        error: error.message,
        data: null
      };
    }
  }

  constructPrompt(candidateProfile, jobContext) {
    return `You are an expert recruiter tasked with creating personalized LinkedIn outreach messages. Analyze the candidate's profile and the job description to create a compelling, professional message.

CANDIDATE PROFILE:
${JSON.stringify(candidateProfile, null, 2)}

JOB CONTEXT:
${jobContext}

INSTRUCTIONS:
1. Analyze the candidate's background, skills, and experience
2. Identify key alignment points between the candidate and the job requirements
3. Create a personalized, professional LinkedIn message (150-300 words)
4. The message should:
   - Be warm and professional, not overly formal
   - Highlight specific aspects of their background that align with the role
   - Mention the company/role specifically
   - Include a clear call-to-action
   - Avoid generic language
   - Sound authentic and human

RESPONSE FORMAT:
Please respond with a valid JSON object containing exactly these fields:
{
  "generated_message": "Your complete LinkedIn message here",
  "analysis_summary": [
    "Key alignment point 1",
    "Key alignment point 2",
    "Key alignment point 3"
  ]
}

Important: Respond ONLY with the JSON object, no additional text or formatting.`;
  }

  parseGeminiResponse(responseText) {
    try {
      // Clean the response text to extract JSON
      const cleanedText = responseText
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      
      const parsed = JSON.parse(cleanedText);
      
      // Validate required fields
      if (!parsed.generated_message || !parsed.analysis_summary) {
        throw new Error('Response missing required fields');
      }
      
      if (!Array.isArray(parsed.analysis_summary)) {
        throw new Error('analysis_summary must be an array');
      }
      
      return {
        generated_message: parsed.generated_message,
        analysis_summary: parsed.analysis_summary
      };
      
    } catch (error) {
      console.error('Failed to parse Gemini response:', error.message);
      console.error('Raw response:', responseText);
      
      // Fallback: try to extract message manually
      const fallbackMessage = this.extractFallbackMessage(responseText);
      
      return {
        generated_message: fallbackMessage || 'Sorry, I could not generate a proper message. Please try again.',
        analysis_summary: ['Unable to parse analysis from response']
      };
    }
  }

  extractFallbackMessage(responseText) {
    // Try to extract a message from malformed response
    const messageMatch = responseText.match(/"generated_message":\s*"([^"]*(?:\\.[^"]*)*)"/);
    if (messageMatch) {
      return messageMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n');
    }
    
    // If all else fails, return the raw text if it looks like a message
    if (responseText.length > 50 && responseText.length < 1000) {
      return responseText;
    }
    
    return null;
  }

  async validateApiKey() {
    try {
      const result = await this.model.generateContent('Test connection');
      await result.response;
      return true;
    } catch (error) {
      console.error('API key validation failed:', error.message);
      return false;
    }
  }
}