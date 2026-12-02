import { createCodeAnalysisRouter } from './createAnalysisRouter.js';
import { analyzeCodeWithGemini } from '../services/geminiDebugger.js';

export default createCodeAnalysisRouter(analyzeCodeWithGemini, 'debug');
