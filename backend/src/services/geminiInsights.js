import { Type } from '@google/genai';
import {
  LANGUAGE_DISPLAY_NAMES,
  formatNumberedCode,
  generateStructuredGeminiJson,
} from './geminiClient.js';

const EXPLAIN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    simpleSummary: {
      type: Type.STRING,
      description:
        'Clear, simple-language summary explaining what the program does overall.',
    },
    programLogic: {
      type: Type.STRING,
      description:
        'Explanation of the overall algorithm, control flow, and how parts interact.',
    },
    functionsAndVariables: {
      type: Type.ARRAY,
      description:
        'Breakdown of key functions, methods, classes, and variables used in the code.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          kind: {
            type: Type.STRING,
            description: 'Function, Method, Class, Variable, Parameter, or Constant.',
          },
          role: { type: Type.STRING },
        },
        required: ['name', 'kind', 'role'],
      },
    },
    lineByLine: {
      type: Type.ARRAY,
      description: 'Line-by-line explanation referencing 1-based line numbers.',
      items: {
        type: Type.OBJECT,
        properties: {
          line: { type: Type.INTEGER },
          code: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: ['line', 'code', 'explanation'],
      },
    },
  },
  required: [
    'simpleSummary',
    'programLogic',
    'functionsAndVariables',
    'lineByLine',
  ],
};

const OPTIMIZE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    inefficiencies: {
      type: Type.ARRAY,
      description:
        'Inefficient, redundant, or unnecessary code patterns detected.',
      items: { type: Type.STRING },
    },
    optimizedCode: {
      type: Type.STRING,
      description:
        'Complete, cleanly formatted multi-line optimized source code with standard indentation and newline characters preserving the original intended behavior, without line-number prefixes.',
    },
    optimizationExplanations: {
      type: Type.ARRAY,
      description: 'Explanation of every important optimization made.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ['title', 'detail'],
      },
    },
    behaviorNotes: {
      type: Type.STRING,
      description:
        'Summary confirming how the original program behavior is preserved.',
    },
  },
  required: [
    'inefficiencies',
    'optimizedCode',
    'optimizationExplanations',
    'behaviorNotes',
  ],
};

const QUALITY_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    readabilityRating: {
      type: Type.STRING,
      description: 'Concise rating such as Good, Fair, or Needs Improvement.',
    },
    readabilityAnalysis: {
      type: Type.STRING,
      description:
        'Assessment of naming, formatting, clarity, and cognitive complexity.',
    },
    maintainabilityIssues: {
      type: Type.ARRAY,
      description:
        'Maintainability, coupling, or modularity problems identified.',
      items: { type: Type.STRING },
    },
    bestPractices: {
      type: Type.ARRAY,
      description: 'Language-specific programming best practices recommended.',
      items: { type: Type.STRING },
    },
    performanceIssues: {
      type: Type.ARRAY,
      description: 'Potential performance bottlenecks or resource pitfalls.',
      items: { type: Type.STRING },
    },
  },
  required: [
    'readabilityRating',
    'readabilityAnalysis',
    'maintainabilityIssues',
    'bestPractices',
    'performanceIssues',
  ],
};

function filterNonEmptyStrings(list) {
  return Array.isArray(list)
    ? list.filter((item) => typeof item === 'string' && item.trim())
    : [];
}

function buildCodeBlockPrompt(instruction, code, language) {
  const displayName = LANGUAGE_DISPLAY_NAMES[language] || language;
  return [
    instruction.replace('{LANGUAGE}', displayName),
    '',
    'Source Code (with 1-based line numbers for reference):',
    '```' + language,
    formatNumberedCode(code),
    '```',
  ].join('\n');
}

