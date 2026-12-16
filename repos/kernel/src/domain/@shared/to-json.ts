export type ToJSON<T> = T extends { toJSON(): infer R } ? R : never;
