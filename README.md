# LinkedIn Recruiter Agent

A multi-stage AI agent that automates the creation of personalized LinkedIn recruiter outreach messages. The agent extracts profile data from LinkedIn URLs and uses Google's Gemini 2.5 Pro to generate tailored, professional outreach messages.

## Features

- **Automated Profile Extraction**: Scrapes public LinkedIn profiles using Playwright
- **AI-Powered Message Generation**: Uses Gemini 2.5 Pro for personalized outreach
- **Two-Stage Pipeline**: Data extraction → LLM analysis and generation
- **Comprehensive Validation**: Input validation and error handling
- **CLI Interface**: Easy-to-use command-line interface
- **Flexible Configuration**: Customizable timeouts, user agents, and options

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd recruiter
```

2. Install dependencies:
```bash
npm install
```

3. Set up your environment:
```bash
cp .env.example .env
# Edit .env and add your Gemini API key
```

4. Install browser dependencies for LinkedIn scraping:
```bash
npx playwright install
```

## Usage

### First Time Setup

**Important**: LinkedIn requires authentication to access profile data. On your first run, you'll need to log in interactively:

```bash
# Set your API key in .env file
echo 'GEMINI_API_KEY="your-gemini-api-key"' > .env

# First run - requires interactive login
node src/index.js generate -u "https://linkedin.com/in/username" -j "Senior Software Engineer role at TechCorp focusing on React and Node.js development" --visible
```

When you run this command:
1. A browser window will open
2. You'll be prompted to log into LinkedIn
3. After logging in, the script will automatically navigate to the profile
4. Your session will be saved for future use

### Subsequent Usage

After your first login, you can run without the `--visible` flag:

```bash
# Runs with saved LinkedIn session
node src/index.js generate -u "https://linkedin.com/in/username" -j "Detailed job description here"
```

### Available Commands

#### Generate Message
```bash
node src/index.js generate [options]
```

Options:
- `-u, --url <url>`: LinkedIn profile URL (required)
- `-j, --job <job>`: Job description or context (required, minimum 50 characters)
- `-k, --api-key <key>`: Gemini API key (optional if set in .env)
- `--visible`: Run browser in visible mode (required for first-time login)
- `--include-profile`: Include extracted profile data in output
- `--timeout <ms>`: Timeout for profile extraction (default: 30000ms)
- `--user-agent <agent>`: Custom user agent for web scraping

#### Validate Setup
```bash
node src/index.js validate
```

#### Show Examples
```bash
node src/index.js example
```

### Example Output

```
✅ Outreach message generated successfully!

📝 GENERATED MESSAGE:
============================================================
Hi Sarah,

I came across your profile and was impressed by your experience in full-stack development, particularly your work with React and Node.js at TechStartup Inc. Your background in building scalable web applications aligns perfectly with what we're looking for.

We're hiring a Senior Software Engineer at InnovaCorp to lead our frontend development efforts. Given your 5+ years of experience and your recent work on microservices architecture, I believe this could be an excellent opportunity for your career growth.

Would you be open to a brief conversation about this role?

Best regards,
[Your Name]
============================================================

🎯 ANALYSIS SUMMARY:
1. Strong React and Node.js experience matches job requirements
2. Previous startup experience indicates adaptability and fast learning
3. Leadership potential shown through tech lead responsibilities
4. Recent microservices work aligns with company's technical direction

⏱️ Execution time: 12.3s
```

## Architecture

### Module 1: Profile Data Extractor (`profileExtractor.js`)
- Uses Playwright to navigate LinkedIn profiles
- Handles dynamic content and "see more" expansions
- Extracts structured data: name, headline, location, about, experience, education, skills
- Robust error handling for network issues and private profiles

### Module 2: LLM Interaction Core (`llmCore.js`)
- Integrates with Google Gemini 2.5 Pro API
- Constructs detailed prompts with candidate and job context
- Parses structured JSON responses
- Fallback handling for malformed responses

### Main Orchestrator (`recruiterAgent.js`)
- Coordinates the two-stage pipeline
- Input validation and sanitization
- Performance monitoring and metrics
- Comprehensive error handling

## Configuration

### Environment Variables
```bash
GEMINI_API_KEY=your_gemini_api_key_here
USER_AGENT=Mozilla/5.0 (optional custom user agent)
```

### API Key Setup
Get your Gemini API key from [Google AI Studio](https://makersuite.google.com/app/apikey).

## Testing

Run the test suite:
```bash
npm test
```

The tests cover:
- Utility functions
- URL validation
- Input validation
- Error handling
- Profile data formatting
- LLM response parsing

## Error Handling

The agent handles various error scenarios:
- Invalid LinkedIn URLs
- Private or inaccessible profiles
- Network timeouts
- Malformed API responses
- Invalid API keys
- Insufficient job context

## Limitations

- Only works with public LinkedIn profiles
- Requires a valid Gemini API key
- Subject to LinkedIn's terms of service
- Profile extraction may be affected by LinkedIn's UI changes

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the troubleshooting section
2. Run `node src/index.js validate` to check your setup
3. Review the error messages for specific guidance
4. Open an issue on GitHub

## Troubleshooting

### Common Issues

1. **"LinkedIn login required"**
   - Run with `--visible` flag for first-time setup
   - Complete the login in the browser window that opens
   - Session will be saved in `linkedin-session.json` for future use
   - If session expires, delete `linkedin-session.json` and run with `--visible` again

2. **"Invalid LinkedIn profile URL"**
   - Ensure URL is a public LinkedIn profile (`https://linkedin.com/in/username`)
   - Check that the profile is publicly accessible

3. **"Profile extraction failed" or "Timeout errors"**
   - Run `npx playwright install` if browsers aren't installed
   - Try increasing timeout with `--timeout 60000`
   - Check internet connection
   - LinkedIn may be rate-limiting; try again later
   - Profile might be private or restricted

4. **"Invalid or missing Gemini API key"**
   - Verify your API key is correct in the `.env` file
   - Run `node src/index.js validate` to test the key
   - Get your API key from [Google AI Studio](https://makersuite.google.com/app/apikey)

5. **"Job context must be at least 50 characters"**
   - Provide a detailed job description with role, company, and requirements
   - Example: "Senior Software Engineer at TechCorp building React applications with focus on scalability"

6. **Browser window closes unexpectedly**
   - Don't close the browser window manually during login
   - Let the script handle navigation automatically after login
   - If it happens repeatedly, delete `linkedin-session.json` and try again
