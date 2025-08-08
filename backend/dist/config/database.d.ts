export declare class Database {
    private db;
    private readonly dbPath;
    constructor(dbPath?: string);
    initialize(): Promise<void>;
    private createTables;
    private createIndexes;
    close(): Promise<void>;
    get<T = unknown>(sql: string, params?: unknown[]): Promise<T | undefined>;
    all<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
    run(sql: string, params?: unknown[]): Promise<{
        lastID: number;
        changes: number;
    }>;
    transaction<T>(callback: () => Promise<T>): Promise<T>;
}
export declare const getDatabase: () => Database;
export declare const initializeDatabase: () => Promise<Database>;
//# sourceMappingURL=database.d.ts.map