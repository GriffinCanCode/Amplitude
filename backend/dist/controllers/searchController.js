import { SearchSongRequestSchema } from '../types';
import { songSearchService } from '../services/songSearchService';
export class SearchController {
    /**
     * Search for songs by artist and title
     */
    async searchSongs(request, reply) {
        const startTime = Date.now();
        try {
            // Validate request body
            const validatedData = SearchSongRequestSchema.parse(request.body);
            request.logger.info({
                operation: 'search_songs',
                query: {
                    artist: validatedData.artist,
                    title: validatedData.title,
                },
            }, 'Starting song search');
            // Search for songs
            const songs = await songSearchService.searchSongs(validatedData);
            const duration = Date.now() - startTime;
            request.logger.info({
                operation: 'search_songs',
                duration,
                resultsCount: songs.length,
                query: {
                    artist: validatedData.artist,
                    title: validatedData.title,
                },
            }, `Song search completed with ${songs.length} results in ${duration}ms`);
            // Return search results
            reply.status(200).send({
                success: true,
                data: {
                    songs,
                    total: songs.length,
                    page: 1,
                    limit: 20,
                },
            });
        }
        catch (error) {
            const duration = Date.now() - startTime;
            if (error instanceof Error && error.name === 'ZodError') {
                request.logger.warn({
                    operation: 'search_songs',
                    duration,
                    validationErrors: error.errors,
                }, 'Song search validation failed');
                reply.status(400).send({
                    success: false,
                    error: 'Invalid request data',
                    details: error.errors,
                });
                return;
            }
            request.logger.error({
                operation: 'search_songs',
                duration,
                err: error,
            }, 'Song search failed with internal error');
            reply.status(500).send({
                success: false,
                error: 'Internal server error occurred while searching songs',
            });
        }
    }
    /**
     * Get popular songs for suggestions
     * Now using cached service method for better performance
     */
    async getPopularSongs(request, reply) {
        const startTime = Date.now();
        try {
            request.logger.info({ operation: 'get_popular_songs' }, 'Fetching popular songs');
            const popularSongs = await songSearchService.getPopularSongs();
            const duration = Date.now() - startTime;
            request.logger.info({
                operation: 'get_popular_songs',
                duration,
                songsCount: popularSongs.length,
            }, `Retrieved ${popularSongs.length} popular songs in ${duration}ms`);
            reply.status(200).send({
                success: true,
                data: popularSongs,
            });
        }
        catch (error) {
            const duration = Date.now() - startTime;
            request.logger.error({
                operation: 'get_popular_songs',
                duration,
                err: error,
            }, 'Failed to fetch popular songs');
            reply.status(500).send({
                success: false,
                error: 'Internal server error occurred while fetching popular songs',
            });
        }
    }
    /**
     * Get song details by ID
     * Now using cached service method
     */
    async getSongById(request, reply) {
        const startTime = Date.now();
        try {
            const { id } = request.params;
            request.logger.info({
                operation: 'get_song_by_id',
                songId: id,
            }, `Fetching song details for ID: ${id}`);
            const song = await songSearchService.getSongById(id);
            const duration = Date.now() - startTime;
            if (!song) {
                request.logger.warn({
                    operation: 'get_song_by_id',
                    duration,
                    songId: id,
                }, `Song not found for ID: ${id}`);
                reply.status(404).send({
                    success: false,
                    error: 'Song not found',
                });
                return;
            }
            request.logger.info({
                operation: 'get_song_by_id',
                duration,
                songId: id,
                songTitle: song.title,
                songArtist: song.artist,
            }, `Song details retrieved for ID: ${id} in ${duration}ms`);
            reply.status(200).send({
                success: true,
                data: song,
            });
        }
        catch (error) {
            const duration = Date.now() - startTime;
            request.logger.error({
                operation: 'get_song_by_id',
                duration,
                songId: request.params?.id,
                err: error,
            }, 'Failed to fetch song details');
            reply.status(500).send({
                success: false,
                error: 'Internal server error occurred while fetching song details',
            });
        }
    }
}
export const searchController = new SearchController();
//# sourceMappingURL=searchController.js.map