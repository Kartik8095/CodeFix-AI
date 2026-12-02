import { Type } from '@google/genai';
import {
  LANGUAGE_DISPLAY_NAMES,
  formatNumberedCode,
  generateStructuredGeminiJson,
} from './geminiClient.js';

const DEBUG_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    errorType: {
      type: Type.STRING,
      description:
        'Primary category: Syntax Error, Runtime Error, Logical Error, Potential Error, Multiple Errors, or No Errors Found.',
    },
    errorExplanation: {
      type: Type.STRING,
      description:
        'Clear technical explanation covering any syntax, runtime, logical, and potential edge-case issues found in the code.',
    },
    problematicLines: {
      type: Type.ARRAY,
      description: 'Specific lines containing bugs or potential pitfalls.',
      items: {
        type: Type.OBJECT,
        properties: {
          line: {
            type: Type.INTEGER,
            description: '1-based line number in the submitted source code.',
          },
          code: {
            type: Type.STRING,
            description: 'Exact snippet from that line.',
          },
          issue: {
            type: Type.STRING,
            description: 'What is wrong or risky on this line.',
          },
        },
        required: ['line', 'code', 'issue'],
      },
    },
    correctedCode: {
      type: Type.STRING,
      description:
        'Complete corrected source code in the same programming language, ready to run.',
    },
    correctionExplanation: {
      type: Type.STRING,
      description: 'Summary of the fixes applied and why they resolve the issues.',
    },
    optimizationSuggestions: {
      type: Type.ARRAY,
      description:
        'Practical recommendations for performance, safety, edge cases, or readability.',
      items: {
        type: Type.STRING,
      },
    },
  },
  required: [
    'errorType',
    'errorExplanation',
    'problematicLines',
    'correctedCode',
    'correctionExplanation',
    'optimizationSuggestions',
  ],
};

function buildDebugPrompt({ code, language, errorMessage }) {
  const displayName = LANGUAGE_DISPLAY_NAMES[language] || language;
  const parts = [
    `Analyze the following ${displayName} source code strictly via static inspection.`,
    'Identify all syntax errors, runtime errors, logical bugs, and potential edge-case failures (such as null/empty inputs, division by zero, off-by-one errors, memory issues, or type errors).',
    'Provide complete, clean correctedCode in the same language (without line-number prefixes) and actionable optimizationSuggestions.',
    '',
    'Source Code (with 1-based line numbers for reference):',
    '```' + language,
    formatNumberedCode(code),
    '```',
  ];

  if (errorMessage) {
    parts.push('', 'Reported Error / Stack Trace:', errorMessage);
  }

  return parts.join('\n');
}

function normalizeDebugResult(raw) {
  const problematicLines = Array.isArray(raw?.problematicLines)
    ? raw.problematicLines
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          line: Number.isFinite(Number(item.line)) ? Number(item.line) : 1,
          code: typeof item.code === 'string' ? item.code : '',
          issue:
            typeof item.issue === 'string'
              ? item.issue
              : 'Potential issue detected.',
        }))
    : [];

  const optimizationSuggestions = Array.isArray(raw?.optimizationSuggestions)
    ? raw.optimizationSuggestions.filter(
        (item) => typeof item === 'string' && item.trim()
      )
    : [];

  return {
    errorType:
      typeof raw?.errorType === 'string' && raw.errorType.trim()
        ? raw.errorType.trim()
        : 'Analysis Complete',
    errorExplanation:
      typeof raw?.errorExplanation === 'string' && raw.errorExplanation.trim()
        ? raw.errorExplanation.trim()
        : 'No explanation returned.',
    problematicLines,
    correctedCode:
      typeof raw?.correctedCode === 'string' && raw.correctedCode.trim()
        ? raw.correctedCode
        : '',
    correctionExplanation:
      typeof raw?.correctionExplanation === 'string' &&
      raw.correctionExplanation.trim()
        ? raw.correctionExplanation.trim()
        : 'No code modifications were required.',
    optimizationSuggestions,
  };
}

export async function analyzeCodeWithGemini({ code, language, errorMessage }) {
  const { data, model } = await generateStructuredGeminiJson({
    systemInstruction:
      'You are a senior software debugging assistant. Perform thorough static analysis without executing code. Return valid JSON matching the schema.',
    prompt: buildDebugPrompt({ code, language, errorMessage }),
    responseSchema: DEBUG_RESPONSE_SCHEMA,
  });

  return {
    ...normalizeDebugResult(data),
    model,
    language,
  };
}
