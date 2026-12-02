// Identifiers shown as they are, never lowercased
export const CASE_SENSITIVE_FIELDS = ['symbol'];

export const isCaseSensitiveField = (field: string) => CASE_SENSITIVE_FIELDS.includes(field);
