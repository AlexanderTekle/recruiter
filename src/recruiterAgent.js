import { LinkedInProfileExtractor } from './profileExtractor.js';
import { LLMInteractionCore } from './llmCore.js';

export class RecruiterAgent {
  constructor(geminiApiKey, options = {}) {
    this.profileExtractor = new LinkedInProfileExtractor(options.extractor);
    this.llmCore = new LLMInteractionCore(geminiApiKey);
    this.options = options;
  }

  async generateOutreach(linkedinProfileUrl, jobContext) {
    const startTime = Date.now();
    
    try {
      // Validate inputs
      const validation = this.validateInputs(linkedinProfileUrl, jobContext);
      if (!validation.valid) {
        return {
          success: false,
          error: validation.error,
          generated_message: null,
          analysis_summary: null,
          executionTimeMs: Date.now() - startTime
        };
      }

      console.log('🔍 Starting profile extraction...');
      
      // Stage 1: Extract profile data
      const extractionResult = await this.profileExtractor.extractProfile(linkedinProfileUrl);
      
      if (!extractionResult.success) {
        return {
          success: false,
          error: `Profile extraction failed: ${extractionResult.error}`,
          generated_message: null,
          analysis_summary: null,
          executionTimeMs: Date.now() - startTime
        };
      }

      console.log('✅ Profile extracted successfully');
      console.log('🤖 Generating outreach message...');
      
      // Stage 2: Generate outreach message
      const generationResult = await this.llmCore.generateOutreachMessage(
        extractionResult.data, 
        jobContext
      );
      
      if (!generationResult.success) {
        return {
          success: false,
          error: `Message generation failed: ${generationResult.error}`,
          generated_message: null,
          analysis_summary: null,
          profile_data: extractionResult.data,
          executionTimeMs: Date.now() - startTime
        };
      }

      console.log('✅ Outreach message generated successfully');
      
      // Return final result
      return {
        success: true,
        generated_message: generationResult.data.generated_message,
        analysis_summary: generationResult.data.analysis_summary,
        profile_data: this.options.includeProfileData ? extractionResult.data : undefined,
        executionTimeMs: Date.now() - startTime
      };
      
    } catch (error) {
      console.error('❌ Unexpected error:', error.message);
      return {
        success: false,
        error: `Unexpected error: ${error.message}`,
        generated_message: null,
        analysis_summary: null,
        executionTimeMs: Date.now() - startTime
      };
    }
  }

  validateInputs(linkedinProfileUrl, jobContext) {
    // Validate LinkedIn URL
    if (!linkedinProfileUrl || typeof linkedinProfileUrl !== 'string') {
      return {
        valid: false,
        error: 'LinkedIn profile URL is required and must be a string'
      };
    }

    if (!this.profileExtractor.validateUrl(linkedinProfileUrl)) {
      return {
        valid: false,
        error: 'Invalid LinkedIn profile URL. Must be a public LinkedIn profile URL (e.g., https://linkedin.com/in/username)'
      };
    }

    // Validate job context
    if (!jobContext || typeof jobContext !== 'string') {
      return {
        valid: false,
        error: 'Job context is required and must be a string'
      };
    }

    if (jobContext.trim().length < 50) {
      return {
        valid: false,
        error: 'Job context must be at least 50 characters long to provide adequate context'
      };
    }

    return { valid: true };
  }

  async validateSetup() {
    try {
      console.log('🔧 Validating setup...');
      
      // Test Gemini API key
      const isValidKey = await this.llmCore.validateApiKey();
      if (!isValidKey) {
        return {
          valid: false,
          error: 'Invalid or missing Gemini API key'
        };
      }

      console.log('✅ Setup validation complete');
      return { valid: true };
      
    } catch (error) {
      return {
        valid: false,
        error: `Setup validation failed: ${error.message}`
      };
    }
  }

  getProfileSummary(profileData) {
    if (!profileData) return 'No profile data available';
    
    const { fullName, headline, location, experience, education, skills } = profileData;
    
    return `
📋 Profile Summary:
• Name: ${fullName || 'Not available'}
• Headline: ${headline || 'Not available'}
• Location: ${location || 'Not available'}
• Experience: ${experience?.length || 0} positions
• Education: ${education?.length || 0} entries
• Skills: ${skills?.length || 0} listed
    `.trim();
  }
}