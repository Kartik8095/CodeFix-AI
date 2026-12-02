import { createCodeAnalysisRouter } from './createAnalysisRouter.js';
import { analyzeQualityWithGemini } from '../services/geminiInsights.js';

export default createCodeAnalysisRouter(analyzeQualityWithGemini);
