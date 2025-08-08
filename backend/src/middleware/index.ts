/**
 * Middleware Module Entry Point
 * Exports all middleware components for easy importing
 */

// Logging middleware exports
export type { LoggedRequest } from './logging';
export {
  registerLoggingMiddleware,
  createWebSocketLogger,
  logDatabaseOperation,
  logAudioOperation,
  logVisionOperation
} from './logging';
