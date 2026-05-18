export interface Repository<T extends { id: string }> {
  find(id: string): T | undefined
  findAll(): T[]
  upsert(entity: T): T
  delete(id: string): boolean
}
