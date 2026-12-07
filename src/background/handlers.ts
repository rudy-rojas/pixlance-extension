/**
 * Wires each menu action to its feature module.
 * Phase 2: actions are routed and logged; download, conversion and information handlers are
 * attached here by the phases that implement them.
 */
import { IMAGE_ACTIONS, registerActionHandler } from './actions';
import { logger } from '../shared/logger';

export function registerDefaultHandlers(): void {
  for (const action of IMAGE_ACTIONS) {
    registerActionHandler(action, async (request) => {
      logger.info(`action "${action}" requested for ${request.srcUrl.slice(0, 120)}`);
    });
  }
}
