/**
 * Nexus Performance Optimization Composable
 * Handles animation management, memory optimization, and rendering efficiency
 */

import { ref, onUnmounted, nextTick } from 'vue';

// Animation frame management
interface AnimationFrame {
  id: string;
  frameId: number;
  callback: () => void;
  startTime: number;
}

// Performance metrics
interface PerformanceMetrics {
  activeAnimations: number;
  memoryUsage: number;
  frameRate: number;
  lastUpdate: number;
}

// Animation pool for reusing animation instances
class AnimationPool {
  private pool: Map<string, any[]> = new Map();
  private maxPoolSize = 10;

  get<T>(type: string): T | null {
    const typePool = this.pool.get(type);
    return typePool?.pop() || null;
  }

  release<T>(type: string, item: T): void {
    if (!this.pool.has(type)) {
      this.pool.set(type, []);
    }
    
    const typePool = this.pool.get(type)!;
    if (typePool.length < this.maxPoolSize) {
      typePool.push(item);
    }
  }

  clear(): void {
    this.pool.clear();
  }
}

export function useNexusPerformance() {
  // Animation frame tracking
  const activeFrames = ref<Map<string, AnimationFrame>>(new Map());
  const animationPool = new AnimationPool();
  
  // Performance metrics
  const metrics = ref<PerformanceMetrics>({
    activeAnimations: 0,
    memoryUsage: 0,
    frameRate: 60,
    lastUpdate: Date.now()
  });

  // Frame rate monitoring
  let frameCount = 0;
  let lastFrameTime = performance.now();

  // Optimized animation frame management
  const requestOptimizedFrame = (id: string, callback: () => void): string => {
    // Cancel existing frame with same ID
    cancelOptimizedFrame(id);

    const frameId = requestAnimationFrame(() => {
      // Update frame rate metrics
      const currentTime = performance.now();
      frameCount++;
      
      if (currentTime - lastFrameTime >= 1000) {
        metrics.value.frameRate = Math.round((frameCount * 1000) / (currentTime - lastFrameTime));
        frameCount = 0;
        lastFrameTime = currentTime;
      }

      // Execute callback
      try {
        callback();
      } catch (error) {
        console.warn('Animation frame callback error:', error);
      }

      // Clean up frame reference
      activeFrames.value.delete(id);
      metrics.value.activeAnimations = activeFrames.value.size;
    });

    // Store frame reference
    activeFrames.value.set(id, {
      id,
      frameId,
      callback,
      startTime: performance.now()
    });

    metrics.value.activeAnimations = activeFrames.value.size;
    return id;
  };

  const cancelOptimizedFrame = (id: string): void => {
    const frame = activeFrames.value.get(id);
    if (frame) {
      cancelAnimationFrame(frame.frameId);
      activeFrames.value.delete(id);
      metrics.value.activeAnimations = activeFrames.value.size;
    }
  };

  // Batch DOM operations for better performance
  const batchDOMOperations = async (operations: (() => void)[]): Promise<void> => {
    // Use requestAnimationFrame to batch DOM operations
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        operations.forEach(operation => {
          try {
            operation();
          } catch (error) {
            console.warn('Batch DOM operation error:', error);
          }
        });
        resolve();
      });
    });
  };

  // Optimized element creation with pooling
  const createOptimizedElement = (tagName: string, className?: string): HTMLElement => {
    const element = animationPool.get<HTMLElement>(`element-${tagName}`) || 
                   document.createElement(tagName);
    
    if (className) {
      element.className = className;
    }
    
    // Reset common properties
    element.style.cssText = '';
    element.removeAttribute('data-animated');
    
    return element;
  };

  const releaseOptimizedElement = (element: HTMLElement): void => {
    // Clean up element
    if (element.parentNode) {
      element.parentNode.removeChild(element);
    }
    
    // Reset and return to pool
    element.style.cssText = '';
    element.className = '';
    element.innerHTML = '';
    
    animationPool.release(`element-${element.tagName.toLowerCase()}`, element);
  };

  // Memory usage monitoring
  const updateMemoryMetrics = (): void => {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      metrics.value.memoryUsage = memory.usedJSHeapSize / 1024 / 1024; // MB
    }
    metrics.value.lastUpdate = Date.now();
  };

  // Throttled function execution
  const throttle = <T extends (...args: any[]) => any>(
    func: T,
    delay: number
  ): ((...args: Parameters<T>) => void) => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let lastExecTime = 0;
    
    return (...args: Parameters<T>) => {
      const currentTime = Date.now();
      
      if (currentTime - lastExecTime > delay) {
        func(...args);
        lastExecTime = currentTime;
      } else if (!timeoutId) {
        timeoutId = setTimeout(() => {
          func(...args);
          lastExecTime = Date.now();
          timeoutId = null;
        }, delay - (currentTime - lastExecTime));
      }
    };
  };

  // Debounced function execution
  const debounce = <T extends (...args: any[]) => any>(
    func: T,
    delay: number
  ): ((...args: Parameters<T>) => void) => {
    let timeoutId: ReturnType<typeof setTimeout>;
    
    return (...args: Parameters<T>) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func(...args), delay);
    };
  };

  // Performance-aware particle system
  const createPerformantParticles = (
    count: number,
    container: HTMLElement,
    particleFactory: (index: number) => HTMLElement,
    animationDuration: number = 1000
  ): Promise<void> => {
    return new Promise((resolve) => {
      const particles: HTMLElement[] = [];
      const batchSize = Math.min(count, 5); // Limit concurrent particles for performance
      
      const createBatch = (startIndex: number) => {
        const batchOperations: (() => void)[] = [];
        
        for (let i = 0; i < batchSize && startIndex + i < count; i++) {
          const particle = particleFactory(startIndex + i);
          particles.push(particle);
          
          batchOperations.push(() => {
            container.appendChild(particle);
          });
        }
        
        batchDOMOperations(batchOperations).then(() => {
          if (startIndex + batchSize < count) {
            // Create next batch with small delay
            setTimeout(() => createBatch(startIndex + batchSize), 16);
          } else {
            // All particles created, schedule cleanup
            setTimeout(() => {
              particles.forEach(particle => {
                releaseOptimizedElement(particle);
              });
              resolve();
            }, animationDuration);
          }
        });
      };
      
      createBatch(0);
    });
  };

  // Intersection observer for visibility-based optimizations
  const createVisibilityObserver = (
    callback: (isVisible: boolean) => void,
    threshold: number = 0.1
  ): IntersectionObserver => {
    return new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          callback(entry.isIntersecting);
        });
      },
      { threshold }
    );
  };

  // Cleanup function
  const cleanup = (): void => {
    // Cancel all active animation frames
    activeFrames.value.forEach(frame => {
      cancelAnimationFrame(frame.frameId);
    });
    activeFrames.value.clear();
    
    // Clear animation pool
    animationPool.clear();
    
    // Reset metrics
    metrics.value = {
      activeAnimations: 0,
      memoryUsage: 0,
      frameRate: 60,
      lastUpdate: Date.now()
    };
  };

  // Auto-cleanup on unmount
  onUnmounted(() => {
    cleanup();
  });

  // Periodic memory monitoring
  const memoryMonitorInterval = setInterval(updateMemoryMetrics, 5000);
  onUnmounted(() => {
    clearInterval(memoryMonitorInterval);
  });

  return {
    // Animation management
    requestOptimizedFrame,
    cancelOptimizedFrame,
    
    // DOM operations
    batchDOMOperations,
    createOptimizedElement,
    releaseOptimizedElement,
    
    // Particle system
    createPerformantParticles,
    
    // Utility functions
    throttle,
    debounce,
    
    // Visibility optimization
    createVisibilityObserver,
    
    // Performance metrics
    metrics: metrics.value,
    
    // Cleanup
    cleanup
  };
}

export type { PerformanceMetrics, AnimationFrame };

