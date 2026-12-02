import { createCodeAnalysisRouter } from './createAnalysisRouter.js';
import { optimizeCodeWithGemini } from '../services/geminiInsights.js';

export default createCodeAnalysisRouter(optimizeCodeWithGemini, 'optimize');
