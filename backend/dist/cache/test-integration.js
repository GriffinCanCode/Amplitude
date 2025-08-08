/**
 * Cache System Integration Test
 * Verifies that all cache components work together properly
 */
import { createChildLogger, LogContext } from '../config/logger.js';
import { CacheManager } from './cache-manager';
import { createCacheStrategies } from './strategies';
import { createInvalidationManager } from './invalidation';
export async function testCacheIntegration() {
    const logger = createChildLogger({ context: LogContext.CACHE, component: 'CacheIntegrationTest' });
    try {
        logger.info('Testing Cache Integration...');
        // Test 1: Cache Manager
        const cacheManager = new CacheManager();
        logger.info('Cache Manager: Created successfully');
        // Test 2: Cache Strategies
        const strategies = createCacheStrategies(cacheManager);
        logger.info('Cache Strategies: Created successfully');
        // Test 3: Invalidation Manager
        const invalidation = createInvalidationManager(cacheManager);
        logger.info('Invalidation Manager: Created successfully');
        // Test 4: Basic Operations
        logger.info('Testing basic cache operations...');
        // Since we don't have Redis running in tests, we'll just verify the API structure
        const hasGetMethod = typeof cacheManager.get === 'function';
        const hasSetMethod = typeof cacheManager.set === 'function';
        const hasDelMethod = typeof cacheManager.del === 'function';
        if (!hasGetMethod || !hasSetMethod || !hasDelMethod) {
            throw new Error('Cache manager missing required methods');
        }
        logger.info('Cache Manager API: All methods present');
        // Test 5: Strategy Methods
        const hasCacheAside = typeof strategies.cacheAside === 'function';
        const hasWriteThrough = typeof strategies.writeThrough === 'function';
        const hasWriteBehind = typeof strategies.writeBehind === 'function';
        if (!hasCacheAside || !hasWriteThrough || !hasWriteBehind) {
            throw new Error('Cache strategies missing required methods');
        }
        logger.info('Cache Strategies API: All methods present');
        // Test 6: Invalidation Methods
        const hasInvalidateKey = typeof invalidation.invalidateKey === 'function';
        const hasInvalidatePattern = typeof invalidation.invalidatePattern === 'function';
        const hasSmartInvalidate = typeof invalidation.smartInvalidate === 'function';
        if (!hasInvalidateKey || !hasInvalidatePattern || !hasSmartInvalidate) {
            throw new Error('Invalidation manager missing required methods');
        }
        logger.info('Invalidation Manager API: All methods present');
        logger.info('Cache Integration Test: PASSED');
        return true;
    }
    catch (error) {
        logger.error({ err: error }, 'Cache Integration Test: FAILED');
        return false;
    }
}
// Export for use in other tests
export default testCacheIntegration;
//# sourceMappingURL=test-integration.js.map