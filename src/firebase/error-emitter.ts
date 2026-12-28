type Listener = (error: Error) => void;
const listeners = new Map<string, Set<Listener>>();
export const errorEmitter = {
  on(event: string, listener: Listener) {
    const group = listeners.get(event) ?? new Set<Listener>();
    group.add(listener);
    listeners.set(event, group);
  },
  off(event: string, listener: Listener) {
    listeners.get(event)?.delete(listener);
  },
  emit(event: string, error: Error) {
    listeners.get(event)?.forEach(listener => listener(error));
  },
};
