const SUPPORTED_LANGUAGES = new Set([
  'python',
  'java',
  'c',
  'cpp',
  'javascript',
]);

const MAX_CODE_BYTES = 50 * 1024;
const MAX_ERROR_LENGTH = 10000;

export function validateCodeInput(req, res, next) {
  const { code, language, errorMessage } = req.body ?? {};

  if (typeof language !== 'string' || !SUPPORTED_LANGUAGES.has(language)) {
    return res.status(400).json({
      error: 'ValidationError',
      message:
        'Unsupported or missing programming language. Allowed values: python, java, c, cpp, javascript.',
    });
  }

  if (typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Source code is required and cannot be empty.',
    });
  }

  if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Source code exceeds the 50 KB size limit.',
    });
  }

  req.validatedInput = {
    code,
    language,
    errorMessage:
      typeof errorMessage === 'string'
        ? errorMessage.trim().slice(0, MAX_ERROR_LENGTH)
        : '',
  };

  return next();
}
