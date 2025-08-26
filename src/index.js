#!/usr/bin/env node

import { Command } from 'commander';
import { config } from 'dotenv';
import { RecruiterAgent } from './recruiterAgent.js';
import { formatExecutionTime, formatError } from './utils.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Load environment variables
config();

// Get package.json for version info
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf-8'));

const program = new Command();

program
  .name('linkedin-recruiter-agent')
  .description('Multi-stage AI agent for automated LinkedIn recruiter outreach')
  .version(packageJson.version);

program
  .command('generate')
  .description('Generate personalized recruiter outreach message')
  .requiredOption('-u, --url <url>', 'LinkedIn profile URL')
  .requiredOption('-j, --job <job>', 'Job description or context')
  .option('-k, --api-key <key>', 'Gemini API key (or set GEMINI_API_KEY env var)')
  .option('--include-profile', 'Include extracted profile data in output')
  .option('--timeout <ms>', 'Timeout for profile extraction in milliseconds', '30000')
  .option('--user-agent <agent>', 'Custom user agent for web scraping')
  .option('--headless', 'Run browser in headless mode (default: true)', true)
  .option('--visible', 'Run browser in visible mode (required for LinkedIn login)')
  .action(async (options) => {
    try {
      // Get API key from option or environment
      const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
      
      if (!apiKey) {
        console.error('❌ Error: Gemini API key is required. Set GEMINI_API_KEY environment variable or use --api-key option.');
        process.exit(1);
      }

      // Configure agent options
      const headlessMode = options.visible ? false : options.headless;
      const agentOptions = {
        includeProfileData: options.includeProfile,
        extractor: {
          timeout: parseInt(options.timeout),
          userAgent: options.userAgent,
          headless: headlessMode
        }
      };

      console.log('🚀 Initializing LinkedIn Recruiter Agent...\n');
      
      const agent = new RecruiterAgent(apiKey, agentOptions);
      
      // Validate setup
      const setupValidation = await agent.validateSetup();
      if (!setupValidation.valid) {
        console.error(`❌ Setup validation failed: ${setupValidation.error}`);
        process.exit(1);
      }

      // Generate outreach message
      const result = await agent.generateOutreach(options.url, options.job);
      
      if (!result.success) {
        console.error(`❌ Generation failed: ${formatError({ message: result.error })}`);
        if (result.profile_data && options.includeProfile) {
          console.log('\n📋 Extracted profile data (partial):');
          console.log(agent.getProfileSummary(result.profile_data));
        }
        process.exit(1);
      }

      // Display results
      console.log('✅ Outreach message generated successfully!\n');
      
      console.log('📝 GENERATED MESSAGE:');
      console.log('=' .repeat(60));
      console.log(result.generated_message);
      console.log('=' .repeat(60));
      
      console.log('\n🎯 ANALYSIS SUMMARY:');
      result.analysis_summary.forEach((point, index) => {
        console.log(`${index + 1}. ${point}`);
      });
      
      if (result.profile_data && options.includeProfile) {
        console.log('\n📋 EXTRACTED PROFILE DATA:');
        console.log(agent.getProfileSummary(result.profile_data));
      }
      
      console.log(`\n⏱️ Execution time: ${formatExecutionTime(result.executionTimeMs)}`);
      
    } catch (error) {
      console.error(`❌ Unexpected error: ${formatError(error)}`);
      process.exit(1);
    }
  });

program
  .command('validate')
  .description('Validate Gemini API key and setup')
  .option('-k, --api-key <key>', 'Gemini API key (or set GEMINI_API_KEY env var)')
  .action(async (options) => {
    try {
      const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
      
      if (!apiKey) {
        console.error('❌ Error: Gemini API key is required.');
        process.exit(1);
      }

      console.log('🔧 Validating setup...');
      
      const agent = new RecruiterAgent(apiKey);
      const validation = await agent.validateSetup();
      
      if (validation.valid) {
        console.log('✅ Setup is valid! Ready to generate outreach messages.');
      } else {
        console.error(`❌ Validation failed: ${validation.error}`);
        process.exit(1);
      }
      
    } catch (error) {
      console.error(`❌ Validation error: ${formatError(error)}`);
      process.exit(1);
    }
  });

program
  .command('example')
  .description('Show usage examples')
  .action(() => {
    console.log('📚 USAGE EXAMPLES:\n');
    
    console.log('1. Basic usage with environment variable:');
    console.log('   export GEMINI_API_KEY="your-api-key-here"');
    console.log('   npm start generate -u "https://linkedin.com/in/john-doe" -j "Senior Software Engineer at TechCorp"\n');
    
    console.log('2. With API key as option:');
    console.log('   npm start generate -u "https://linkedin.com/in/jane-smith" -j "Product Manager role..." -k "your-api-key"\n');
    
    console.log('3. Include profile data in output:');
    console.log('   npm start generate -u "https://linkedin.com/in/developer" -j "Full Stack Developer..." --include-profile\n');
    
    console.log('4. Custom timeout and user agent:');
    console.log('   npm start generate -u "https://linkedin.com/in/user" -j "Job description..." --timeout 45000 --user-agent "Custom Bot"\n');
    
    console.log('5. Validate setup:');
    console.log('   npm start validate\n');
    
    console.log('💡 TIP: Set up your .env file with GEMINI_API_KEY for easier usage.');
  });

// Error handling
program.exitOverride();

try {
  program.parse();
} catch (error) {
  if (error.code === 'commander.helpDisplayed') {
    process.exit(0);
  } else if (error.code === 'commander.missingArgument') {
    console.error(`❌ ${error.message}`);
    console.log('\nRun with --help for usage information.');
    process.exit(1);
  } else {
    console.error(`❌ Command error: ${error.message}`);
    process.exit(1);
  }
}