export async function explainCodeWithGemini({ code, language }) {
  const { data, model } = await generateStructuredGeminiJson({
    systemInstruction:
      'You are a senior developer educator. Explain code clearly through static inspection without executing it. Return valid JSON matching the schema.',
    prompt: buildCodeBlockPrompt(
      'Explain the following {LANGUAGE} source code line by line, describe its functions, variables, and program logic, and provide a simple-language summary.',
      code,
      language
    ),
    responseSchema: EXPLAIN_RESPONSE_SCHEMA,
  });

  const functionsAndVariables = Array.isArray(data?.functionsAndVariables)
    ? data.functionsAndVariables
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          name: typeof item.name === 'string' ? item.name : 'symbol',
          kind: typeof item.kind === 'string' ? item.kind : 'Identifier',
          role: typeof item.role === 'string' ? item.role : '',
        }))
    : [];

  const lineByLine = Array.isArray(data?.lineByLine)
    ? data.lineByLine
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          line: Number.isFinite(Number(item.line)) ? Number(item.line) : 1,
          code: typeof item.code === 'string' ? item.code : '',
          explanation:
            typeof item.explanation === 'string' ? item.explanation : '',
        }))
    : [];

  return {
    simpleSummary:
      typeof data?.simpleSummary === 'string' && data.simpleSummary.trim()
        ? data.simpleSummary.trim()
        : 'No summary returned.',
    programLogic:
      typeof data?.programLogic === 'string' && data.programLogic.trim()
        ? data.programLogic.trim()
        : 'No logic overview returned.',
    functionsAndVariables,
    lineByLine,
    model,
    language,
  };
}

export async function optimizeCodeWithGemini({ code, language }) {
  const { data, model } = await generateStructuredGeminiJson({
    systemInstruction:
      'You are a senior performance and refactoring engineer. Optimize code statically without executing it, and strictly preserve the original intended behavior. Return valid JSON matching the schema.',
    prompt: buildCodeBlockPrompt(
      'Identify inefficient or unnecessary code in the following {LANGUAGE} source code, generate a clean optimized version that preserves intended behavior, and explain every important optimization.',
      code,
      language
    ),
    responseSchema: OPTIMIZE_RESPONSE_SCHEMA,
  });

  const optimizationExplanations = Array.isArray(data?.optimizationExplanations)
    ? data.optimizationExplanations
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          title:
            typeof item.title === 'string' && item.title.trim()
              ? item.title.trim()
              : 'Optimization',
          detail: typeof item.detail === 'string' ? item.detail.trim() : '',
        }))
    : [];

  return {
    inefficiencies: filterNonEmptyStrings(data?.inefficiencies),
    optimizedCode:
      typeof data?.optimizedCode === 'string' && data.optimizedCode.trim()
        ? data.optimizedCode
        : '',
    optimizationExplanations,
    behaviorNotes:
      typeof data?.behaviorNotes === 'string' && data.behaviorNotes.trim()
        ? data.behaviorNotes.trim()
        : 'Original program behavior is preserved.',
    model,
    language,
  };
}

export async function analyzeQualityWithGemini({ code, language }) {
  const { data, model } = await generateStructuredGeminiJson({
    systemInstruction:
      'You are a senior code reviewer. Evaluate readability, maintainability, best practices, and potential performance issues statically without executing code. Return valid JSON matching the schema.',
    prompt: buildCodeBlockPrompt(
      'Perform a thorough code quality analysis of the following {LANGUAGE} source code covering readability, maintainability problems, programming best practices, and potential performance issues.',
      code,
      language
    ),
    responseSchema: QUALITY_RESPONSE_SCHEMA,
  });

  return {
    readabilityRating:
      typeof data?.readabilityRating === 'string' &&
      data.readabilityRating.trim()
        ? data.readabilityRating.trim()
        : 'Reviewed',
    readabilityAnalysis:
      typeof data?.readabilityAnalysis === 'string' &&
      data.readabilityAnalysis.trim()
        ? data.readabilityAnalysis.trim()
        : 'No readability assessment returned.',
    maintainabilityIssues: filterNonEmptyStrings(data?.maintainabilityIssues),
    bestPractices: filterNonEmptyStrings(data?.bestPractices),
    performanceIssues: filterNonEmptyStrings(data?.performanceIssues),
    model,
    language,
  };
}
