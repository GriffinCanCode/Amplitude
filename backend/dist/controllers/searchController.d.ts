import { FastifyReply } from 'fastify';
import { LoggedRequest } from '../middleware/logging';
export declare class SearchController {
    /**
     * Search for songs by artist and title
     */
    searchSongs(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Get popular songs for suggestions
     * Now using cached service method for better performance
     */
    getPopularSongs(request: LoggedRequest, reply: FastifyReply): Promise<void>;
    /**
     * Get song details by ID
     * Now using cached service method
     */
    getSongById(request: LoggedRequest, reply: FastifyReply): Promise<void>;
}
export declare const searchController: SearchController;
//# sourceMappingURL=searchController.d.ts.map