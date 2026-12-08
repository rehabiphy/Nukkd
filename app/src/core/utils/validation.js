// Small rule-based form validation shared by every form in the app.
// A rule is (value, allValues) => errorMessage | null.

const isBlank = (value) =>
  value == null || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0);

export const required = (message = 'This field is required.') => (value) => (isBlank(value) ? message : null);

export const minLength = (min, message) => (value) =>
  !isBlank(value) && String(value).trim().length < min ? message || `Use at least ${min} characters.` : null;

export const maxLength = (max, message) => (value) =>
  !isBlank(value) && String(value).trim().length > max ? message || `Keep this under ${max} characters.` : null;

export const numeric = ({ min, max, integer = false, message } = {}) => (value) => {
  if (isBlank(value)) {
    return null;
  }
  const n = Number(value);
  if (Number.isNaN(n) || (integer && !Number.isInteger(n))) {
    return message || (integer ? 'Enter a whole number.' : 'Enter a valid number.');
  }
  if (min != null && n < min) {
    return message || `Must be at least ${min}.`;
  }
  if (max != null && n > max) {
    return message || `Must be at most ${max}.`;
  }
  return null;
};

export const minItems = (min, message) => (value) =>
  Array.isArray(value) && value.length < min ? message || `Add at least ${min}.` : null;

export const custom = (predicate, message) => (value, values) => (predicate(value, values) ? null : message);

export const validate = (rules, values) => {
  const errors = {};
  Object.keys(rules).forEach((field) => {
    for (const rule of rules[field]) {
      const error = rule(values[field], values);
      if (error) {
        errors[field] = error;
        break;
      }
    }
  });
  return { errors, isValid: Object.keys(errors).length === 0 };
};
