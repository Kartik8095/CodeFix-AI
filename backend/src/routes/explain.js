import { createCodeAnalysisRouter } from './createAnalysisRouter.js';
import { explainCodeWithGemini } from '../services/geminiInsights.js';

export default createCodeAnalysisRouter(explainCodeWithGemini, 'explain');
