// LightSQL-compatible wrapper using IndexedDB
// BOBO ONLINE PLAYER - Database Wrapper
// Developed by Shakir Hossain

class LightSQL {
    constructor(dbName) {
        this.dbName = dbName;
        this.db = null;
        // Increment when schema/index changes
        this.version = 2;
    }
    
    async open() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                // Store tables metadata
                if (!db.objectStoreNames.contains('_tables')) {
                    db.createObjectStore('_tables', { keyPath: 'name' });
                }
                if (!db.objectStoreNames.contains('_data')) {
                    db.createObjectStore('_data', { keyPath: 'id', autoIncrement: true });
                }

                // Watch history store and indexes
                const storeName = 'table_watch_history';
                let store;
                if (!db.objectStoreNames.contains(storeName)) {
                    store = db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
                } else {
                    store = event.target.transaction.objectStore(storeName);
                }

                if (store) {
                    if (!store.indexNames.contains('idx_user_video')) {
                        store.createIndex('idx_user_video', ['user_id', 'video_url'], { unique: true });
                    }
                    if (!store.indexNames.contains('idx_user_watched')) {
                        store.createIndex('idx_user_watched', ['user_id', 'watched_at'], { unique: false });
                    }
                    if (!store.indexNames.contains('idx_user')) {
                        store.createIndex('idx_user', 'user_id', { unique: false });
                    }
                }
            };
        });
    }
    
    async exec(sql, params = []) {
        if (!this.db) {
            await this.open();
        }
        
        // Simple SQL parser for CREATE TABLE, INSERT, SELECT, DELETE
        const trimmed = sql.trim().toUpperCase();
        
        if (trimmed.startsWith('CREATE TABLE')) {
            return this.createTable(sql);
        } else if (trimmed.startsWith('CREATE INDEX')) {
            return this.createIndex(sql);
        } else if (trimmed.startsWith('INSERT')) {
            return this.insert(sql, params);
        } else if (trimmed.startsWith('SELECT')) {
            return this.select(sql, params);
        } else if (trimmed.startsWith('DELETE')) {
            return this.delete(sql, params);
        } else if (trimmed.startsWith('UPDATE')) {
            return this.update(sql, params);
        }
        
        return { rows: [] };
    }
    
    async createTable(sql) {
        const match = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)\s*\((.*?)\)/is);
        if (!match) return;
        
        const tableName = match[1];
        const columns = match[2].split(',').map(col => col.trim());
        
        const storeName = `table_${tableName}`;
        
        if (!this.db.objectStoreNames.contains(storeName)) {
            const transaction = this.db.transaction(['_tables', storeName], 'readwrite');
            const tableStore = transaction.objectStore('_tables');
            const dataStore = this.db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
            
            // Store table metadata
            tableStore.put({
                name: tableName,
                columns: columns,
                storeName: storeName
            });
        }
    }
    
    async createIndex(sql) {
        // Indexes are handled by IndexedDB automatically
        return { rows: [] };
    }
    
    async insert(sql, params) {
        const match = sql.match(/INSERT OR REPLACE INTO (\w+)\s*\((.*?)\)\s*VALUES\s*\((.*?)\)/is);
        if (!match) return { rows: [] };
        
        const tableName = match[1];
        const columns = match[2].split(',').map(c => c.trim());
        const storeName = `table_${tableName}`;
        
        if (!this.db.objectStoreNames.contains(storeName)) {
            await this.createTable(`CREATE TABLE IF NOT EXISTS ${tableName} (${columns.map(c => c + ' TEXT').join(', ')})`);
        }
        
        const transaction = this.db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        const row = {};
        columns.forEach((col, index) => {
            row[col] = params[index];
        });
        
        // For INSERT OR REPLACE, check if row exists based on user_id + video_url
        if (row.user_id && row.video_url) {
            // Get all rows to find existing one
            const allRows = await new Promise((resolve, reject) => {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });
            
            const existing = allRows.find(r => r.user_id === row.user_id && r.video_url === row.video_url);
            if (existing) {
                row.id = existing.id;
                await new Promise((resolve, reject) => {
                    const request = store.put(row);
                    request.onsuccess = () => resolve();
                    request.onerror = () => reject(request.error);
                });
            } else {
                await new Promise((resolve, reject) => {
                    const request = store.add(row);
                    request.onsuccess = () => resolve();
                    request.onerror = () => reject(request.error);
                });
            }
        } else {
            await new Promise((resolve, reject) => {
                const request = store.add(row);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        }
        
        return { rows: [] };
    }
    
    async select(sql, params) {
        const match = sql.match(/SELECT \* FROM (\w+)(?:\s+WHERE\s+(.*?))?(?:\s+ORDER BY\s+(.*?))?(?:\s+LIMIT\s+(\d+))?/is);
        if (!match) return { rows: [] };
        
        const tableName = match[1];
        const whereClause = match[2] ? match[2].trim() : null;
        const orderBy = match[3] ? match[3].trim() : null;
        const limit = match[4] ? parseInt(match[4]) : null;
        const storeName = `table_${tableName}`;
        
        if (!this.db.objectStoreNames.contains(storeName)) {
            return { rows: [] };
        }

        // Fast-path: watch_history WHERE user_id = ? ORDER BY watched_at DESC LIMIT n
        if (tableName === 'watch_history' && whereClause && /user_id\s*=\s*\?/i.test(whereClause)) {
            const userId = params[0];
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            if (store.indexNames.contains('idx_user_watched')) {
                const index = store.index('idx_user_watched');
                return new Promise((resolve, reject) => {
                    const range = IDBKeyRange.bound([userId, -Infinity], [userId, Infinity]);
                    const request = index.getAll(range);
                    request.onsuccess = () => {
                        let rows = request.result || [];
                        rows.sort((a, b) => b.watched_at - a.watched_at);
                        if (limit) {
                            rows = rows.slice(0, limit);
                        }
                        resolve({ rows });
                    };
                    request.onerror = () => reject(request.error);
                });
            }
        }
        
        const transaction = this.db.transaction([storeName], 'readonly');
        const store = transaction.objectStore(storeName);
        
        return new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => {
                let rows = request.result;
                
                // Apply WHERE clause
                if (whereClause && params.length > 0) {
                    // Handle WHERE user_id = ? AND video_url = ?
                    const conditions = whereClause.split('AND').map(c => c.trim());
                    rows = rows.filter(row => {
                        return conditions.every((condition, index) => {
                            const parts = condition.split('=').map(p => p.trim());
                            if (parts.length === 2 && parts[1] === '?') {
                                const column = parts[0];
                                const value = params[index];
                                return row[column] === value;
                            }
                            return true;
                        });
                    });
                }
                
                // Apply ORDER BY
                if (orderBy) {
                    const orderParts = orderBy.trim().split(/\s+/);
                    const column = orderParts[0];
                    const direction = orderParts[1] || 'ASC';
                    rows.sort((a, b) => {
                        const aVal = a[column] || 0;
                        const bVal = b[column] || 0;
                        if (direction.toUpperCase() === 'DESC') {
                            return bVal - aVal;
                        }
                        return aVal - bVal;
                    });
                }
                
                // Apply LIMIT
                if (limit) {
                    rows = rows.slice(0, limit);
                }
                
                resolve({ rows: rows });
            };
            request.onerror = () => reject(request.error);
        });
    }
    
    async delete(sql, params) {
        const match = sql.match(/DELETE FROM (\w+)(?: WHERE (.*?))?/is);
        if (!match) return { rows: [] };
        
        const tableName = match[1];
        const whereClause = match[2];
        const storeName = `table_${tableName}`;
        
        if (!this.db.objectStoreNames.contains(storeName)) {
            return { rows: [] };
        }
        
        const transaction = this.db.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        
        if (!whereClause) {
            // Delete all
            await new Promise((resolve, reject) => {
                const request = store.clear();
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
            return { rows: [] };
        }
        
        // Get matching rows first
        const selectResult = await this.select(`SELECT * FROM ${tableName} WHERE ${whereClause}`, params);
        
        // Delete each matching row
        for (const row of selectResult.rows) {
            await new Promise((resolve, reject) => {
                const request = store.delete(row.id);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        }
        
        return { rows: [] };
    }
    
    async update(sql, params) {
        // Similar to INSERT OR REPLACE
        return this.insert(sql.replace('UPDATE', 'INSERT OR REPLACE INTO'), params);
    }
    
    getUniqueKey(row, columns) {
        // Try to find a unique key (user_id + video_url combination)
        if (row.user_id && row.video_url) {
            // This would require a query, simplified for now
            return null;
        }
        return null;
    }
}
