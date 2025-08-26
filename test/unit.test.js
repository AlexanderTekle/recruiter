import { test, describe } from 'node:test';
import assert from 'node:assert';
import { LinkedInProfileExtractor } from '../src/profileExtractor.js';
import { LLMInteractionCore } from '../src/llmCore.js';
import { RecruiterAgent } from '../src/recruiterAgent.js';
import { formatExecutionTime, truncateText, isValidUrl } from '../src/utils.js';

describe('Utility Functions', () => {
  test('formatExecutionTime formats correctly', () => {
    assert.strictEqual(formatExecutionTime(500), '500ms');
    assert.strictEqual(formatExecutionTime(1500), '1.5s');
    assert.strictEqual(formatExecutionTime(65000), '1m 5s');
  });

  test('truncateText truncates long text', () => {
    const longText = 'A'.repeat(150);
    const truncated = truncateText(longText, 100);
    assert.strictEqual(truncated.length, 100);
    assert.ok(truncated.endsWith('...'));
  });

  test('isValidUrl validates URLs correctly', () => {
    assert.ok(isValidUrl('https://linkedin.com/in/user'));
    assert.ok(isValidUrl('http://example.com'));
    assert.ok(!isValidUrl('not-a-url'));
    assert.ok(!isValidUrl(''));
  });
});

describe('LinkedIn Profile Extractor', () => {
  test('validateUrl validates LinkedIn URLs', () => {
    const extractor = new LinkedInProfileExtractor();
    
    assert.ok(extractor.validateUrl('https://linkedin.com/in/username'));
    assert.ok(extractor.validateUrl('https://www.linkedin.com/in/user-name-123'));
    assert.ok(!extractor.validateUrl('https://example.com'));
    assert.ok(!extractor.validateUrl('https://linkedin.com/company/test'));
    assert.ok(!extractor.validateUrl('invalid-url'));
  });

  test('constructor sets default options', () => {
    const extractor = new LinkedInProfileExtractor();
    assert.ok(extractor.userAgent.includes('Mozilla'));
    assert.strictEqual(extractor.timeout, 30000);
  });

  test('constructor accepts custom options', () => {
    const options = {
      userAgent: 'Custom Agent',
      timeout: 60000
    };
    const extractor = new LinkedInProfileExtractor(options);
    assert.strictEqual(extractor.userAgent, 'Custom Agent');
    assert.strictEqual(extractor.timeout, 60000);
  });
});

describe('LLM Interaction Core', () => {
  test('constructor requires API key', () => {
    assert.throws(
      () => new LLMInteractionCore(),
      /Gemini API key is required/
    );
  });

  test('constructor accepts API key', () => {
    const llm = new LLMInteractionCore('fake-api-key');
    assert.ok(llm.genAI);
    assert.ok(llm.model);
  });

  test('constructPrompt creates valid prompt', () => {
    const llm = new LLMInteractionCore('fake-key');
    const profile = { fullName: 'John Doe', headline: 'Developer' };
    const jobContext = 'Software Engineer position at TechCorp';
    
    const prompt = llm.constructPrompt(profile, jobContext);
    
    assert.ok(prompt.includes('John Doe'));
    assert.ok(prompt.includes('Developer'));
    assert.ok(prompt.includes('TechCorp'));
    assert.ok(prompt.includes('generated_message'));
    assert.ok(prompt.includes('analysis_summary'));
  });

  test('parseGeminiResponse handles valid JSON', () => {
    const llm = new LLMInteractionCore('fake-key');
    const validResponse = JSON.stringify({
      generated_message: 'Hi there!',
      analysis_summary: ['Point 1', 'Point 2']
    });
    
    const result = llm.parseGeminiResponse(validResponse);
    assert.strictEqual(result.generated_message, 'Hi there!');
    assert.deepStrictEqual(result.analysis_summary, ['Point 1', 'Point 2']);
  });

  test('parseGeminiResponse handles JSON with code blocks', () => {
    const llm = new LLMInteractionCore('fake-key');
    const responseWithCodeBlocks = `\`\`\`json
{
  "generated_message": "Hello!",
  "analysis_summary": ["Test"]
}
\`\`\``;
    
    const result = llm.parseGeminiResponse(responseWithCodeBlocks);
    assert.strictEqual(result.generated_message, 'Hello!');
  });

  test('parseGeminiResponse handles malformed JSON gracefully', () => {
    const llm = new LLMInteractionCore('fake-key');
    const malformedResponse = 'This is not JSON';
    
    const result = llm.parseGeminiResponse(malformedResponse);
    assert.ok(result.generated_message.includes('could not generate'));
    assert.ok(Array.isArray(result.analysis_summary));
  });
});

describe('Recruiter Agent', () => {
  test('constructor requires API key through LLM core', () => {
    assert.throws(
      () => new RecruiterAgent(),
      /Gemini API key is required/
    );
  });

  test('validateInputs validates LinkedIn URL', () => {
    const agent = new RecruiterAgent('fake-key');
    
    const invalidUrl = agent.validateInputs('not-a-url', 'Valid job context with enough characters to pass validation test');
    assert.strictEqual(invalidUrl.valid, false);
    assert.ok(invalidUrl.error.includes('Invalid LinkedIn'));
    
    const noUrl = agent.validateInputs('', 'Valid job context with enough characters to pass validation test');
    assert.strictEqual(noUrl.valid, false);
    
    const validUrl = agent.validateInputs(
      'https://linkedin.com/in/user', 
      'Valid job context with enough characters to pass validation test'
    );
    assert.strictEqual(validUrl.valid, true);
  });

  test('validateInputs validates job context', () => {
    const agent = new RecruiterAgent('fake-key');
    
    const shortContext = agent.validateInputs('https://linkedin.com/in/user', 'Too short');
    assert.strictEqual(shortContext.valid, false);
    assert.ok(shortContext.error.includes('at least 50 characters'));
    
    const noContext = agent.validateInputs('https://linkedin.com/in/user', '');
    assert.strictEqual(noContext.valid, false);
    
    const validContext = agent.validateInputs(
      'https://linkedin.com/in/user', 
      'This is a valid job context with sufficient detail and length'
    );
    assert.strictEqual(validContext.valid, true);
  });

  test('getProfileSummary formats profile data', () => {
    const agent = new RecruiterAgent('fake-key');
    const profileData = {
      fullName: 'John Doe',
      headline: 'Software Engineer',
      location: 'San Francisco',
      experience: [{ title: 'Developer' }],
      education: [{ institution: 'University' }],
      skills: ['JavaScript', 'Python']
    };
    
    const summary = agent.getProfileSummary(profileData);
    assert.ok(summary.includes('John Doe'));
    assert.ok(summary.includes('Software Engineer'));
    assert.ok(summary.includes('1 positions'));
    assert.ok(summary.includes('2 listed'));
  });

  test('getProfileSummary handles missing data', () => {
    const agent = new RecruiterAgent('fake-key');
    const emptyProfile = {};
    
    const summary = agent.getProfileSummary(emptyProfile);
    assert.ok(summary.includes('Not available'));
    assert.ok(summary.includes('0 positions'));
  });
});