export class FirestorePermissionError extends Error {
  readonly path: string;
  readonly operation: string;
  constructor(context: { path: string; operation: string; requestResourceData?: unknown }) {
    super(`Permissão negada no Firestore: ${context.operation} em ${context.path}.`);
    this.name = 'FirestorePermissionError';
    this.path = context.path;
    this.operation = context.operation;
    // Do not retain or print document contents in error messages.
  }
}
